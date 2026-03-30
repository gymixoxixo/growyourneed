import type { AttendanceRecord, Grade, Student } from "../../types";
import { useTeacherAttendance } from "./useTeacherAttendance";
import { useTeacherGrades } from "./useTeacherGrades";
import { useTeacherStudents } from "./useTeacherStudents";

export interface StudentProgressReport {
  student: Student;
  avgScore: number;
  letterGrade: string;
  attendanceRate: number;
  presentCount: number;
  absentCount: number;
  trend: "improving" | "declining" | "stable";
}

export interface GradeDistribution {
  label: string;
  count: number;
}

export interface AttendanceTrendPoint {
  week: string;
  rate: number;
}

function gradeToScore(grade: string): number {
  const map: Record<string, number> = {
    "A+": 100,
    A: 95,
    "A-": 90,
    "B+": 87,
    B: 83,
    "B-": 80,
    "C+": 77,
    C: 73,
    "C-": 70,
    "D+": 67,
    D: 63,
    "D-": 60,
    F: 40,
  };
  if (grade in map) return map[grade];
  const numeric = parseFloat(grade);
  return isNaN(numeric) ? 0 : numeric;
}

function avgToLetter(avg: number): string {
  if (avg >= 90) return "A";
  if (avg >= 80) return "B";
  if (avg >= 70) return "C";
  if (avg >= 60) return "D";
  return "F";
}

export function useTeacherAtRiskStudents(options?: {
  minAbsences?: number;
  minPassingScore?: number;
}) {
  const minAbsences = options?.minAbsences ?? 3;
  const minPassingScore = options?.minPassingScore ?? 60;

  const studentsQuery = useTeacherStudents();
  const gradesQuery = useTeacherGrades();
  const attendanceQuery = useTeacherAttendance();

  const students = studentsQuery.data ?? [];
  const grades = gradesQuery.data ?? [];
  const attendance = attendanceQuery.data ?? [];

  const atRisk: Student[] = students.filter((student) => {
    const studentGrades = grades.filter((g) => g.student_id === student.id);
    const studentAttendance = attendance.filter(
      (a) => a.student_id === student.id,
    );

    const avgScore =
      studentGrades.length > 0
        ? studentGrades.reduce((sum, g) => sum + gradeToScore(g.grade), 0) /
          studentGrades.length
        : null;

    const absenceCount = studentAttendance.filter(
      (a) => a.status === "absent",
    ).length;

    const lowGrades = avgScore !== null && avgScore < minPassingScore;
    const highAbsences = absenceCount >= minAbsences;

    return lowGrades || highAbsences;
  });

  return {
    data: atRisk,
    isLoading:
      studentsQuery.isLoading ||
      gradesQuery.isLoading ||
      attendanceQuery.isLoading,
    isError:
      studentsQuery.isError || gradesQuery.isError || attendanceQuery.isError,
  };
}

/** Grade distribution across a course (or all courses if no courseId given). */
export function useClassGradeDistribution(courseId?: string) {
  const gradesQuery = useTeacherGrades(
    courseId ? { course_id: courseId } : undefined,
  );
  const grades: Grade[] = gradesQuery.data ?? [];

  const buckets: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const g of grades) {
    const score = gradeToScore(g.grade);
    if (score >= 90) buckets.A++;
    else if (score >= 80) buckets.B++;
    else if (score >= 70) buckets.C++;
    else if (score >= 60) buckets.D++;
    else buckets.F++;
  }

  const distribution: GradeDistribution[] = Object.entries(buckets).map(
    ([label, count]) => ({ label, count }),
  );

  return {
    data: distribution,
    isLoading: gradesQuery.isLoading,
    isError: gradesQuery.isError,
  };
}

/** Week-by-week attendance rate for the last N days (default 28 = 4 weeks). */
export function useAttendanceTrend(days = 28) {
  const attendanceQuery = useTeacherAttendance();
  const records: AttendanceRecord[] = attendanceQuery.data ?? [];

  const now = new Date();
  const weeks: AttendanceTrendPoint[] = [];

  for (let week = 0; week < days / 7; week++) {
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() - week * 7);
    const weekStart = new Date(weekEnd);
    weekStart.setDate(weekStart.getDate() - 6);

    const weekRecords = records.filter((r) => {
      const d = new Date(r.date);
      return d >= weekStart && d <= weekEnd;
    });

    const present = weekRecords.filter((r) => r.status === "present").length;
    const rate =
      weekRecords.length > 0
        ? Math.round((present / weekRecords.length) * 100)
        : 0;

    weeks.unshift({
      week: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`,
      rate,
    });
  }

  return {
    data: weeks,
    isLoading: attendanceQuery.isLoading,
    isError: attendanceQuery.isError,
  };
}

/** Per-student progress report combining grades and attendance. */
export function useStudentProgressReport() {
  const studentsQuery = useTeacherStudents();
  const gradesQuery = useTeacherGrades();
  const attendanceQuery = useTeacherAttendance();

  const students = studentsQuery.data ?? [];
  const grades = gradesQuery.data ?? [];
  const attendance = attendanceQuery.data ?? [];

  const reports: StudentProgressReport[] = students.map((student) => {
    const studentGrades = grades.filter((g) => g.student_id === student.id);
    const studentAttendance = attendance.filter(
      (a) => a.student_id === student.id,
    );

    const scores = studentGrades.map((g) => gradeToScore(g.grade));
    const avgScore =
      scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0;

    const presentCount = studentAttendance.filter(
      (a) => a.status === "present",
    ).length;
    const absentCount = studentAttendance.filter(
      (a) => a.status === "absent",
    ).length;
    const attendanceRate =
      studentAttendance.length > 0
        ? Math.round((presentCount / studentAttendance.length) * 100)
        : 0;

    // Simple trend: compare first half vs second half of grades by date
    let trend: "improving" | "declining" | "stable" = "stable";
    if (scores.length >= 4) {
      const mid = Math.floor(scores.length / 2);
      const firstHalfAvg =
        scores.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
      const secondHalfAvg =
        scores.slice(mid).reduce((a, b) => a + b, 0) / (scores.length - mid);
      if (secondHalfAvg - firstHalfAvg > 5) trend = "improving";
      else if (firstHalfAvg - secondHalfAvg > 5) trend = "declining";
    }

    return {
      student,
      avgScore,
      letterGrade: avgToLetter(avgScore),
      attendanceRate,
      presentCount,
      absentCount,
      trend,
    };
  });

  return {
    data: reports,
    isLoading:
      studentsQuery.isLoading ||
      gradesQuery.isLoading ||
      attendanceQuery.isLoading,
    isError:
      studentsQuery.isError || gradesQuery.isError || attendanceQuery.isError,
  };
}
