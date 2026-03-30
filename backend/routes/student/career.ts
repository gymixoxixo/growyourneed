import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface CareerGoalRow {
  id: string;
  student_id: string;
  career_title: string;
  description: string | null;
  steps_json: string | null;
  target_year: number | null;
  status: "exploring" | "planning" | "active";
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

// GET /api/student/career — my career goals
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
        `SELECT id, student_id, career_title, description, steps_json, target_year, status, school_id, created_at, updated_at FROM career_goals WHERE student_id = ? AND school_id = ?
         ORDER BY created_at DESC`,
      )
      .all(student.id, req.user.school_id) as CareerGoalRow[];
    res.json({ status: "success", data: goals });
  }),
);

// POST /api/student/career — create career goal
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const { career_title, description, steps, target_year, status } =
      req.body as {
        career_title: string;
        description?: string;
        steps?: string[];
        target_year?: number;
        status?: string;
      };
    if (!career_title?.trim())
      throw new AppError("career_title is required", 400);

    const validStatuses = ["exploring", "planning", "active"];
    const goalStatus = validStatuses.includes(status ?? "")
      ? status
      : "exploring";

    const id = uuidv4();
    db.prepare(
      `INSERT INTO career_goals (id, student_id, career_title, description, steps_json, target_year, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student.id,
      career_title.trim(),
      description?.trim() || null,
      steps ? JSON.stringify(steps) : null,
      target_year || null,
      goalStatus,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT /api/student/career/:id — update career goal
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const goal = db
      .prepare(
        `SELECT id FROM career_goals WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!goal) throw new AppError("Career goal not found", 404);

    const { career_title, description, steps, target_year, status } =
      req.body as {
        career_title?: string;
        description?: string;
        steps?: string[];
        target_year?: number;
        status?: string;
      };

    const validStatuses = ["exploring", "planning", "active"];
    db.prepare(
      `UPDATE career_goals
       SET career_title = COALESCE(?, career_title),
           description = COALESCE(?, description),
           steps_json = COALESCE(?, steps_json),
           target_year = COALESCE(?, target_year),
           status = CASE WHEN ? IN ('exploring','planning','active') THEN ? ELSE status END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(
      career_title?.trim() || null,
      description?.trim() || null,
      steps ? JSON.stringify(steps) : null,
      target_year || null,
      status || "",
      validStatuses.includes(status ?? "") ? status : null,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/student/career/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const goal = db
      .prepare(
        `SELECT id FROM career_goals WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!goal) throw new AppError("Career goal not found", 404);

    db.prepare(`DELETE FROM career_goals WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
