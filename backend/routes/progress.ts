import { Response, Router } from "express";
import type {
  AdminCoursePerformance,
  AdminProgressAssignment,
  AdminProgressAttendanceCount,
  AdminProgressGrade,
  AdminSchoolProgressData,
  AdminStudentProgressData,
} from "../../shared/admin-strategic-goals";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { progressListSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

type StudentRow = { id: string };

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function assertStudentInSchool(studentId: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as StudentRow | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

// Student progress overview
router.get(
  "/",
  validate(progressListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const sid = requireSchoolId(req);

    if (student_id) {
      assertStudentInSchool(student_id, sid);
      const grades = db
        .prepare(
          `SELECT g.id,
                  g.student_id,
                  g.course_id,
                  g.grade,
                  g.semester,
                  g.comments,
                  g.school_id,
                  g.created_at,
                  g.updated_at,
                  c.name AS course_name
           FROM grades g
           LEFT JOIN courses c
             ON g.course_id = c.id
            AND c.school_id = g.school_id
           WHERE g.student_id = ? AND g.school_id = ?
           ORDER BY g.created_at DESC`,
        )
        .all(student_id, sid) as AdminProgressGrade[];
      const attendance = db
        .prepare(
          `SELECT status, COUNT(*) AS count
           FROM attendance
           WHERE student_id = ? AND school_id = ?
           GROUP BY status
           ORDER BY status ASC`,
        )
        .all(student_id, sid) as AdminProgressAttendanceCount[];
      const assignments = db
        .prepare(
          `SELECT a.id,
                  a.course_id,
                  a.title,
                  a.description,
                  a.due_date,
                  a.max_score,
                  a.status,
                  a.school_id,
                  a.created_at,
                  a.updated_at,
                  c.name AS course_name
           FROM assignments a
           LEFT JOIN courses c
             ON a.course_id = c.id
            AND c.school_id = a.school_id
           WHERE a.school_id = ?
             AND a.course_id IN (
               SELECT course_id
               FROM enrollments
               WHERE student_id = ? AND school_id = ?
             )
           ORDER BY a.due_date ASC`,
        )
        .all(sid, student_id, sid) as AdminProgressAssignment[];
      const data: AdminStudentProgressData = { grades, attendance, assignments };
      return res.json({
        status: "success",
        data,
      });
    }

    // School-wide progress
    const coursePerformance = db
      .prepare(
        `
        SELECT c.name AS name,
               AVG(CAST(g.grade AS REAL)) AS avg_grade,
               COUNT(DISTINCT g.student_id) AS student_count
        FROM grades g
        LEFT JOIN courses c
          ON g.course_id = c.id
         AND c.school_id = g.school_id
        WHERE g.school_id = ?
        GROUP BY g.course_id, c.name
        ORDER BY c.name ASC
        `,
      )
      .all(sid) as AdminCoursePerformance[];

    const attendanceRate = db
      .prepare(
        `
        SELECT ROUND(
                 100.0 * SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END)
                 / NULLIF(COUNT(*), 0),
                 1
               ) AS attendance_rate
        FROM attendance
        WHERE school_id = ? AND date >= date('now', '-30 days')
        `,
      )
      .get(sid) as { attendance_rate: number | null } | undefined;

    const objectiveProgress = db
      .prepare(
        `SELECT id, title, progress, status
         FROM objectives
         WHERE school_id = ?
         ORDER BY created_at DESC`,
      )
      .all(sid) as AdminSchoolProgressData["objectives"];

    const data: AdminSchoolProgressData = {
      course_performance: coursePerformance,
      attendance_rate: attendanceRate ?? null,
      objectives: objectiveProgress,
    };
    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
