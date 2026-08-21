import { type Response, Router } from "express";
import { qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

interface PortfolioStudentRow {
  id: string;
  name: string;
  student_number: string;
  email: string;
  grade: string | null;
  grade_level: string | null;
  avatar_url: string | null;
  status: string;
}

interface PortfolioGradeRow {
  id: string;
  course_name: string;
  grade_value: number | string;
  grade_letter: string;
  semester: string | null;
  created_at: string | null;
}

interface PortfolioGrade {
  id: string;
  course_name: string;
  grade_value: number;
  grade_letter: string;
  semester: string | null;
  academic_year: string;
}

interface PortfolioSubmission {
  id: string;
  assignment_title: string;
  score: number | null;
  max_points: number;
  status: string;
  submitted_at: string;
}

interface PortfolioSkill {
  id: string;
  skill_name: string;
  proficiency_level: string;
  assessed_date: string;
}

interface PortfolioWellness {
  id: string;
  entry_date: string;
  mood_score: number | null;
  notes: string | null;
}

interface AttendanceSummaryRow {
  total_days: number | string | null;
  present_days: number | string | null;
  absent_days: number | string | null;
  late_days: number | string | null;
}

interface AttendanceSummary {
  total_days: number;
  present_days: number;
  absent_days: number;
  late_days: number;
}

const portfolioStudentSelect = `
  s.id,
  s.name,
  s.id AS student_number,
  COALESCE(s.email, '') AS email,
  s.grade,
  s.grade AS grade_level,
  u.avatar_url,
  s.status
`;

function requireTeacherPortfolioSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped portfolio access required", 403);
  }

  return req.user.school_id;
}

function toNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function toAcademicYear(createdAt: string | null): string {
  if (!createdAt) return "";
  const year = createdAt.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "";
}

function toPortfolioGrade(row: PortfolioGradeRow): PortfolioGrade {
  return {
    id: row.id,
    course_name: row.course_name,
    grade_value: toNumber(row.grade_value),
    grade_letter: row.grade_letter,
    semester: row.semester,
    academic_year: toAcademicYear(row.created_at),
  };
}

function toAttendanceSummary(row: AttendanceSummaryRow | undefined): AttendanceSummary {
  return {
    total_days: toNumber(row?.total_days),
    present_days: toNumber(row?.present_days),
    absent_days: toNumber(row?.absent_days),
    late_days: toNumber(row?.late_days),
  };
}

async function getAccessiblePortfolioStudent(
  studentId: string,
  schoolId: string,
  teacherId: string,
): Promise<PortfolioStudentRow> {
  const student = await qGet<PortfolioStudentRow>(
    `SELECT DISTINCT ${portfolioStudentSelect}
       FROM students s
       JOIN enrollments e
         ON e.student_id = s.id
        AND e.school_id = s.school_id
       JOIN courses co
         ON co.id = e.course_id
        AND co.school_id = e.school_id
        AND co.teacher_id = ?
       LEFT JOIN users u
         ON u.email = s.email
        AND u.school_id = s.school_id
        AND u.role = 'student'
      WHERE s.id = ?
        AND s.school_id = ?
      LIMIT 1`,
    [teacherId, studentId, schoolId],
  );

  if (!student) {
    throw new AppError("Student not found", 404);
  }

  return student;
}

const getPortfolioStudents = catchAsync(async (req: AuthRequest, res: Response) => {
  const schoolId = requireTeacherPortfolioSchoolId(req);
  const students = await qAll<PortfolioStudentRow>(
    `SELECT DISTINCT ${portfolioStudentSelect}
       FROM students s
       JOIN enrollments e
         ON e.student_id = s.id
        AND e.school_id = s.school_id
       JOIN courses co
         ON co.id = e.course_id
        AND co.school_id = e.school_id
      LEFT JOIN users u
         ON u.email = s.email
        AND u.school_id = s.school_id
        AND u.role = 'student'
      WHERE co.teacher_id = ?
        AND s.school_id = ?
      ORDER BY s.name`,
    [req.user.id, schoolId],
  );
  res.json({ status: "success", data: students });
});

// GET /api/teacher/portfolios — students in teacher's classes with portfolio data
router.get("/", getPortfolioStudents);

// GET /api/teacher/portfolios/students — alias for frontend compatibility
router.get("/students", getPortfolioStudents);

// GET /api/teacher/portfolios/:studentId — full portfolio for a student
router.get(
  "/:studentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.params.studentId;
    const schoolId = requireTeacherPortfolioSchoolId(req);
    const student = await getAccessiblePortfolioStudent(sid, schoolId, req.user.id);

    const [gradeRows, submissions, skills, wellness, attendanceRow] = await Promise.all([
      qAll<PortfolioGradeRow>(
        `SELECT g.id,
                c.name AS course_name,
                COALESCE(g.score, 0) AS grade_value,
                g.grade AS grade_letter,
                g.semester,
                g.created_at
           FROM grades g
           JOIN courses c
             ON c.id = g.course_id
            AND c.school_id = g.school_id
            AND c.teacher_id = ?
          WHERE g.student_id = ?
            AND g.school_id = ?
          ORDER BY g.created_at DESC
          LIMIT 20`,
        [req.user.id, sid, schoolId],
      ),
      qAll<PortfolioSubmission>(
        `SELECT sub.id,
                a.title AS assignment_title,
                sub.score,
                COALESCE(a.max_score, 0) AS max_points,
                sub.status,
                sub.submitted_at
           FROM submissions sub
           JOIN assignments a
             ON a.id = sub.assignment_id
            AND a.school_id = sub.school_id
           JOIN courses c
             ON c.id = a.course_id
            AND c.school_id = a.school_id
            AND c.teacher_id = ?
          WHERE sub.student_id = ?
            AND sub.school_id = ?
            AND sub.score IS NOT NULL
          ORDER BY sub.submitted_at DESC
          LIMIT 10`,
        [req.user.id, sid, schoolId],
      ),
      qAll<PortfolioSkill>(
        `SELECT id,
                name AS skill_name,
                level AS proficiency_level,
                updated_at AS assessed_date
           FROM skills
          WHERE student_id = ?
            AND school_id = ?
          ORDER BY updated_at DESC
          LIMIT 10`,
        [sid, schoolId],
      ),
      qAll<PortfolioWellness>(
        `SELECT id,
                created_at AS entry_date,
                NULL AS mood_score,
                COALESCE(description, recommendations, title) AS notes
           FROM wellness_records
          WHERE student_id = ?
            AND school_id = ?
          ORDER BY created_at DESC
          LIMIT 5`,
        [sid, schoolId],
      ),
      qGet<AttendanceSummaryRow>(
        `SELECT COUNT(*) AS total_days,
                SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_days,
                SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
                SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_days
           FROM attendance
          WHERE student_id = ?
            AND school_id = ?`,
        [sid, schoolId],
      ),
    ]);
    const grades = gradeRows.map(toPortfolioGrade);
    const attendance = toAttendanceSummary(attendanceRow);

    res.json({
      status: "success",
      data: { student, grades, submissions, skills, wellness, attendance },
    });
  }),
);

export default router;
