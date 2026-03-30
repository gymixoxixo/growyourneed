import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface CourseRow {
  id: string;
  name: string;
  code: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  description: string | null;
  credits: number;
  status: string;
  school_id: string;
  enrollment_status: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/student/courses — courses the student is enrolled in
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

    const courses = db
      .prepare(
        `SELECT c.id, c.name, c.code, c.teacher_id, u.name AS teacher_name,
          c.description, c.credits, c.status, c.school_id, c.created_at,
          e.status AS enrollment_status
         FROM enrollments e
         JOIN courses c ON e.course_id = c.id
         LEFT JOIN users u ON c.teacher_id = u.id
         WHERE e.student_id = ? AND c.school_id = ?
         ORDER BY c.name ASC`,
      )
      .all(student.id, req.user.school_id) as CourseRow[];

    res.json({ status: "success", data: courses });
  }),
);

export default router;
