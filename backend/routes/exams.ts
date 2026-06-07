import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminExam,
  AdminExamAttendee,
  AdminExamFilters,
  AdminExamResult,
} from "../../shared/admin-exams";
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
import {
  examAttendeesCreateSchema,
  examCreateSchema,
  examIdSchema,
  examListSchema,
  examNestedIdSchema,
  examResultCreateSchema,
  examResultIdSchema,
  examResultUpdateSchema,
  examUpdateSchema,
} from "../validations";

type ExamCreateBody = z.infer<typeof examCreateSchema>["body"];
type ExamUpdateBody = z.infer<typeof examUpdateSchema>["body"];
type ExamResultCreateBody = z.infer<typeof examResultCreateSchema>["body"];
type ExamResultUpdateBody = z.infer<typeof examResultUpdateSchema>["body"];

interface UserIdentityRow {
  id: string;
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

function parseExamList(req: AuthRequest): AdminExamFilters {
  return examListSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).query;
}

function parseExamCreate(req: AuthRequest): ExamCreateBody {
  return examCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseExamUpdate(req: AuthRequest): ExamUpdateBody {
  return examUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseExamResultCreate(req: AuthRequest): ExamResultCreateBody {
  return examResultCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseExamResultUpdate(req: AuthRequest): ExamResultUpdateBody {
  return examResultUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function hasOwnField<TField extends string>(
  body: Partial<Record<TField, unknown>>,
  field: TField,
) {
  return Object.prototype.hasOwnProperty.call(body, field);
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function assertPassingMarks(passingMarks: number, maxMarks: number) {
  if (passingMarks > maxMarks) {
    throw new AppError("Passing marks cannot exceed max marks", 400);
  }
}

function assertInvigilatorBelongsToSchool(
  invigilatorId: string | undefined,
  schoolId: string,
) {
  if (!invigilatorId) return;
  const row = db
    .prepare("SELECT id FROM users WHERE id = ? AND school_id = ?")
    .get(invigilatorId, schoolId) as UserIdentityRow | undefined;
  if (!row) {
    throw new AppError("Invigilator not found", 404);
  }
}

function getExamById(id: string, schoolId: string): AdminExam | undefined {
  return db
    .prepare(
      `SELECT ${EXAM_COLS}
       FROM exams e
       LEFT JOIN courses c ON e.course_id = c.id AND e.school_id = c.school_id
       LEFT JOIN users u ON e.invigilator_id = u.id AND e.school_id = u.school_id
       WHERE e.id = ? AND e.school_id = ?`,
    )
    .get(id, schoolId) as AdminExam | undefined;
}

function getExamResultById(
  id: string,
  schoolId: string,
): AdminExamResult | undefined {
  return db
    .prepare(
      `SELECT ${RESULT_COLS}
       FROM exam_results r
       INNER JOIN exams e ON e.id = r.exam_id AND e.school_id = r.school_id
       LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
       LEFT JOIN students s ON r.student_id = s.id AND r.school_id = s.school_id
       WHERE r.id = ? AND r.school_id = ?`,
    )
    .get(id, schoolId) as AdminExamResult | undefined;
}

router.get(
  "/",
  validate(examListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const filters = parseExamList(req);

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
    if (filters.course_id) {
      query += " AND e.course_id = ?";
      params.push(filters.course_id);
    }
    if (filters.status) {
      query += " AND e.status = ?";
      params.push(filters.status);
    }
    if (filters.exam_type) {
      query += " AND e.exam_type = ?";
      params.push(filters.exam_type);
    }

    query += " ORDER BY e.date DESC, e.start_time DESC, e.id DESC";
    const data = db.prepare(query).all(...params) as AdminExam[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(examIdSchema),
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
      | AdminExam
      | undefined;

    if (!data) return next(new AppError("Exam not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(examCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const body = parseExamCreate(req);
    const maxMarks = body.max_marks ?? 100;
    const passingMarks = body.passing_marks ?? 40;

    assertPassingMarks(passingMarks, maxMarks);
    assertCanManageExamCourse(req.user, body.course_id);
    assertInvigilatorBelongsToSchool(body.invigilator_id, schoolId);
    if (
      req.user.role === "teacher" &&
      body.invigilator_id &&
      body.invigilator_id !== req.user.id
    ) {
      return next(
        new AppError("Teachers can only assign themselves as invigilator", 403),
      );
    }

    const id = uuidv4();
    const nextInvigilatorId =
      body.invigilator_id ?? (req.user.role === "teacher" ? req.user.id : null);
    db.prepare(
      `INSERT INTO exams
        (id, title, course_id, exam_type, date, start_time, end_time, room,
         max_marks, passing_marks, status, instructions, invigilator_id,
         school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      body.title,
      body.course_id ?? null,
      body.exam_type ?? "midterm",
      body.date,
      body.start_time,
      body.end_time,
      normalizeOptionalText(body.room),
      maxMarks,
      passingMarks,
      body.status ?? "scheduled",
      normalizeOptionalText(body.instructions),
      nextInvigilatorId,
      schoolId,
    );

    const attendeeCount = seedExamAttendeesFromEnrollments(
      id,
      body.course_id ?? null,
      schoolId,
    );
    const data = getExamById(id, schoolId);
    if (!data) return next(new AppError("Exam not found", 404));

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
  validate(examUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    assertManageableExam(req.user, req.params.id);
    const current = getExamById(req.params.id, schoolId);
    if (!current) return next(new AppError("Exam not found", 404));

    const body = parseExamUpdate(req);
    if (body.course_id !== undefined) {
      assertCanManageExamCourse(req.user, body.course_id);
    }
    assertInvigilatorBelongsToSchool(body.invigilator_id, schoolId);
    if (
      req.user.role === "teacher" &&
      body.invigilator_id &&
      body.invigilator_id !== req.user.id
    ) {
      return next(
        new AppError("Teachers can only assign themselves as invigilator", 403),
      );
    }

    const nextMaxMarks = body.max_marks ?? current.max_marks;
    const nextPassingMarks = body.passing_marks ?? current.passing_marks;
    assertPassingMarks(nextPassingMarks, nextMaxMarks);
    const nextCourseId = body.course_id ?? current.course_id;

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
      body.title ?? current.title,
      nextCourseId,
      body.exam_type ?? current.exam_type,
      body.date ?? current.date,
      body.start_time ?? current.start_time,
      body.end_time ?? current.end_time,
      hasOwnField(body, "room")
        ? normalizeOptionalText(body.room)
        : current.room,
      nextMaxMarks,
      nextPassingMarks,
      body.status ?? current.status,
      hasOwnField(body, "instructions")
        ? normalizeOptionalText(body.instructions)
        : current.instructions,
      body.invigilator_id ?? current.invigilator_id,
      req.params.id,
      schoolId,
    );

    if (body.course_id !== undefined && body.course_id !== current.course_id) {
      seedExamAttendeesFromEnrollments(req.params.id, body.course_id, schoolId);
    }

    const data = getExamById(req.params.id, schoolId);
    if (!data) return next(new AppError("Exam not found", 404));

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
  validate(examIdSchema),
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
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

router.get(
  "/:examId/attendees",
  validate(examNestedIdSchema),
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
         ORDER BY s.name ASC, ea.student_id ASC`,
      )
      .all(req.params.examId, schoolId) as AdminExamAttendee[];

    res.json({ status: "success", data });
  }),
);

router.post(
  "/:examId/attendees",
  validate(examAttendeesCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.examId);
    const body = examAttendeesCreateSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).body;

    const uniqueStudentIds = [...new Set(body.student_ids)];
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
      data: { student_ids: uniqueStudentIds },
    });
  }),
);

router.get(
  "/:examId/results",
  validate(examNestedIdSchema),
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
         ORDER BY s.name ASC, r.student_id ASC`,
      )
      .all(req.params.examId, schoolId) as AdminExamResult[];

    res.json({ status: "success", data });
  }),
);

router.post(
  "/:examId/results",
  validate(examResultCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const exam = assertManageableExam(req.user, req.params.examId);
    const body = parseExamResultCreate(req);

    assertExamStudentEligible(req.user, exam, body.student_id);
    assertExamScore(body.marks_obtained, Number(exam.max_marks ?? 100));
    const nextPublishStatus = body.publish_status ?? "draft";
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
      body.student_id,
      body.marks_obtained,
      normalizeOptionalText(body.grade),
      normalizeOptionalText(body.remarks),
      body.status ?? "graded",
      nextPublishStatus,
      nextPublishStatus === "published" ? now : null,
      schoolId,
    );

    const data = getExamResultById(id, schoolId);
    if (!data) return next(new AppError("Exam result not found", 404));

    emitToSchool(schoolId, "exam-result:created", {
      id,
      exam_id: req.params.examId,
      student_id: body.student_id,
      publish_status: nextPublishStatus,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/results/:id",
  validate(examResultUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireExamSchoolId(req.user);
    const existing = getManageableExamResult(req.user, req.params.id);
    if (!existing) return next(new AppError("Exam result not found", 404));
    const current = getExamResultById(req.params.id, schoolId);
    if (!current) return next(new AppError("Exam result not found", 404));
    const exam = assertManageableExam(req.user, existing.exam_id);
    const body = parseExamResultUpdate(req);
    const nextStudentId = body.student_id ?? existing.student_id;
    const nextMarks = hasOwnField(body, "marks_obtained")
      ? body.marks_obtained ?? null
      : current.marks_obtained;
    const nextPublishStatus = body.publish_status ?? current.publish_status;
    const now = new Date().toISOString();
    const nextPublishedAt = body.publish_status
      ? body.publish_status === "published"
        ? current.published_at ?? now
        : null
      : current.published_at;

    assertExamStudentEligible(req.user, exam, nextStudentId);
    assertExamScore(nextMarks ?? undefined, Number(exam.max_marks ?? 100));
    if (body.publish_status) {
      assertExamResultPublishStatus(body.publish_status);
    }

    db.prepare(
      `UPDATE exam_results SET
        student_id = ?,
        marks_obtained = ?,
        grade = ?,
        remarks = ?,
        status = ?,
        publish_status = ?,
        published_at = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextStudentId,
      nextMarks,
      hasOwnField(body, "grade")
        ? normalizeOptionalText(body.grade)
        : current.grade,
      hasOwnField(body, "remarks")
        ? normalizeOptionalText(body.remarks)
        : current.remarks,
      body.status ?? current.status,
      nextPublishStatus,
      nextPublishedAt,
      req.params.id,
      schoolId,
    );

    const data = getExamResultById(req.params.id, schoolId);
    if (!data) return next(new AppError("Exam result not found", 404));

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
  validate(examResultIdSchema),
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

    const data = getExamResultById(req.params.id, schoolId);
    if (!data) return next(new AppError("Exam result not found", 404));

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
  validate(examResultIdSchema),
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

    const data = getExamResultById(req.params.id, schoolId);
    if (!data) return next(new AppError("Exam result not found", 404));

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
