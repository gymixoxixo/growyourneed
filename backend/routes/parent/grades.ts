import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface GradeRow {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  grade: string;
  score: number | null;
  semester: string | null;
  comments: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `g.id, g.student_id, s.name AS student_name, g.course_id,
  c.name AS course_name, g.grade, g.score, g.semester, g.comments,
  g.school_id, g.created_at, g.updated_at`;

const router = Router();
router.use(protect);

// GET /api/parent/grades — grades for all children of this parent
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

    const grades = db
      .prepare(
        `SELECT ${COLS}
         FROM grades g
         LEFT JOIN students s ON g.student_id = s.id
         LEFT JOIN courses c ON g.course_id = c.id
         WHERE g.student_id IN (${placeholders}) AND g.school_id = ?
         ORDER BY s.name ASC, g.created_at DESC`,
      )
      .all(...ids, req.user.school_id) as GradeRow[];

    res.json({ status: "success", data: grades });
  }),
);

export default router;
