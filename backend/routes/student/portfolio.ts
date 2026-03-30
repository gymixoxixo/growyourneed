import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface PortfolioItemRow {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  category: "essay" | "project" | "artwork" | "certificate" | "other";
  file_url: string | null;
  achievement_date: string | null;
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

// GET /api/student/portfolio — list my portfolio items
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }
    const items = db
      .prepare(
        `SELECT id, student_id, title, description, category, file_url, achievement_date, school_id, created_at, updated_at FROM portfolio_items
         WHERE student_id = ? AND school_id = ?
         ORDER BY achievement_date DESC, created_at DESC`,
      )
      .all(student.id, req.user.school_id) as PortfolioItemRow[];
    res.json({ status: "success", data: items });
  }),
);

// POST /api/student/portfolio — add item
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const { title, description, category, file_url, achievement_date } =
      req.body as {
        title: string;
        description?: string;
        category: string;
        file_url?: string;
        achievement_date?: string;
      };
    if (!title?.trim()) throw new AppError("Title is required", 400);

    const validCategories = [
      "essay",
      "project",
      "artwork",
      "certificate",
      "other",
    ];
    if (!validCategories.includes(category))
      throw new AppError("Invalid category", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO portfolio_items (id, student_id, title, description, category, file_url, achievement_date, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student.id,
      title.trim(),
      description?.trim() || null,
      category,
      file_url || null,
      achievement_date || null,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/student/portfolio/:id — remove item
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const item = db
      .prepare(
        `SELECT id FROM portfolio_items WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!item) throw new AppError("Portfolio item not found", 404);

    db.prepare(`DELETE FROM portfolio_items WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
