export const studentAttendanceStatuses = [
  "present",
  "absent",
  "late",
  "excused",
] as const;

export type StudentAttendanceStatus = (typeof studentAttendanceStatuses)[number];

export interface StudentAttendanceRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: StudentAttendanceStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentAttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  rate: number;
}

export interface StudentAttendanceFilters {
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: StudentAttendanceStatus;
}

export interface StudentAttendanceListResponse {
  status: "success";
  data: StudentAttendanceRecord[];
  summary: StudentAttendanceSummary;
}
