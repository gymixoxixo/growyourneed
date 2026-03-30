import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

const getPortfolioStudents = catchAsync(
  async (req: AuthRequest, res: Response) => {
    const students = db
      .prepare(
        `SELECT DISTINCT s.id, s.name, s.id AS student_number, s.grade
       FROM students s
       JOIN enrollments e ON e.student_id = s.id
       JOIN courses co ON co.id = e.course_id
       WHERE co.teacher_id = ? AND s.school_id = ?
       ORDER BY s.name`,
      )
      .all(req.user.id, req.user.school_id) as Array<{
      id: string;
      name: string;
      student_number: string;
      grade: string;
    }>;
    res.json({ status: "success", data: students });
  },
);

// GET /api/teacher/portfolios — students in teacher's classes with portfolio data
router.get("/", getPortfolioStudents);

// GET /api/teacher/portfolios/students — alias for frontend compatibility
router.get("/students", getPortfolioStudents);

// GET /api/teacher/portfolios/:studentId — full portfolio for a student
router.get(
  "/:studentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.params.studentId;
    const school = req.user.school_id;

    const [student, grades, submissions, skills, wellness, attendance] = [
      db
        .prepare(
          `SELECT id, name, email, grade, status FROM students WHERE id = ? AND school_id = ?`,
        )
        .get(sid, school),
      db
        .prepare(
          `SELECT g.id, g.student_id, g.course_id, g.grade, g.score, g.semester, g.comments, g.created_at, c.name AS course_name FROM grades g JOIN courses c ON c.id = g.course_id WHERE g.student_id = ? AND g.school_id = ? ORDER BY g.created_at DESC LIMIT 20`,
        )
        .all(sid, school),
      db
        .prepare(
          `SELECT sub.id, sub.assignment_id, sub.student_id, sub.file_url, sub.text_content, sub.submitted_at, sub.status, sub.score, sub.feedback, a.title AS assignment_title FROM submissions sub JOIN assignments a ON a.id = sub.assignment_id WHERE sub.student_id = ? AND sub.school_id = ? AND sub.score IS NOT NULL ORDER BY sub.submitted_at DESC LIMIT 10`,
        )
        .all(sid, school),
      db
        .prepare(
          `SELECT id, student_id, name, category, level, progress, verified, verified_by, notes, school_id, created_at, updated_at FROM skills WHERE student_id = ? AND school_id = ? ORDER BY updated_at DESC LIMIT 10`,
        )
        .all(sid, school),
      db
        .prepare(
          `SELECT id, student_id, category, severity, title, description, recommendations, resolved, resolved_at, counselor_id, school_id, created_at, updated_at FROM wellness_records WHERE student_id = ? AND school_id = ? ORDER BY created_at DESC LIMIT 5`,
        )
        .all(sid, school),
      db
        .prepare(
          `SELECT status, COUNT(*) AS count FROM attendance WHERE student_id = ? AND school_id = ? GROUP BY status`,
        )
        .all(sid, school),
    ];

    res.json({
      status: "success",
      data: { student, grades, submissions, skills, wellness, attendance },
    });
  }),
);

export default router;
