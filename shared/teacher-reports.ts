export type TeacherReportRiskLevel = "on_track" | "low" | "medium" | "high";

export type TeacherReportRiskReason =
  | "low_average_score"
  | "falling_score_trend"
  | "high_absences"
  | "low_attendance_rate";

export type TeacherAttendanceReportStatus =
  | "present"
  | "absent"
  | "late"
  | "excused";

export interface TeacherReportSummary {
  student_count: number;
  class_count: number;
  course_count: number;
  grade_record_count: number;
  average_score: number | null;
  pass_rate: number | null;
  attendance_record_count: number;
  attendance_rate: number | null;
  at_risk_count: number;
}

export interface TeacherGradeDistributionBucket {
  grade: string;
  count: number;
  average_score: number | null;
}

export interface TeacherAttendanceStatusBreakdown {
  status: TeacherAttendanceReportStatus;
  count: number;
}

export interface TeacherAttendanceTrendPoint {
  week_start: string;
  total: number;
  present: number;
  rate: number;
}

export interface TeacherStudentProgressReport {
  student_id: string;
  student_name: string;
  student_email: string | null;
  grade_level: string | null;
  grade_count: number;
  average_score: number | null;
  first_score: number | null;
  latest_score: number | null;
  trend_delta: number | null;
  attendance_total: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  excused_count: number;
  attendance_rate: number | null;
  risk_level: TeacherReportRiskLevel;
  risk_reasons: TeacherReportRiskReason[];
}

export interface TeacherClassAnalyticsReport {
  summary: TeacherReportSummary;
  grade_distribution: TeacherGradeDistributionBucket[];
  attendance_breakdown: TeacherAttendanceStatusBreakdown[];
  attendance_trend: TeacherAttendanceTrendPoint[];
}

export interface TeacherAtRiskReport {
  summary: TeacherReportSummary;
  students: TeacherStudentProgressReport[];
}
