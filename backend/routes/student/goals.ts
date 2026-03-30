import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface StudentGoalRow {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  progress: number;
  status: "active" | "completed" | "paused";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
}

function getStudent(email: string, schoolId: string): StudentRow | undefined {
  return db
    .prepare(
      "SELECT id FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
    )
    .get(email, schoolId) as StudentRow | undefined;
}

const router = Router();
router.use(protect);

// GET /api/student/goals — list my goals
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }
    const goals = db
      .prepare(
        `SELECT id, student_id, title, description, target_date, progress, status, school_id, created_at, updated_at FROM student_goals WHERE student_id = ? AND school_id = ?
         ORDER BY status ASC, created_at DESC`,
      )
      .all(student.id, req.user.school_id) as StudentGoalRow[];
    res.json({ status: "success", data: goals });
  }),
);

// POST /api/student/goals — create goal
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const { title, description, target_date } = req.body as {
      title: string;
      description?: string;
      target_date?: string;
    };
    if (!title?.trim()) throw new AppError("Title is required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO student_goals (id, student_id, title, description, target_date, school_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student.id,
      title.trim(),
      description?.trim() || null,
      target_date || null,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT /api/student/goals/:id — update progress or status
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const goal = db
      .prepare(
        `SELECT id FROM student_goals WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!goal) throw new AppError("Goal not found", 404);

    const { title, description, target_date, progress, status } = req.body as {
      title?: string;
      description?: string;
      target_date?: string;
      progress?: number;
      status?: string;
    };

    const clampedProgress =
      progress !== undefined
        ? Math.min(100, Math.max(0, Math.round(progress)))
        : undefined;
    const validStatuses = ["active", "completed", "paused"];
    const safeStatus = validStatuses.includes(status ?? "")
      ? status
      : undefined;

    db.prepare(
      `UPDATE student_goals
       SET title = COALESCE(?, title),
           description = COALESCE(?, description),
           target_date = COALESCE(?, target_date),
           progress = COALESCE(?, progress),
           status = COALESCE(?, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(
      title?.trim() || null,
      description?.trim() || null,
      target_date || null,
      clampedProgress ?? null,
      safeStatus ?? null,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/student/goals/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const goal = db
      .prepare(
        `SELECT id FROM student_goals WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!goal) throw new AppError("Goal not found", 404);

    db.prepare(`DELETE FROM student_goals WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
