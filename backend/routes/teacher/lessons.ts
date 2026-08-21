import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface LessonPlanRow {
  id: string;
  title: string;
  subject: string | null;
  class_id: string | null;
  teacher_id: string;
  content: string | null;
  objectives: string | null;
  resources: string | null;
  status: "draft" | "published" | "archived";
  lesson_date: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

type LessonPlanStatus = LessonPlanRow["status"];

interface LessonPlanPayload {
  title?: string;
  subject?: string;
  class_id?: string;
  content?: string;
  objectives?: string;
  resources?: string;
  status?: string;
  lesson_date?: string;
}

const LESSON_PLAN_COLUMNS =
  "id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at";
const lessonPlanStatuses = new Set<LessonPlanStatus>(["draft", "published", "archived"]);

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function requireTeacherLessonSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped lesson access required", 403);
  }

  return req.user.school_id;
}

function normalizeLessonPlanStatus(status: string | undefined): LessonPlanStatus {
  if (!status) {
    return "draft";
  }

  if (!lessonPlanStatuses.has(status as LessonPlanStatus)) {
    throw new AppError("Invalid lesson plan status", 400);
  }

  return status as LessonPlanStatus;
}

async function getTeacherLessonPlan(
  planId: string,
  teacherId: string,
  schoolId: string,
): Promise<LessonPlanRow> {
  const plan = await qGet<LessonPlanRow>(
    `SELECT ${LESSON_PLAN_COLUMNS}
       FROM lesson_plans
       WHERE id = ?
         AND teacher_id = ?
         AND school_id = ?
       LIMIT 1`,
    [planId, teacherId, schoolId],
  );

  if (!plan) {
    throw new AppError("Lesson plan not found", 404);
  }

  return plan;
}

async function assertTeacherClassAccess(
  classId: string | undefined,
  teacherId: string,
  schoolId: string,
): Promise<void> {
  if (!classId) {
    return;
  }

  const teacherClass = await qGet<{ id: string }>(
    `SELECT cl.id
       FROM classes cl
       JOIN courses c ON cl.course_id = c.id
       WHERE cl.id = ?
         AND cl.school_id = ?
         AND c.teacher_id = ?
       LIMIT 1`,
    [classId, schoolId, teacherId],
  );

  if (!teacherClass) {
    throw new AppError("Class not found or not yours", 403);
  }
}

// GET /api/teacher/lessons — all lesson plans for the authenticated teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherLessonSchoolId(req);
    const { status, subject } = req.query as {
      status?: string;
      subject?: string;
    };

    let sql = `SELECT ${LESSON_PLAN_COLUMNS} FROM lesson_plans WHERE teacher_id = ? AND school_id = ?`;
    const params: (string | number)[] = [req.user.id, schoolId];

    if (status) {
      normalizeLessonPlanStatus(status);
      sql += ` AND status = ?`;
      params.push(status);
    }
    if (subject) {
      sql += ` AND subject LIKE ?`;
      params.push(`%${subject}%`);
    }

    sql += ` ORDER BY created_at DESC`;

    const plans = await qAll<LessonPlanRow>(sql, params);
    res.json({ status: "success", data: plans });
  }),
);

// GET /api/teacher/lessons/:id — single lesson plan
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherLessonSchoolId(req);
    const plan = await getTeacherLessonPlan(req.params.id, req.user.id, schoolId);
    res.json({ status: "success", data: plan });
  }),
);

// POST /api/teacher/lessons — create lesson plan
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherLessonSchoolId(req);
    const { title, subject, class_id, content, objectives, resources, status, lesson_date } =
      req.body as LessonPlanPayload;

    if (!title?.trim()) throw new AppError("Title is required", 400);
    const normalizedStatus = normalizeLessonPlanStatus(status);
    await assertTeacherClassAccess(class_id, req.user.id, schoolId);

    const id = uuidv4();
    const now = new Date().toISOString();

    await qRun(
      `INSERT INTO lesson_plans
        (id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        title.trim(),
        subject ?? null,
        class_id ?? null,
        req.user.id,
        content ?? null,
        objectives ?? null,
        resources ?? null,
        normalizedStatus,
        lesson_date ?? null,
        schoolId,
        now,
        now,
      ],
    );

    const plan = await getTeacherLessonPlan(id, req.user.id, schoolId);

    res.status(201).json({ status: "success", data: plan });
  }),
);

// PUT /api/teacher/lessons/:id — update lesson plan
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherLessonSchoolId(req);
    await getTeacherLessonPlan(req.params.id, req.user.id, schoolId);

    const { title, subject, class_id, content, objectives, resources, status, lesson_date } =
      req.body as LessonPlanPayload;
    const normalizedStatus = status === undefined ? undefined : normalizeLessonPlanStatus(status);
    await assertTeacherClassAccess(class_id, req.user.id, schoolId);

    const now = new Date().toISOString();

    await qRun(
      `UPDATE lesson_plans SET
        title = COALESCE(?, title),
        subject = COALESCE(?, subject),
        class_id = COALESCE(?, class_id),
        content = COALESCE(?, content),
        objectives = COALESCE(?, objectives),
        resources = COALESCE(?, resources),
        status = COALESCE(?, status),
        lesson_date = COALESCE(?, lesson_date),
        updated_at = ?
       WHERE id = ? AND school_id = ?`,
      [
        title?.trim() || null,
        subject ?? null,
        class_id ?? null,
        content ?? null,
        objectives ?? null,
        resources ?? null,
        normalizedStatus ?? null,
        lesson_date ?? null,
        now,
        req.params.id,
        schoolId,
      ],
    );

    const plan = await getTeacherLessonPlan(req.params.id, req.user.id, schoolId);

    res.json({ status: "success", data: plan });
  }),
);

// DELETE /api/teacher/lessons/:id — delete lesson plan
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherLessonSchoolId(req);
    await getTeacherLessonPlan(req.params.id, req.user.id, schoolId);

    await qRun("DELETE FROM lesson_plans WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    res.json({ status: "success", data: null });
  }),
);

export default router;
