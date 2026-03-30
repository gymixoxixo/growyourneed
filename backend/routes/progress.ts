import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// Student progress overview
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const sid = req.user.school_id;

    if (student_id) {
      const grades = db
        .prepare(
          "SELECT g.id, g.student_id, g.course_id, g.grade, g.semester, g.comments, g.school_id, g.created_at, g.updated_at, c.name as course_name FROM grades g LEFT JOIN courses c ON g.course_id = c.id WHERE g.student_id = ? AND g.school_id = ?",
        )
        .all(student_id, sid);
      const attendance = db
        .prepare(
          "SELECT status, COUNT(*) as count FROM attendance WHERE student_id = ? AND school_id = ? GROUP BY status",
        )
        .all(student_id, sid);
      const assignments = db
        .prepare(
          "SELECT a.id, a.course_id, a.title, a.description, a.due_date, a.max_score, a.status, a.school_id, a.created_at, a.updated_at, c.name as course_name FROM assignments a LEFT JOIN courses c ON a.course_id = c.id WHERE a.school_id = ? AND a.course_id IN (SELECT course_id FROM enrollments WHERE student_id = ? AND school_id = ?)",
        )
        .all(sid, student_id, sid);
      return res.json({
        status: "success",
        data: { grades, attendance, assignments },
      });
    }

    // School-wide progress
    const coursePerformance = db
      .prepare(
        `
    SELECT c.name, AVG(CAST(g.grade AS REAL)) as avg_grade, COUNT(DISTINCT g.student_id) as student_count
    FROM grades g LEFT JOIN courses c ON g.course_id = c.id WHERE g.school_id = ? GROUP BY g.course_id
  `,
      )
      .all(sid);

    const attendanceRate = db
      .prepare(
        `
    SELECT 
      ROUND(100.0 * SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / COUNT(*), 1) as attendance_rate
    FROM attendance WHERE school_id = ? AND date >= date('now', '-30 days')
  `,
      )
      .get(sid);

    const objectiveProgress = db
      .prepare(
        "SELECT id, title, progress, status FROM objectives WHERE school_id = ?",
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        course_performance: coursePerformance,
        attendance_rate: attendanceRate,
        objectives: objectiveProgress,
      },
    });
  }),
);

export default router;
