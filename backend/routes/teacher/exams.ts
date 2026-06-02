import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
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
} from "../../services/exam-access";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { examResultSchema, examSchema } from "../../validations";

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

interface BulkResultEntry {
  student_id: string;
  marks_obtained?: number;
  grade?: string;
  remarks?: string;
  status?: string;
  publish_status?: "draft" | "published" | "withheld";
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
router.use(restrictTo("teacher", "admin"));

// GET /api/teacher/exams — exams for teacher's courses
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
      WHERE e.school_id = ? AND (c.teacher_id = ? OR e.invigilator_id = ?)`;
    const params: (string | number)[] = [
      schoolId,
      req.user.id,
      req.user.id,
    ];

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

// GET /api/teacher/exams/:id — single exam
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, requireExamSchoolId(req.user), req.user.id, req.user.id) as
      | ExamRow
      | undefined;
    if (!data) return next(new AppError("Exam not found", 404));
    res.json({ status: "success", data });
  }),
);

// GET /api/teacher/exams/:id/results — all results for an exam
router.get(
  "/:id/results",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const exam = db
      .prepare(
        `SELECT e.id FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, requireExamSchoolId(req.user), req.user.id, req.user.id) as
      | { id: string }
      | undefined;
    if (!exam) return next(new AppError("Exam not found", 404));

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
      .all(req.params.id, requireExamSchoolId(req.user)) as ExamResultRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// POST /api/teacher/exams — create an exam
router.post(
  "/",
  restrictTo("teacher", "admin"),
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
      start_time: string;
      end_time: string;
      room?: string;
      max_marks?: number;
      passing_marks?: number;
      instructions?: string;
      invigilator_id?: string;
    };

    assertCanManageExamCourse(req.user, course_id);
    if (req.user.role === "teacher" && invigilator_id && invigilator_id !== req.user.id) {
      return next(new AppError("Teachers can only assign themselves as invigilator", 403));
    }

    const id = uuidv4();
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
      invigilator_id ?? req.user.id,
      schoolId,
    );
    const attendeeCount = seedExamAttendeesFromEnrollments(
      id,
      course_id ?? null,
      schoolId,
    );

    const created = db
      .prepare(
        `SELECT ${EXAM_COLS} FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
         WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(id, schoolId) as ExamRow;
    emitToSchool(schoolId, "exam:created", {
      id: created.id,
      course_id: created.course_id,
      date: created.date,
      attendees: attendeeCount,
      action: "created",
    });
    res.status(201).json({ status: "success", data: created });
  }),
);

// PUT /api/teacher/exams/:id — update an exam
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.id);

    const {
      title,
      date,
      start_time,
      end_time,
      room,
      max_marks,
      passing_marks,
      instructions,
      status,
    } = req.body as {
      title?: string;
      date?: string;
      start_time?: string;
      end_time?: string;
      room?: string;
      max_marks?: number;
      passing_marks?: number;
      instructions?: string;
      status?: string;
    };
    db.prepare(
      `UPDATE exams SET
        title = COALESCE(?, title),
        date = COALESCE(?, date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        room = COALESCE(?, room),
        max_marks = COALESCE(?, max_marks),
        passing_marks = COALESCE(?, passing_marks),
        instructions = COALESCE(?, instructions),
        status = COALESCE(?, status),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      title ?? null,
      date ?? null,
      start_time ?? null,
      end_time ?? null,
      room ?? null,
      max_marks ?? null,
      passing_marks ?? null,
      instructions ?? null,
      status ?? null,
      req.params.id,
      schoolId,
    );

    const updated = db
      .prepare(
        `SELECT ${EXAM_COLS} FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
         LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
         WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(req.params.id, schoolId) as ExamRow;
    emitToSchool(schoolId, "exam:updated", {
      id: updated.id,
      course_id: updated.course_id,
      date: updated.date,
      action: "updated",
    });
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/exams/:id
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const existing = assertManageableExam(req.user, req.params.id);

    db.prepare("DELETE FROM exams WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    emitToSchool(schoolId, "exam:deleted", {
      id: existing.id,
      action: "deleted",
    });
    res.status(204).send();
  }),
);

// POST /api/teacher/exams/:id/results — submit a single exam result
router.get(
  "/:id/attendees",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.id);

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
      .all(req.params.id, schoolId) as ExamAttendeeRow[];

    res.json({ status: "success", results: data.length, data });
  }),
);

router.post(
  "/:id/attendees",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.id);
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
        upsertExamAttendee(req.params.id, studentId, schoolId);
      }
    });
    upsertMany(uniqueStudentIds);

    emitToSchool(schoolId, "exam-attendees:updated", {
      exam_id: req.params.id,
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

router.post(
  "/:id/results",
  restrictTo("teacher", "admin"),
  validate(examResultSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.id);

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
      req.params.id,
      student_id,
      marks_obtained ?? null,
      grade ?? null,
      remarks ?? null,
      status ?? "graded",
      nextPublishStatus,
      nextPublishStatus === "published" ? now : null,
      schoolId,
    );

    const result = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(id, schoolId) as ExamResultRow;
    emitToSchool(schoolId, "exam-result:created", {
      id: result.id,
      exam_id: result.exam_id,
      student_id: result.student_id,
      publish_status: nextPublishStatus,
      action: "created",
    });
    res.status(201).json({ status: "success", data: result });
  }),
);

// POST /api/teacher/exams/:id/results/bulk — bulk submit results
router.post(
  "/:id/results/bulk",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.id);

    const { results } = req.body as { results: BulkResultEntry[] };
    if (!Array.isArray(results) || results.length === 0) {
      res
        .status(400)
        .json({ status: "error", message: "results array is required" });
      return;
    }

    for (const row of results) {
      assertExamStudentEligible(req.user, exam, row.student_id);
      assertExamScore(row.marks_obtained, Number(exam.max_marks ?? 100));
      if (row.publish_status) {
        assertExamResultPublishStatus(row.publish_status);
      }
    }

    const insert = db.prepare(
      `INSERT INTO exam_results
        (id, exam_id, student_id, marks_obtained, grade, remarks, status,
         publish_status, published_at, school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    );
    const now = new Date().toISOString();
    const insertMany = db.transaction((rows: BulkResultEntry[]) => {
      const ids: string[] = [];
      for (const row of rows) {
        const id = uuidv4();
        const nextPublishStatus = row.publish_status ?? "draft";
        insert.run(
          id,
          req.params.id,
          row.student_id,
          row.marks_obtained ?? null,
          row.grade ?? null,
          row.remarks ?? null,
          row.status ?? "graded",
          nextPublishStatus,
          nextPublishStatus === "published" ? now : null,
          schoolId,
        );
        ids.push(id);
      }
      return ids;
    });

    const ids = insertMany(results);
    emitToSchool(schoolId, "exam-result:created", {
      exam_id: req.params.id,
      count: ids.length,
      action: "bulk-created",
    });
    res
      .status(201)
      .json({ status: "success", created: ids.length, data: { ids } });
  }),
);

