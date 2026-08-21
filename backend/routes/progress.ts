import { type Response, Router } from "express";
import type {
  AdminCoursePerformance,
  AdminProgressAssignment,
  AdminProgressAttendanceCount,
  AdminProgressGrade,
  AdminSchoolProgressData,
  AdminStudentProgressData,
} from "../../shared/admin-strategic-goals";
import { qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { progressListSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

type StudentRow = { id: string };
type NumericValue = number | string | null;

interface DbCoursePerformance extends Omit<AdminCoursePerformance, "avg_grade" | "student_count"> {
  avg_grade: NumericValue;
  student_count: number | string;
}

interface DbAttendanceRate {
  attendance_rate: NumericValue;
}

interface DbObjectiveProgress
  extends Omit<AdminSchoolProgressData["objectives"][number], "progress"> {
  progress: number | string;
}

interface DbProgressAttendanceCount extends Omit<AdminProgressAttendanceCount, "count"> {
  count: number | string;
}

interface DbProgressAssignment extends Omit<AdminProgressAssignment, "max_score"> {
  max_score: NumericValue;
}

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function toOptionalNumber(value: NumericValue): number | null {
  if (value === null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function toNumber(value: number | string): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeCoursePerformance(row: DbCoursePerformance): AdminCoursePerformance {
  return {
    ...row,
    avg_grade: toOptionalNumber(row.avg_grade),
    student_count: toNumber(row.student_count),
  };
}

function normalizeAttendanceCount(row: DbProgressAttendanceCount): AdminProgressAttendanceCount {
  return {
    ...row,
    count: toNumber(row.count),
  };
}

function normalizeProgressAssignment(row: DbProgressAssignment): AdminProgressAssignment {
  return {
    ...row,
    max_score: toOptionalNumber(row.max_score),
  };
}

function normalizeObjectiveProgress(
  row: DbObjectiveProgress,
): AdminSchoolProgressData["objectives"][number] {
  return {
    ...row,
    progress: toNumber(row.progress),
  };
}

function normalizeAttendanceRate(row: DbAttendanceRate | undefined): AdminAttendanceRate | null {
  if (!row) return null;
  return {
    attendance_rate: toOptionalNumber(row.attendance_rate),
  };
}

function getAttendanceWindowStart(): string {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 30);
  return start.toISOString().slice(0, 10);
}

async function assertStudentInSchool(studentId: string, schoolId: string) {
  const student = await qGet<StudentRow>("SELECT id FROM students WHERE id = ? AND school_id = ?", [
    studentId,
    schoolId,
  ]);
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

// Student progress overview
router.get(
  "/",
  validate(progressListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id = typeof req.query.student_id === "string" ? req.query.student_id : undefined;
    const sid = requireSchoolId(req);

    if (student_id) {
      await assertStudentInSchool(student_id, sid);
      const grades = await qAll<AdminProgressGrade>(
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
        [student_id, sid],
      );
      const attendanceRows = await qAll<DbProgressAttendanceCount>(
        `SELECT status, COUNT(*) AS count
         FROM attendance
         WHERE student_id = ? AND school_id = ?
         GROUP BY status
         ORDER BY status ASC`,
        [student_id, sid],
      );
      const assignmentsRows = await qAll<DbProgressAssignment>(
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
        [sid, student_id, sid],
      );
      const attendance = attendanceRows.map(normalizeAttendanceCount);
      const assignments = assignmentsRows.map(normalizeProgressAssignment);
      const data: AdminStudentProgressData = { grades, attendance, assignments };
      return res.json({
        status: "success",
        data,
      });
    }

    // School-wide progress
    const coursePerformanceRows = await qAll<DbCoursePerformance>(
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
      [sid],
    );

    const attendanceRateRow = await qGet<DbAttendanceRate>(
      `
      SELECT ROUND(
               100.0 * SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END)
               / NULLIF(COUNT(*), 0),
               1
             ) AS attendance_rate
      FROM attendance
      WHERE school_id = ? AND date >= ?
      `,
      [sid, getAttendanceWindowStart()],
    );

    const objectiveProgressRows = await qAll<DbObjectiveProgress>(
      `SELECT id, title, progress, status
       FROM objectives
       WHERE school_id = ?
       ORDER BY created_at DESC`,
      [sid],
    );

    const data: AdminSchoolProgressData = {
      course_performance: coursePerformanceRows.map(normalizeCoursePerformance),
      attendance_rate: normalizeAttendanceRate(attendanceRateRow),
      objectives: objectiveProgressRows.map(normalizeObjectiveProgress),
    };
    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
