import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface TeacherStats {
  studentCount: number;
  classCount: number;
  courseCount: number;
  avgGrade: number | null;
  attendanceRate: number | null;
}

interface AtRiskStudent {
  id: string;
  name: string;
  email: string;
  avg_marks: number | null;
  absence_count: number;
}

interface GradeDistribution {
  grade: string;
  count: number;
}

interface AttendanceTrend {
  week_start: string;
  total: number;
  present: number;
  rate: number;
}

const router = Router();
router.use(protect);

// GET /api/teacher/reports/stats — summary statistics for this teacher
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const tid = req.user.id;

    const studentCount = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT e.student_id) AS count
           FROM enrollments e
           JOIN courses c ON e.course_id = c.id
           WHERE c.school_id = ? AND c.teacher_id = ?`,
        )
        .get(sid, tid) as { count: number }
    ).count;

    const courseCount = (
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM courses WHERE school_id = ? AND teacher_id = ?",
        )
        .get(sid, tid) as { count: number }
    ).count;

    const classCount = (
      db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM classes cl
           JOIN courses c ON cl.course_id = c.id
           WHERE c.school_id = ? AND c.teacher_id = ?`,
        )
        .get(sid, tid) as { count: number }
    ).count;

    const gradeRow = db
      .prepare(
        `SELECT AVG(CAST(er.marks_obtained AS REAL)) AS avg
         FROM exam_results er
         JOIN exams e ON er.exam_id = e.id
         JOIN courses c ON e.course_id = c.id
         WHERE c.school_id = ? AND c.teacher_id = ?`,
      )
      .get(sid, tid) as { avg: number | null };

    const attendanceRow = db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_count
         FROM attendance a
         JOIN enrollments e ON a.student_id = e.student_id
         JOIN courses c ON e.course_id = c.id
         WHERE c.school_id = ? AND c.teacher_id = ? AND a.school_id = ?`,
      )
      .get(sid, tid, sid) as { total: number; present_count: number };

    const attendanceRate =
      attendanceRow.total > 0
        ? Math.round((attendanceRow.present_count / attendanceRow.total) * 100)
        : null;

    const stats: TeacherStats = {
      studentCount,
      classCount,
      courseCount,
      avgGrade:
        gradeRow.avg !== null ? Math.round(gradeRow.avg * 10) / 10 : null,
      attendanceRate,
    };
    res.json({ status: "success", data: stats });
  }),
);

// GET /api/teacher/reports/at-risk — students with low performance or high absences
router.get(
  "/at-risk",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const tid = req.user.id;

    const students = db
      .prepare(
        `SELECT
           s.id, s.name, s.email,
           AVG(CAST(er.marks_obtained AS REAL)) AS avg_marks,
           SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absence_count
         FROM students s
         JOIN enrollments e ON s.id = e.student_id
         JOIN courses c ON e.course_id = c.id
         LEFT JOIN exam_results er ON er.student_id = s.id AND er.school_id = ?
         LEFT JOIN attendance a ON a.student_id = s.id AND a.school_id = ?
         WHERE c.school_id = ? AND c.teacher_id = ?
         GROUP BY s.id, s.name, s.email
         HAVING avg_marks < 60 OR absence_count >= 3
         ORDER BY avg_marks ASC`,
      )
      .all(sid, sid, sid, tid) as AtRiskStudent[];

    res.json({ status: "success", results: students.length, data: students });
  }),
);

// GET /api/teacher/reports/grade-distribution — letter-grade breakdown
router.get(
  "/grade-distribution",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const tid = req.user.id;

    const distribution = db
      .prepare(
        `SELECT g.grade, COUNT(*) AS count
         FROM grades g
         JOIN courses c ON g.course_id = c.id
         WHERE c.school_id = ? AND c.teacher_id = ?
         GROUP BY g.grade
         ORDER BY g.grade`,
      )
      .all(sid, tid) as GradeDistribution[];

    res.json({ status: "success", data: distribution });
  }),
);

// GET /api/teacher/reports/attendance-trend — weekly attendance rates for last 28 days
router.get(
  "/attendance-trend",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const tid = req.user.id;

    const trend = db
      .prepare(
        `SELECT
           date(a.date, 'weekday 1', '-6 days') AS week_start,
           COUNT(*) AS total,
           SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present
         FROM attendance a
         JOIN enrollments e ON a.student_id = e.student_id
         JOIN courses c ON e.course_id = c.id
         WHERE c.school_id = ? AND c.teacher_id = ? AND a.school_id = ?
           AND a.date >= date('now', '-28 days')
         GROUP BY week_start
         ORDER BY week_start`,
      )
      .all(sid, tid, sid) as {
      week_start: string;
      total: number;
      present: number;
    }[];

    const data: AttendanceTrend[] = trend.map((row) => ({
      week_start: row.week_start,
      total: row.total,
      present: row.present,
      rate: row.total > 0 ? Math.round((row.present / row.total) * 100) : 0,
    }));

    res.json({ status: "success", data });
  }),
);

export default router;