// PUT /api/teacher/exams/:id/results/:resultId — update a result
router.put(
  "/:id/results/:resultId",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.id);
    const existing = getManageableExamResult(req.user, req.params.resultId);
    if (!existing || existing.exam_id !== req.params.id) {
      return next(new AppError("Result not found", 404));
    }

    const { marks_obtained, grade, remarks, status, publish_status } = req.body as {
      marks_obtained?: number;
      grade?: string;
      remarks?: string;
      status?: string;
      publish_status?: "draft" | "published" | "withheld";
    };
    assertExamScore(marks_obtained, Number(exam.max_marks ?? 100));
    if (publish_status) {
      assertExamResultPublishStatus(publish_status);
    }

    db.prepare(
      `UPDATE exam_results SET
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
      marks_obtained ?? null,
      grade ?? null,
      remarks ?? null,
      status ?? null,
      publish_status ?? null,
      publish_status ?? null,
      new Date().toISOString(),
      publish_status ?? null,
      req.params.resultId,
      schoolId,
    );

    const updated = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.resultId, schoolId) as ExamResultRow;
    emitToSchool(schoolId, "exam-result:updated", {
      id: updated.id,
      exam_id: updated.exam_id,
      student_id: updated.student_id,
      publish_status: updated.publish_status,
      action: "updated",
    });
    res.json({ status: "success", data: updated });
  }),
);

router.patch(
  "/:id/results/:resultId/publish",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.id);
    const existing = getManageableExamResult(req.user, req.params.resultId);
    if (!existing || existing.exam_id !== req.params.id) {
      return next(new AppError("Result not found", 404));
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE exam_results SET
        publish_status = 'published',
        published_at = COALESCE(published_at, ?),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(now, req.params.resultId, schoolId);

    const updated = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.resultId, schoolId) as ExamResultRow;
    emitToSchool(schoolId, "exam-result:published", {
      id: updated.id,
      exam_id: updated.exam_id,
      student_id: updated.student_id,
      publish_status: updated.publish_status,
      action: "published",
    });
    res.json({ status: "success", data: updated });
  }),
);

router.patch(
  "/:id/results/:resultId/withhold",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.id);
    const existing = getManageableExamResult(req.user, req.params.resultId);
    if (!existing || existing.exam_id !== req.params.id) {
      return next(new AppError("Result not found", 404));
    }

    db.prepare(
      `UPDATE exam_results SET
        publish_status = 'withheld',
        published_at = NULL,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(req.params.resultId, schoolId);

    const updated = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results r
         INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
         LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
         LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.resultId, schoolId) as ExamResultRow;
    emitToSchool(schoolId, "exam-result:withheld", {
      id: updated.id,
      exam_id: updated.exam_id,
      student_id: updated.student_id,
      publish_status: updated.publish_status,
      action: "withheld",
    });
    res.json({ status: "success", data: updated });
  }),
);

export default router;
