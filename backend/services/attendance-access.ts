import type { AuthUser } from "../middleware/auth";
import {
  studentAttendanceStatuses,
  type StudentAttendanceStatus,
} from "../../shared/student-attendance";
import { AppError } from "../utils/error-handler";

export type AttendanceStatus = StudentAttendanceStatus;

export interface SqlFilter {
  sql: string;
  params: string[];
}

export interface AttendanceQueryFilters {
  student_id?: string;
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: AttendanceStatus;
}

export interface AttendanceStatusRow {
  status: AttendanceStatus;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  rate: number;
}

export interface AttendanceStatusCount {
  status: AttendanceStatus;
  count: number;
}

export interface AttendanceReportRecord extends AttendanceStatusRow {
  student_id: string;
  student_name: string | null;
}

export interface StudentAttendanceSummary extends AttendanceSummary {
  student_id: string;
  student_name: string | null;
}

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  ...studentAttendanceStatuses,
];

export function requireAttendanceSchoolId(user: AuthUser): string {
  if (!user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return user.school_id;
}

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return ATTENDANCE_STATUSES.some((status) => status === value);
}

export function parseAttendanceStatusFilter(
  value: string | undefined,
): AttendanceStatus | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!isAttendanceStatus(value)) {
    throw new AppError("Invalid attendance status", 400);
  }

  return value;
}

function assertDateLike(value: string, label: string) {
  if (Number.isNaN(Date.parse(value))) {
    throw new AppError(`Invalid ${label}`, 400);
  }
}

export function buildAttendanceRecordAccessFilter(
  user: AuthUser,
  attendanceAlias = "a",
): SqlFilter {
  const schoolId = requireAttendanceSchoolId(user);

  if (user.role === "admin") {
    return {
      sql: `${attendanceAlias}.school_id = ?`,
      params: [schoolId],
    };
  }

  if (user.role === "teacher") {
    return {
      sql: `${attendanceAlias}.school_id = ?
        AND EXISTS (
          SELECT 1
          FROM enrollments e
          INNER JOIN courses c
            ON c.id = e.course_id
           AND c.school_id = e.school_id
          WHERE e.student_id = ${attendanceAlias}.student_id
            AND e.school_id = ${attendanceAlias}.school_id
            AND e.status = 'active'
            AND c.teacher_id = ?
        )`,
      params: [schoolId, user.id],
    };
  }

  throw new AppError("Attendance access denied", 403);
}

export function buildManageableStudentAccessFilter(
  user: AuthUser,
  studentAlias = "s",
): SqlFilter {
  const schoolId = requireAttendanceSchoolId(user);

  if (user.role === "admin") {
    return {
      sql: `${studentAlias}.school_id = ?`,
      params: [schoolId],
    };
  }

  if (user.role === "teacher") {
    return {
      sql: `${studentAlias}.school_id = ?
        AND EXISTS (
          SELECT 1
          FROM enrollments e
          INNER JOIN courses c
            ON c.id = e.course_id
           AND c.school_id = e.school_id
          WHERE e.student_id = ${studentAlias}.id
            AND e.school_id = ${studentAlias}.school_id
            AND e.status = 'active'
            AND c.teacher_id = ?
        )`,
      params: [schoolId, user.id],
    };
  }

  throw new AppError("Attendance write access denied", 403);
}

export function buildStudentSelfAttendanceFilter(
  user: AuthUser,
  attendanceAlias = "a",
): SqlFilter {
  const schoolId = requireAttendanceSchoolId(user);

  if (user.role !== "student") {
    throw new AppError("Attendance access denied", 403);
  }

  return {
    sql: `${attendanceAlias}.school_id = ?
      AND EXISTS (
        SELECT 1
        FROM students s
        WHERE s.id = ${attendanceAlias}.student_id
          AND s.school_id = ${attendanceAlias}.school_id
          AND lower(COALESCE(s.email, '')) = lower(?)
      )`,
    params: [schoolId, user.email],
  };
}

export function buildAttendanceQueryFilter(
  filters: AttendanceQueryFilters,
  attendanceAlias = "a",
): SqlFilter {
  const clauses: string[] = [];
  const params: string[] = [];

  if (filters.student_id) {
    clauses.push(`${attendanceAlias}.student_id = ?`);
    params.push(filters.student_id);
  }

  if (filters.date) {
    assertDateLike(filters.date, "date");
    clauses.push(`${attendanceAlias}.date = ?`);
    params.push(filters.date);
  }

  if (filters.date_from) {
    assertDateLike(filters.date_from, "date_from");
    clauses.push(`${attendanceAlias}.date >= ?`);
    params.push(filters.date_from);
  }

  if (filters.date_to) {
    assertDateLike(filters.date_to, "date_to");
    clauses.push(`${attendanceAlias}.date <= ?`);
    params.push(filters.date_to);
  }

  if (filters.status) {
    if (!isAttendanceStatus(filters.status)) {
      throw new AppError("Invalid attendance status", 400);
    }
    clauses.push(`${attendanceAlias}.status = ?`);
    params.push(filters.status);
  }

  return {
    sql: clauses.length > 0 ? ` AND ${clauses.join(" AND ")}` : "",
    params,
  };
}

export function calculateAttendanceSummary(
  records: AttendanceStatusRow[],
): AttendanceSummary {
  const present = records.filter((record) => record.status === "present").length;
  const absent = records.filter((record) => record.status === "absent").length;
  const late = records.filter((record) => record.status === "late").length;
  const excused = records.filter((record) => record.status === "excused").length;
  const total = records.length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 100;

  return { total, present, absent, late, excused, rate };
}

export function toLegacyAttendanceSummary(summary: AttendanceSummary) {
  return {
    total: summary.total,
    present: summary.present,
    absent: summary.absent,
    late: summary.late,
    rate: summary.rate,
  };
}

export function buildAttendanceStatusCounts(
  summary: AttendanceSummary,
): AttendanceStatusCount[] {
  return ATTENDANCE_STATUSES.map((status) => ({
    status,
    count: summary[status],
  }));
}

export function buildStudentAttendanceSummaries(
  records: AttendanceReportRecord[],
): StudentAttendanceSummary[] {
  const grouped = new Map<string, AttendanceReportRecord[]>();

  for (const record of records) {
    grouped.set(record.student_id, [
      ...(grouped.get(record.student_id) ?? []),
      record,
    ]);
  }

  return Array.from(grouped.entries())
    .map(([studentId, studentRecords]) => {
      const summary = calculateAttendanceSummary(studentRecords);
      return {
        student_id: studentId,
        student_name: studentRecords[0]?.student_name ?? null,
        ...summary,
      };
    })
    .sort((left, right) =>
      (left.student_name ?? "").localeCompare(right.student_name ?? ""),
    );
}
