import type { StudentAttendanceStatus } from "./student-attendance";

export interface ParentChildAttendance {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: StudentAttendanceStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
}

export interface ParentAttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  rate: number;
}

export interface ParentAttendanceFilters {
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: StudentAttendanceStatus;
}

export interface ParentAttendanceListResponse {
  status: "success";
  data: ParentChildAttendance[];
  summary: ParentAttendanceSummary;
}
