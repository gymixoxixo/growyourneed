import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface GradeRow {
  id: string;
  student_id: string;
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

const COLS = `g.id, g.student_id, g.course_id, c.name AS course_name,
  g.grade, g.score, g.semester, g.comments, g.school_id, g.created_at, g.updated_at`;

const router = Router();
router.use(protect);

// GET /api/student/grades — own grades
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, req.user.school_id) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const grades = db
      .prepare(
        `SELECT ${COLS}
         FROM grades g
         LEFT JOIN courses c ON g.course_id = c.id
         WHERE g.student_id = ? AND g.school_id = ?
         ORDER BY g.created_at DESC`,
      )
      .all(student.id, req.user.school_id) as GradeRow[];

    res.json({ status: "success", data: grades });
  }),
);

export default router;
