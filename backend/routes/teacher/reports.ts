import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";
import type {
  TeacherAttendanceReportStatus,
  TeacherAttendanceStatusBreakdown,
  TeacherAttendanceTrendPoint,
  TeacherClassAnalyticsReport,
  TeacherGradeDistributionBucket,
  TeacherReportRiskLevel,
  TeacherReportRiskReason,
  TeacherReportSummary,
  TeacherStudentProgressReport,
} from "../../../shared/teacher-reports";

interface TeacherStats {
  studentCount: number;
  classCount: number;
  courseCount: number;
  avgGrade: number | null;
  attendanceRate: number | null;
}

interface CountRow {
  count: number;
}

interface TeacherStudentRow {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
}

interface TeacherGradeRow {
  id: string;
  student_id: string;
  grade: string;
  score: number | null;
  created_at: string;
}

interface TeacherAttendanceRow {
  id: string;
  student_id: string;
  status: TeacherAttendanceReportStatus;
  date: string;
}

interface TeacherReportDataset {
  students: TeacherStudentRow[];
  grades: TeacherGradeRow[];
  attendance: TeacherAttendanceRow[];
  classCount: number;
  courseCount: number;
}

const PASSING_SCORE = 60;
const LOW_SCORE_THRESHOLD = 70;
const HIGH_ABSENCE_THRESHOLD = 6;
const MEDIUM_ABSENCE_THRESHOLD = 3;
const LOW_ATTENDANCE_RATE = 75;
const FALLING_TREND_THRESHOLD = -10;

const ATTENDANCE_STATUSES: TeacherAttendanceReportStatus[] = [
  "present",
  "absent",
  "late",
  "excused",
];

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("Teacher reports require a school workspace", 400);
  }
  return req.user.school_id;
}

function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

function averageOrNull(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return roundPercent(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function getTeacherReportDataset(schoolId: string, teacherId: string): TeacherReportDataset {
  const students = db
    .prepare(
      `SELECT DISTINCT s.id, s.name, s.email, s.grade
       FROM students s
       JOIN enrollments e
         ON e.student_id = s.id
        AND e.school_id = s.school_id
        AND e.status = 'active'
       JOIN courses c
         ON c.id = e.course_id
        AND c.school_id = e.school_id
       WHERE s.school_id = ?
         AND c.teacher_id = ?
       ORDER BY s.name ASC`,
    )
    .all(schoolId, teacherId) as TeacherStudentRow[];

  const grades = db
    .prepare(
      `SELECT g.id, g.student_id, g.grade, g.score, g.created_at
       FROM grades g
       JOIN courses c
         ON c.id = g.course_id
        AND c.school_id = g.school_id
       WHERE g.school_id = ?
         AND c.teacher_id = ?
       ORDER BY g.created_at ASC, g.id ASC`,
    )
    .all(schoolId, teacherId) as TeacherGradeRow[];

  const attendance = db
    .prepare(
      `SELECT DISTINCT a.id, a.student_id, a.status, a.date
       FROM attendance a
       JOIN enrollments e
         ON e.student_id = a.student_id
        AND e.school_id = a.school_id
        AND e.status = 'active'
       JOIN courses c
         ON c.id = e.course_id
        AND c.school_id = e.school_id
       WHERE a.school_id = ?
         AND c.teacher_id = ?
       ORDER BY a.date ASC, a.id ASC`,
    )
    .all(schoolId, teacherId) as TeacherAttendanceRow[];

  const classCount = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT cl.id) AS count
         FROM classes cl
         JOIN courses c
           ON c.id = cl.course_id
          AND c.school_id = cl.school_id
         WHERE cl.school_id = ?
           AND c.teacher_id = ?`,
      )
      .get(schoolId, teacherId) as CountRow
  ).count;

  const courseCount = (
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM courses
         WHERE school_id = ?
           AND teacher_id = ?`,
      )
      .get(schoolId, teacherId) as CountRow
  ).count;

  return {
    students,
    grades,
    attendance,
    classCount,
    courseCount,
  };
}

