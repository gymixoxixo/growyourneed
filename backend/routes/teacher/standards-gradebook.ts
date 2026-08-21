import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

type MasteryLevel = "not-yet" | "developing" | "proficient" | "mastered";

interface StandardRow {
  id: string;
  code: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StandardGradeRow {
  id: string;
  student_id: string;
  standard_id: string;
  course_id: string;
  teacher_id: string;
  mastery_level: MasteryLevel;
  evidence: string | null;
  assessed_at: string;
  school_id: string;
}

interface CourseAccessRow {
  id: string;
  teacher_id: string | null;
}

interface StandardGradePayload {
  student_id?: unknown;
  standard_id?: unknown;
  course_id?: unknown;
  mastery_level?: unknown;
  evidence?: unknown;
}

const STANDARD_COLUMNS =
  "id, code, title, description, subject, grade_level, school_id, created_at, updated_at";
const MASTERY_LEVELS = new Set<MasteryLevel>(["not-yet", "developing", "proficient", "mastered"]);

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireStandardsSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped standards access required", 403);
  }
  return req.user.school_id;
}

function parseRequiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400);
  }
  return value.trim();
}

function parseOptionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(`${field} must be text`, 400);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseMasteryLevel(value: unknown): MasteryLevel {
  if (typeof value !== "string" || !MASTERY_LEVELS.has(value as MasteryLevel)) {
    throw new AppError("Invalid mastery_level", 400);
  }
  return value as MasteryLevel;
}

async function fetchStandard(id: string, schoolId: string): Promise<StandardRow> {
  const standard = await qGet<StandardRow>(
    `SELECT ${STANDARD_COLUMNS}
     FROM standards
     WHERE id = ?
       AND school_id = ?`,
    [id, schoolId],
  );
  if (!standard) throw new AppError("Standard not found", 404);
  return standard;
}

async function assertCourseAccess(req: AuthRequest, courseId: string, schoolId: string) {
  const course = await qGet<CourseAccessRow>(
    "SELECT id, teacher_id FROM courses WHERE id = ? AND school_id = ?",
    [courseId, schoolId],
  );
  if (!course) throw new AppError("Course not found", 404);
  if (req.user.role === "teacher" && course.teacher_id !== req.user.id) {
    throw new AppError("Course not found or not yours", 403);
  }
}

async function assertActiveStudent(studentId: string, schoolId: string) {
  const student = await qGet<{ id: string }>(
    "SELECT id FROM students WHERE id = ? AND school_id = ? AND status = 'active'",
    [studentId, schoolId],
  );
  if (!student) throw new AppError("Student not found", 404);
}

async function assertEnrollment(studentId: string, courseId: string, schoolId: string) {
  const enrollment = await qGet<{ id: string }>(
    `SELECT id
     FROM enrollments
     WHERE student_id = ?
       AND course_id = ?
       AND school_id = ?
       AND status = 'active'`,
    [studentId, courseId, schoolId],
  );
  if (!enrollment) throw new AppError("Student is not actively enrolled in this course", 403);
}

// GET /api/teacher/standards-gradebook/standards
router.get(
  "/standards",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireStandardsSchoolId(req);
    const standards = await qAll<StandardRow>(
      `SELECT ${STANDARD_COLUMNS}
       FROM standards
       WHERE school_id = ?
       ORDER BY subject, code`,
      [schoolId],
    );
    res.json({ status: "success", data: standards });
  }),
);

