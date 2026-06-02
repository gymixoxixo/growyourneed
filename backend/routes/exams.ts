import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  EXAM_JOIN_COLS,
  assertActiveStudentInSchool,
  assertCanManageExamCourse,
  assertExamResultPublishStatus,
  assertExamScore,
  assertExamStudentEligible,
  assertManageableExam,
  assertStudentEnrolledForExamCourse,
  getManageableExamResult,
  requireExamSchoolId,
  seedExamAttendeesFromEnrollments,
  upsertExamAttendee,
} from "../services/exam-access";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { examResultSchema, examSchema } from "../validations";

interface ExamRow {
  id: string;
  title: string;
  course_id: string | null;
  exam_type: string;
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  max_marks: number;
  passing_marks: number;
  status: string;
  instructions: string | null;
  invigilator_id: string | null;
  invigilator_name: string | null;
  school_id: string;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

interface ExamResultRow {
  id: string;
  exam_id: string;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: string;
  publish_status: "draft" | "published" | "withheld";
  published_at: string | null;
  school_id: string;
  student_name: string | null;
  exam_title: string | null;
  course_id: string | null;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

interface ExamAttendeeRow {
  id: string;
  exam_id: string;
  student_id: string;
  student_name: string | null;
  attendance_status: string;
  seat_number: string | null;
  room: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const EXAM_COLS = EXAM_JOIN_COLS;
const RESULT_COLS = `r.id, r.exam_id, r.student_id,
  r.marks_obtained, r.grade, r.remarks, r.status,
  COALESCE(r.publish_status, 'published') AS publish_status,
  r.published_at, r.school_id, s.name AS student_name,
  e.title AS exam_title, e.course_id, c.name AS course_name,
  r.created_at, r.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const exam_type =
      typeof req.query.exam_type === "string" ? req.query.exam_type : undefined;

    let query = `SELECT ${EXAM_COLS}
      FROM exams e
      LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
      LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
      WHERE e.school_id = ?`;
    const params: (string | number)[] = [schoolId];

    if (req.user.role === "teacher") {
      query += " AND (c.teacher_id = ? OR e.invigilator_id = ?)";
      params.push(req.user.id, req.user.id);
    }
    if (course_id) {
      query += " AND e.course_id = ?";
      params.push(course_id);
    }
    if (status) {
      query += " AND e.status = ?";
      params.push(status);
    }
    if (exam_type) {
      query += " AND e.exam_type = ?";
      params.push(exam_type);
    }

    query += " ORDER BY e.date DESC";
    const data = db.prepare(query).all(...params) as ExamRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const data = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
         WHERE e.id = ? AND e.school_id = ?
           AND (? = 'admin' OR c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, schoolId, req.user.role, req.user.id, req.user.id) as
      | ExamRow
      | undefined;

    if (!data) return next(new AppError("Exam not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(examSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const {
      title,
      course_id,
      exam_type,
      date,
      start_time,
      end_time,
      room,
      max_marks,
      passing_marks,
      instructions,
      invigilator_id,
    } = req.body as {
      title: string;
      course_id?: string;
      exam_type?: string;
      date: string;
      start_time?: string;
      end_time?: string;
      room?: string;
      max_marks?: number;
      passing_marks?: number;
      instructions?: string;
      invigilator_id?: string;
    };

    if (!start_time || !end_time) {
      return next(new AppError("Exam start_time and end_time are required", 400));
    }

    assertCanManageExamCourse(req.user, course_id);
    if (
      req.user.role === "teacher" &&
      invigilator_id &&
      invigilator_id !== req.user.id
    ) {
      return next(new AppError("Teachers can only assign themselves as invigilator", 403));
    }

    const id = uuidv4();
    const nextInvigilatorId =
      invigilator_id ?? (req.user.role === "teacher" ? req.user.id : null);
    db.prepare(
      `INSERT INTO exams
        (id, title, course_id, exam_type, date, start_time, end_time, room,
         max_marks, passing_marks, instructions, invigilator_id, school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      course_id ?? null,
      exam_type ?? "midterm",
      date,
      start_time,
      end_time,
      room ?? null,
      max_marks ?? 100,
      passing_marks ?? 40,
      instructions ?? null,
      nextInvigilatorId,
      schoolId,
    );

    const attendeeCount = seedExamAttendeesFromEnrollments(
      id,
      course_id ?? null,
      schoolId,
    );
    const data = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
         WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(id, schoolId) as ExamRow;