function getStudentProgress(
  dataset: TeacherReportDataset,
): TeacherStudentProgressReport[] {
  const gradesByStudent = new Map<string, TeacherGradeRow[]>();
  const attendanceByStudent = new Map<string, TeacherAttendanceRow[]>();

  for (const grade of dataset.grades) {
    const existing = gradesByStudent.get(grade.student_id) ?? [];
    existing.push(grade);
    gradesByStudent.set(grade.student_id, existing);
  }

  for (const attendance of dataset.attendance) {
    const existing = attendanceByStudent.get(attendance.student_id) ?? [];
    existing.push(attendance);
    attendanceByStudent.set(attendance.student_id, existing);
  }

  return dataset.students.map((student) => {
    const studentGrades = gradesByStudent.get(student.id) ?? [];
    const scoredGrades = studentGrades.filter(
      (grade): grade is TeacherGradeRow & { score: number } => grade.score !== null,
    );
    const studentAttendance = attendanceByStudent.get(student.id) ?? [];
    const presentCount = studentAttendance.filter(
      (record) => record.status === "present",
    ).length;
    const absentCount = studentAttendance.filter(
      (record) => record.status === "absent",
    ).length;
    const lateCount = studentAttendance.filter(
      (record) => record.status === "late",
    ).length;
    const excusedCount = studentAttendance.filter(
      (record) => record.status === "excused",
    ).length;
    const attendanceRate =
      studentAttendance.length > 0
        ? Math.round((presentCount / studentAttendance.length) * 100)
        : null;
    const averageScore = averageOrNull(scoredGrades.map((grade) => grade.score));
    const firstScore = scoredGrades[0]?.score ?? null;
    const latestScore = scoredGrades[scoredGrades.length - 1]?.score ?? null;
    const trendDelta =
      firstScore !== null && latestScore !== null && scoredGrades.length >= 2
        ? roundPercent(latestScore - firstScore)
        : null;
    const riskReasons: TeacherReportRiskReason[] = [];
    let riskScore = 0;

    if (averageScore !== null && averageScore < LOW_SCORE_THRESHOLD) {
      riskReasons.push("low_average_score");
      riskScore += averageScore < PASSING_SCORE ? 2 : 1;
    }

    if (trendDelta !== null && trendDelta <= FALLING_TREND_THRESHOLD) {
      riskReasons.push("falling_score_trend");
      riskScore += 1;
    }

    if (absentCount >= MEDIUM_ABSENCE_THRESHOLD) {
      riskReasons.push("high_absences");
      riskScore += absentCount >= HIGH_ABSENCE_THRESHOLD ? 2 : 1;
    }

    if (attendanceRate !== null && attendanceRate < LOW_ATTENDANCE_RATE) {
      riskReasons.push("low_attendance_rate");
      riskScore += 1;
    }

    let riskLevel: TeacherReportRiskLevel = "on_track";
    if (riskScore >= 3) {
      riskLevel = "high";
    } else if (riskScore === 2) {
      riskLevel = "medium";
    } else if (riskScore === 1) {
      riskLevel = "low";
    }

    return {
      student_id: student.id,
      student_name: student.name,
      student_email: student.email,
      grade_level: student.grade,
      grade_count: studentGrades.length,
      average_score: averageScore,
      first_score: firstScore,
      latest_score: latestScore,
      trend_delta: trendDelta,
      attendance_total: studentAttendance.length,
      present_count: presentCount,
      absent_count: absentCount,
      late_count: lateCount,
      excused_count: excusedCount,
      attendance_rate: attendanceRate,
      risk_level: riskLevel,
      risk_reasons: riskReasons,
    };
  });
}

function getReportSummary(
  dataset: TeacherReportDataset,
  progress: TeacherStudentProgressReport[],
): TeacherReportSummary {
  const scores = dataset.grades
    .map((grade) => grade.score)
    .filter((score): score is number => score !== null);
  const passingScores = scores.filter((score) => score >= PASSING_SCORE);
  const presentCount = dataset.attendance.filter(
    (record) => record.status === "present",
  ).length;
  const atRiskCount = progress.filter(
    (student) => student.risk_level !== "on_track",
  ).length;

  return {
    student_count: dataset.students.length,
    class_count: dataset.classCount,
    course_count: dataset.courseCount,
    grade_record_count: dataset.grades.length,
    average_score: averageOrNull(scores),
    pass_rate:
      scores.length > 0
        ? Math.round((passingScores.length / scores.length) * 100)
        : null,
    attendance_record_count: dataset.attendance.length,
    attendance_rate:
      dataset.attendance.length > 0
        ? Math.round((presentCount / dataset.attendance.length) * 100)
        : null,
    at_risk_count: atRiskCount,
  };
}