// POST /api/teacher/standards-gradebook/standards
router.post(
  "/standards",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireStandardsSchoolId(req);
    const payload = isRecord(req.body) ? req.body : {};
    const code = parseRequiredText(payload.code, "code");
    const title = parseRequiredText(payload.title, "title");
    const id = uuidv4();

    await qRun(
      `INSERT INTO standards (
         id, code, title, description, subject, grade_level, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        code,
        title,
        parseOptionalText(payload.description, "description"),
        parseOptionalText(payload.subject, "subject"),
        parseOptionalText(payload.grade_level, "grade_level"),
        schoolId,
      ],
    );

    res.status(201).json({ status: "success", data: await fetchStandard(id, schoolId) });
  }),
);

// PUT /api/teacher/standards-gradebook/standards/:id
router.put(
  "/standards/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireStandardsSchoolId(req);
    const existing = await fetchStandard(req.params.id, schoolId);
    const payload = isRecord(req.body) ? req.body : {};

    await qRun(
      `UPDATE standards
       SET code = ?,
           title = ?,
           description = ?,
           subject = ?,
           grade_level = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND school_id = ?`,
      [
        parseOptionalText(payload.code, "code") ?? existing.code,
        parseOptionalText(payload.title, "title") ?? existing.title,
        payload.description === undefined
          ? existing.description
          : parseOptionalText(payload.description, "description"),
        payload.subject === undefined
          ? existing.subject
          : parseOptionalText(payload.subject, "subject"),
        payload.grade_level === undefined
          ? existing.grade_level
          : parseOptionalText(payload.grade_level, "grade_level"),
        existing.id,
        schoolId,
      ],
    );

    res.json({ status: "success", data: await fetchStandard(existing.id, schoolId) });
  }),
);

// DELETE /api/teacher/standards-gradebook/standards/:id
router.delete(
  "/standards/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireStandardsSchoolId(req);
    const existing = await fetchStandard(req.params.id, schoolId);
    await qRun("DELETE FROM standards WHERE id = ? AND school_id = ?", [existing.id, schoolId]);
    res.json({ status: "success", data: null });
  }),
);

// GET /api/teacher/standards-gradebook/grades/:courseId
router.get(
  "/grades/:courseId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireStandardsSchoolId(req);
    await assertCourseAccess(req, req.params.courseId, schoolId);

    const grades = await qAll<
      StandardGradeRow & {
        student_name: string;
        standard_code: string;
        standard_title: string;
      }
    >(
      `SELECT sg.id, sg.student_id, sg.standard_id, sg.course_id, sg.teacher_id,
              sg.mastery_level, sg.evidence, sg.assessed_at, sg.school_id,
              s.name AS student_name, st.code AS standard_code, st.title AS standard_title
       FROM standard_grades sg
       JOIN students s
         ON s.id = sg.student_id
        AND s.school_id = sg.school_id
       JOIN standards st
         ON st.id = sg.standard_id
        AND st.school_id = sg.school_id
       WHERE sg.course_id = ?
         AND sg.school_id = ?
       ORDER BY s.name, st.code`,
      [req.params.courseId, schoolId],
    );
    res.json({ status: "success", data: grades });
  }),
);

// POST /api/teacher/standards-gradebook/grades
router.post(
  "/grades",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireStandardsSchoolId(req);
    const payload = (isRecord(req.body) ? req.body : {}) as StandardGradePayload;
    const studentId = parseRequiredText(payload.student_id, "student_id");
    const standardId = parseRequiredText(payload.standard_id, "standard_id");
    const courseId = parseRequiredText(payload.course_id, "course_id");
    const masteryLevel = parseMasteryLevel(payload.mastery_level);

    await assertCourseAccess(req, courseId, schoolId);
    await fetchStandard(standardId, schoolId);
    await assertActiveStudent(studentId, schoolId);
    await assertEnrollment(studentId, courseId, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO standard_grades (
         id, student_id, standard_id, course_id, teacher_id, mastery_level,
         evidence, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_id, standard_id, course_id)
       DO UPDATE SET
         teacher_id = excluded.teacher_id,
         mastery_level = excluded.mastery_level,
         evidence = excluded.evidence,
         assessed_at = CURRENT_TIMESTAMP`,
      [
        id,
        studentId,
        standardId,
        courseId,
        req.user.id,
        masteryLevel,
        parseOptionalText(payload.evidence, "evidence"),
        schoolId,
      ],
    );

    res.status(201).json({ status: "success", data: { id } });
  }),
);

export default router;
