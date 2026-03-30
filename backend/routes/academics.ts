import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// Academic overview: courses, enrollment stats, grade distribution
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const courses = db
      .prepare(
        `
    SELECT c.id, c.name, c.code, c.teacher_id, c.description, c.credits, c.status, c.school_id, c.created_at, c.updated_at, u.name as teacher_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') as enrolled_count
    FROM courses c LEFT JOIN users u ON c.teacher_id = u.id WHERE c.school_id = ?
  `,
      )
      .all(sid);

    const gradeDistribution = db
      .prepare(
        `
    SELECT c.name as course_name, 
      AVG(CAST(g.grade AS REAL)) as average_grade,
      COUNT(g.id) as total_grades
    FROM grades g LEFT JOIN courses c ON g.course_id = c.id
    WHERE g.school_id = ? GROUP BY g.course_id
  `,
      )
      .all(sid);

    const attendanceSummary = db
      .prepare(
        `
    SELECT status, COUNT(*) as count 
    FROM attendance WHERE school_id = ? AND date >= date('now', '-30 days') 
    GROUP BY status
  `,
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        courses,
        grade_distribution: gradeDistribution,
        attendance_summary: attendanceSummary,
      },
    });
  }),
);

// Student academic record
router.get(
  "/student/:student_id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const studentId = req.params.student_id;
    const enrollments = db
      .prepare(
        "SELECT e.id, e.student_id, e.course_id, e.enrollment_date, e.status, e.school_id, e.created_at, e.updated_at, c.name as course_name FROM enrollments e LEFT JOIN courses c ON e.course_id = c.id WHERE e.student_id = ? AND e.school_id = ?",
      )
      .all(studentId, sid);
    const grades = db
      .prepare(
        "SELECT g.id, g.student_id, g.course_id, g.grade, g.semester, g.comments, g.school_id, g.created_at, g.updated_at, c.name as course_name FROM grades g LEFT JOIN courses c ON g.course_id = c.id WHERE g.student_id = ? AND g.school_id = ?",
      )
      .all(studentId, sid);
    const attendance = db
      .prepare(
        "SELECT status, COUNT(*) as count FROM attendance WHERE student_id = ? AND school_id = ? GROUP BY status",
      )
      .all(studentId, sid);
    res.json({ status: "success", data: { enrollments, grades, attendance } });
  }),
);

export default router;