function getGradeDistribution(
  grades: TeacherGradeRow[],
): TeacherGradeDistributionBucket[] {
  const buckets = new Map<string, { count: number; scores: number[] }>();

  for (const grade of grades) {
    const bucket = buckets.get(grade.grade) ?? { count: 0, scores: [] };
    bucket.count += 1;
    if (grade.score !== null) {
      bucket.scores.push(grade.score);
    }
    buckets.set(grade.grade, bucket);
  }

  return Array.from(buckets.entries())
    .map(([grade, bucket]) => ({
      grade,
      count: bucket.count,
      average_score: averageOrNull(bucket.scores),
    }))
    .sort((left, right) => left.grade.localeCompare(right.grade));
}

function getAttendanceBreakdown(
  attendance: TeacherAttendanceRow[],
): TeacherAttendanceStatusBreakdown[] {
  return ATTENDANCE_STATUSES.map((status) => ({
    status,
    count: attendance.filter((record) => record.status === status).length,
  })).filter((bucket) => bucket.count > 0);
}

function weekStartFor(dateValue: string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return dateValue.slice(0, 10);
  }

  const day = date.getDay();
  const daysSinceMonday = (day + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

function getAttendanceTrend(
  attendance: TeacherAttendanceRow[],
): TeacherAttendanceTrendPoint[] {
  const since = new Date();
  since.setDate(since.getDate() - 27);
  since.setHours(0, 0, 0, 0);
  const buckets = new Map<string, { total: number; present: number }>();

  for (const record of attendance) {
    const recordDate = new Date(record.date);
    if (!Number.isNaN(recordDate.getTime()) && recordDate < since) {
      continue;
    }

    const weekStart = weekStartFor(record.date);
    const bucket = buckets.get(weekStart) ?? { total: 0, present: 0 };
    bucket.total += 1;
    if (record.status === "present") {
      bucket.present += 1;
    }
    buckets.set(weekStart, bucket);
  }

  return Array.from(buckets.entries())
    .map(([week_start, bucket]) => ({
      week_start,
      total: bucket.total,
      present: bucket.present,
      rate: bucket.total > 0 ? Math.round((bucket.present / bucket.total) * 100) : 0,
    }))
    .sort((left, right) => left.week_start.localeCompare(right.week_start));
}

function getClassAnalyticsReport(
  dataset: TeacherReportDataset,
): TeacherClassAnalyticsReport {
  const progress = getStudentProgress(dataset);

  return {
    summary: getReportSummary(dataset, progress),
    grade_distribution: getGradeDistribution(dataset.grades),
    attendance_breakdown: getAttendanceBreakdown(dataset.attendance),
    attendance_trend: getAttendanceTrend(dataset.attendance),
  };
}

// GET /api/teacher/reports/class-analytics
router.get(
  "/class-analytics",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const dataset = getTeacherReportDataset(requireSchoolId(req), req.user.id);
    res.json({ status: "success", data: getClassAnalyticsReport(dataset) });
  }),
);

// GET /api/teacher/reports/student-progress
router.get(
  "/student-progress",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const dataset = getTeacherReportDataset(requireSchoolId(req), req.user.id);
    const data = getStudentProgress(dataset);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/reports/stats
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const dataset = getTeacherReportDataset(requireSchoolId(req), req.user.id);
    const summary = getReportSummary(dataset, getStudentProgress(dataset));
    const stats: TeacherStats = {
      studentCount: summary.student_count,
      classCount: summary.class_count,
      courseCount: summary.course_count,
      avgGrade: summary.average_score,
      attendanceRate: summary.attendance_rate,
    };
    res.json({ status: "success", data: stats });
  }),
);

// GET /api/teacher/reports/at-risk
router.get(
  "/at-risk",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const dataset = getTeacherReportDataset(requireSchoolId(req), req.user.id);
    const data = getStudentProgress(dataset).filter(
      (student) => student.risk_level !== "on_track",
    );
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/reports/grade-distribution
router.get(
  "/grade-distribution",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const dataset = getTeacherReportDataset(requireSchoolId(req), req.user.id);
    const data = getGradeDistribution(dataset.grades);
    res.json({ status: "success", data });
  }),
);

// GET /api/teacher/reports/attendance-trend
router.get(
  "/attendance-trend",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const dataset = getTeacherReportDataset(requireSchoolId(req), req.user.id);
    const data = getAttendanceTrend(dataset.attendance);
    res.json({ status: "success", data });
  }),
);

export default router;
