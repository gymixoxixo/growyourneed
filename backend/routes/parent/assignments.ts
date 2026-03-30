import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface AssignmentRow {
  id: string;
  title: string;
  description: string | null;
  course_id: string;
  course_name: string | null;
  due_date: string | null;
  status: string;
  max_score: number | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `a.id, a.title, a.description, a.course_id, c.name AS course_name,
  a.due_date, a.status, a.max_score,
  a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);

// GET /api/parent/assignments — assignments for all children
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        "SELECT id FROM students WHERE parent_email = ? AND school_id = ?",
      )
      .all(req.user.email, req.user.school_id) as { id: string }[];

    if (children.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = children.map(() => "?").join(", ");
    const ids = children.map((c) => c.id);

    const assignments = db
      .prepare(
        `SELECT DISTINCT ${COLS}
         FROM assignments a
         LEFT JOIN courses c ON a.course_id = c.id
         INNER JOIN enrollments e ON e.course_id = a.course_id AND e.status = 'active'
         WHERE a.school_id = ?
           AND e.student_id IN (${placeholders})
         ORDER BY a.due_date ASC`,
      )
      .all(req.user.school_id, ...ids) as AssignmentRow[];

    res.json({ status: "success", data: assignments });
  }),
);

export default router;