    emitToSchool(schoolId, "exam:created", {
      id,
      course_id: data.course_id,
      date: data.date,
      attendees: attendeeCount,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(examSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.id);
    const {
      title,
      course_id,
      exam_type,
      date,
      start_time,
      end_time,
      room,
      max_marks,
      passing_marks,
      status,
      instructions,
      invigilator_id,
    } = req.body as {
      title: string;
      course_id?: string;
      exam_type?: string;
      date: string;
      start_time?: string;
      end_time?: string;
      room?: string;
      max_marks?: number;
      passing_marks?: number;
      status?: string;
      instructions?: string;
      invigilator_id?: string;
    };

    if (!start_time || !end_time) {
      return next(new AppError("Exam start_time and end_time are required", 400));
    }

    assertCanManageExamCourse(req.user, course_id);
    if (
      req.user.role === "teacher" &&
      invigilator_id &&
      invigilator_id !== req.user.id
    ) {
      return next(new AppError("Teachers can only assign themselves as invigilator", 403));
    }

    db.prepare(
      `UPDATE exams SET
         title = ?,
         course_id = ?,
         exam_type = ?,
         date = ?,
         start_time = ?,
         end_time = ?,
         room = ?,
         max_marks = ?,
         passing_marks = ?,
         status = ?,
         instructions = ?,
         invigilator_id = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      title,
      course_id ?? null,
      exam_type ?? "midterm",
      date,
      start_time,
      end_time,
      room ?? null,
      max_marks ?? 100,
      passing_marks ?? 40,
      status ?? "scheduled",
      instructions ?? null,
      invigilator_id ?? null,
      req.params.id,
      schoolId,
    );

    if (course_id) {
      seedExamAttendeesFromEnrollments(req.params.id, course_id, schoolId);
    }

    const data = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
         WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(req.params.id, schoolId) as ExamRow;

    emitToSchool(schoolId, "exam:updated", {
      id: req.params.id,
      course_id: data.course_id,
      date: data.date,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const existing = assertManageableExam(req.user, req.params.id);
    db.prepare("DELETE FROM exams WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    emitToSchool(schoolId, "exam:deleted", {
      id: existing.id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Exam deleted" });
  }),
);

router.get(
  "/:examId/attendees",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.examId);

    const data = db
      .prepare(
        `SELECT ea.id, ea.exam_id, ea.student_id, s.name AS student_name,
                ea.attendance_status, ea.seat_number, ea.room, ea.notes,
                ea.school_id, ea.created_at, ea.updated_at
         FROM exam_attendees ea
         LEFT JOIN students s
           ON s.id = ea.student_id
          AND s.school_id = ea.school_id
         WHERE ea.exam_id = ? AND ea.school_id = ?
         ORDER BY s.name ASC`,
      )
      .all(req.params.examId, schoolId) as ExamAttendeeRow[];

    res.json({ status: "success", results: data.length, data });
  }),
);

router.post(
  "/:examId/attendees",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.examId);
    const { student_ids } = req.body as { student_ids?: string[] };

    if (!Array.isArray(student_ids) || student_ids.length === 0) {
      res
        .status(400)
        .json({ status: "error", message: "student_ids array is required" });
      return;
    }

    const uniqueStudentIds = [...new Set(student_ids)];
    for (const studentId of uniqueStudentIds) {
      assertActiveStudentInSchool(studentId, schoolId);
      assertStudentEnrolledForExamCourse(exam, studentId, schoolId);
    }

    const upsertMany = db.transaction((ids: string[]) => {
      for (const studentId of ids) {
        upsertExamAttendee(req.params.examId, studentId, schoolId);
      }
    });
    upsertMany(uniqueStudentIds);

    emitToSchool(schoolId, "exam-attendees:updated", {
      exam_id: req.params.examId,
      count: uniqueStudentIds.length,
      action: "updated",
    });
    res.status(201).json({
      status: "success",
      created: uniqueStudentIds.length,
      data: { student_ids: uniqueStudentIds },
    });
  }),
);

router.get(
  "/:examId/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.examId);

    const data = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.exam_id = ? AND r.school_id = ?
         ORDER BY s.name ASC`,
      )
      .all(req.params.examId, schoolId) as ExamResultRow[];

    res.json({ status: "success", data });
  }),
);

router.post(
  "/:examId/results",
  validate(examResultSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.examId);
    const { student_id, marks_obtained, grade, remarks, status, publish_status } =
      req.body as {
        student_id: string;
        marks_obtained?: number;
        grade?: string;
        remarks?: string;
        status?: string;
        publish_status?: "draft" | "published" | "withheld";
      };

    assertExamStudentEligible(req.user, exam, student_id);
    assertExamScore(marks_obtained, Number(exam.max_marks ?? 100));
    const nextPublishStatus = publish_status ?? "draft";
    assertExamResultPublishStatus(nextPublishStatus);
    const now = new Date().toISOString();

    const id = uuidv4();
    db.prepare(
      `INSERT INTO exam_results
        (id, exam_id, student_id, marks_obtained, grade, remarks, status,
         publish_status, published_at, school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      req.params.examId,
      student_id,
      marks_obtained ?? null,
      grade ?? null,
      remarks ?? null,
      status ?? "graded",
      nextPublishStatus,
      nextPublishStatus === "published" ? now : null,
      schoolId,
    );

    const data = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(id, schoolId) as ExamResultRow;

    emitToSchool(schoolId, "exam-result:created", {
      id,
      exam_id: req.params.examId,
      student_id,
      publish_status: nextPublishStatus,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/results/:id",
  validate(examResultSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const existing = getManageableExamResult(req.user, req.params.id);
    if (!existing) return next(new AppError("Exam result not found", 404));
    const exam = assertManageableExam(req.user, existing.exam_id);
    const { student_id, marks_obtained, grade, remarks, status, publish_status } =
      req.body as {
        student_id?: string;
        marks_obtained?: number;
        grade?: string;
        remarks?: string;
        status?: string;
        publish_status?: "draft" | "published" | "withheld";
      };
    const nextStudentId = student_id ?? existing.student_id;

    assertExamStudentEligible(req.user, exam, nextStudentId);
    assertExamScore(marks_obtained, Number(exam.max_marks ?? 100));
    if (publish_status) {
      assertExamResultPublishStatus(publish_status);
    }

    db.prepare(
      `UPDATE exam_results SET
        student_id = ?,
        marks_obtained = COALESCE(?, marks_obtained),
        grade = COALESCE(?, grade),
        remarks = COALESCE(?, remarks),
        status = COALESCE(?, status),
        publish_status = COALESCE(?, publish_status),
        published_at = CASE
          WHEN ? = 'published' THEN COALESCE(published_at, ?)
          WHEN ? IN ('draft','withheld') THEN NULL
          ELSE published_at
        END,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextStudentId,
      marks_obtained ?? null,
      grade ?? null,
      remarks ?? null,
      status ?? null,
      publish_status ?? null,
      publish_status ?? null,
      new Date().toISOString(),
      publish_status ?? null,
      req.params.id,
      schoolId,
    );

    const data = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.id, schoolId) as ExamResultRow;

