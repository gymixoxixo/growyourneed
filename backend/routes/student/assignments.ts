import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface AssignmentRow {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: string;
  school_id: string;
  created_at: string;
}

const COLS = `a.id, a.course_id, c.name AS course_name, a.title, a.description,
  a.due_date, a.max_score, a.status, a.school_id, a.created_at`;

const router = Router();
router.use(protect);

// GET /api/student/assignments — assignments for courses student is enrolled in
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare(
        "SELECT id FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
      )
      .get(req.user.email, req.user.school_id) as { id: string } | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const assignments = db
      .prepare(
        `SELECT ${COLS}
         FROM assignments a
         JOIN courses c ON a.course_id = c.id
         JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = ?
         WHERE a.school_id = ? AND a.status != 'draft'
         ORDER BY a.due_date ASC`,
      )
      .all(student.id, req.user.school_id) as AssignmentRow[];

    res.json({ status: "success", data: assignments });
  }),
);

export default router;
