import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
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

const router = Router();
router.use(protect);

// GET /api/teacher/lessons — all lesson plans for the authenticated teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, subject } = req.query as {
      status?: string;
      subject?: string;
    };

    let sql = `SELECT id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at FROM lesson_plans WHERE teacher_id = ? AND school_id = ?`;
    const params: (string | number)[] = [req.user.id, req.user.school_id];

    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }
    if (subject) {
      sql += ` AND subject LIKE ?`;
      params.push(`%${subject}%`);
    }

    sql += ` ORDER BY created_at DESC`;

    const plans = db.prepare(sql).all(...params) as LessonPlanRow[];
    res.json({ status: "success", data: plans });
  }),
);

// GET /api/teacher/lessons/:id — single lesson plan
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const plan = db
      .prepare(
        "SELECT id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at FROM lesson_plans WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | LessonPlanRow
      | undefined;

    if (!plan) throw new AppError("Lesson plan not found", 404);
    res.json({ status: "success", data: plan });
  }),
);

// POST /api/teacher/lessons — create lesson plan
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      title,
      subject,
      class_id,
      content,
      objectives,
      resources,
      status = "draft",
      lesson_date,
    } = req.body as {
      title: string;
      subject?: string;
      class_id?: string;
      content?: string;
      objectives?: string;
      resources?: string;
      status?: string;
      lesson_date?: string;
    };

    if (!title?.trim()) throw new AppError("Title is required", 400);

    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO lesson_plans
        (id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title.trim(),
      subject ?? null,
      class_id ?? null,
      req.user.id,
      content ?? null,
      objectives ?? null,
      resources ?? null,
      status,
      lesson_date ?? null,
      req.user.school_id,
      now,
      now,
    );

    const plan = db
      .prepare(
        "SELECT id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at FROM lesson_plans WHERE id = ? AND school_id = ?",
      )
      .get(id, req.user.school_id) as LessonPlanRow;

    res.status(201).json({ status: "success", data: plan });
  }),
);

// PUT /api/teacher/lessons/:id — update lesson plan
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        "SELECT id FROM lesson_plans WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;

    if (!existing) throw new AppError("Lesson plan not found", 404);

    const {
      title,
      subject,
      class_id,
      content,
      objectives,
      resources,
      status,
      lesson_date,
    } = req.body as Partial<{
      title: string;
      subject: string;
      class_id: string;
      content: string;
      objectives: string;
      resources: string;
      status: string;
      lesson_date: string;
    }>;

    const now = new Date().toISOString();

    db.prepare(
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
    ).run(
      title ?? null,
      subject ?? null,
      class_id ?? null,
      content ?? null,
      objectives ?? null,
      resources ?? null,
      status ?? null,
      lesson_date ?? null,
      now,
      req.params.id,
      req.user.school_id,
    );

    const plan = db
      .prepare(
        "SELECT id, title, subject, class_id, teacher_id, content, objectives, resources, status, lesson_date, school_id, created_at, updated_at FROM lesson_plans WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as LessonPlanRow;

    res.json({ status: "success", data: plan });
  }),
);

// DELETE /api/teacher/lessons/:id — delete lesson plan
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        "SELECT id FROM lesson_plans WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;

    if (!existing) throw new AppError("Lesson plan not found", 404);

    db.prepare("DELETE FROM lesson_plans WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );

    res.json({ status: "success", data: null });
  }),
);

export default router;