    emitToSchool(schoolId, "exam-result:updated", {
      id: existing.id,
      exam_id: existing.exam_id,
      student_id: data.student_id,
      publish_status: data.publish_status,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/results/:id/publish",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const existing = getManageableExamResult(req.user, req.params.id);
    if (!existing) return next(new AppError("Exam result not found", 404));
    assertManageableExam(req.user, existing.exam_id);

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE exam_results SET
        publish_status = 'published',
        published_at = COALESCE(published_at, ?),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(now, req.params.id, schoolId);

    const data = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.id, schoolId) as ExamResultRow;

    emitToSchool(schoolId, "exam-result:published", {
      id: data.id,
      exam_id: data.exam_id,
      student_id: data.student_id,
      publish_status: data.publish_status,
      action: "published",
    });
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/results/:id/withhold",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const existing = getManageableExamResult(req.user, req.params.id);
    if (!existing) return next(new AppError("Exam result not found", 404));
    assertManageableExam(req.user, existing.exam_id);

    db.prepare(
      `UPDATE exam_results SET
        publish_status = 'withheld',
        published_at = NULL,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, schoolId);

    const data = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.id, schoolId) as ExamResultRow;

    emitToSchool(schoolId, "exam-result:withheld", {
      id: data.id,
      exam_id: data.exam_id,
      student_id: data.student_id,
      publish_status: data.publish_status,
      action: "withheld",
    });
    res.json({ status: "success", data });
  }),
);

export default router;
