export const adminAnalyticsPeriods = ["month", "quarter", "year"] as const;

export type AdminAnalyticsPeriod = (typeof adminAnalyticsPeriods)[number];

export interface AdminAnalyticsPeriodFilters {
  period?: AdminAnalyticsPeriod;
}

export interface AdminAnalyticsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminAnalyticsAttendanceRow {
  status: "present" | "absent" | "late" | "excused";
  count: number;
}

export interface AdminAnalyticsGradeDistributionRow {
  grade: string;
  count: number;
}

export interface AdminAnalyticsRevenueRow {
  status: "paid" | "pending" | "overdue" | "cancelled";
  total: number;
  count: number;
}

export interface AdminAnalyticsEnrollmentTrendRow {
  date: string;
  count: number;
}

export interface AdminAnalyticsCoursePopularityRow {
  name: string;
  enrollment_count: number;
}

export interface AdminAnalyticsOverview {
  attendance: AdminAnalyticsAttendanceRow[];
  grade_distribution: AdminAnalyticsGradeDistributionRow[];
  revenue: AdminAnalyticsRevenueRow[];
  enrollment_trend: AdminAnalyticsEnrollmentTrendRow[];
  course_popularity: AdminAnalyticsCoursePopularityRow[];
  period: AdminAnalyticsPeriod;
}

export interface AdminAnalyticsRevenueTrendRow {
  month: string;
  paid: number;
  pending: number;
  overdue: number;
  invoice_count: number;
}

export interface AdminAnalyticsInvoiceAgingRow {
  bucket: "current" | "1-30 days" | "31-60 days" | "61-90 days" | "90+ days";
  count: number;
  total: number;
}

export interface AdminAnalyticsCollectionSummary {
  collected: number;
  outstanding: number;
  total: number;
  paid_count: number;
  total_count: number;
}

export interface AdminAnalyticsOutstandingStudentRow {
  student_id: string | null;
  student_name: string | null;
  invoice_count: number;
  total_outstanding: number;
}

export interface AdminAnalyticsFinance {
  revenue_trend: AdminAnalyticsRevenueTrendRow[];
  invoice_aging: AdminAnalyticsInvoiceAgingRow[];
  collection_summary: AdminAnalyticsCollectionSummary;
  outstanding_by_student: AdminAnalyticsOutstandingStudentRow[];
  period: AdminAnalyticsPeriod;
}

export interface AdminAnalyticsSubjectAverageRow {
  subject: string;
  avg_score: number;
  count: number;
}

export interface AdminAnalyticsStudentStatusRow {
  status: "active" | "inactive" | "graduated" | "transferred";
  count: number;
}

export interface AdminAnalyticsAtRiskStudent {
  student_id: string;
  name: string | null;
  grade: string | null;
  total_days: number;
  absent_days: number;
  absent_pct: number;
}

export interface AdminAnalyticsStudents {
  enrollment_curve: AdminAnalyticsEnrollmentTrendRow[];
  grade_distribution: AdminAnalyticsGradeDistributionRow[];
  subject_averages: AdminAnalyticsSubjectAverageRow[];
  attendance_summary: AdminAnalyticsAttendanceRow[];
  status_breakdown: AdminAnalyticsStudentStatusRow[];
  at_risk_students: AdminAnalyticsAtRiskStudent[];
  period: AdminAnalyticsPeriod;
}

export interface AdminAnalyticsHeadcountByRoleRow {
  role: string;
  count: number;
}

export interface AdminAnalyticsLeaveByTypeRow {
  leave_type: "sick" | "vacation" | "personal" | "maternity" | "other";
  status: "pending" | "approved" | "rejected";
  count: number;
}

export interface AdminAnalyticsLeaveApprovalRate {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
}

export interface AdminAnalyticsPayrollTrendRow {
  month: string;
  total: number;
  count: number;
}

export interface AdminAnalyticsRecruitmentPipelineRow {
  status: "open" | "closed" | "on-hold" | "filled";
  count: number;
}

export interface AdminAnalyticsStaff {
  headcount_by_role: AdminAnalyticsHeadcountByRoleRow[];
  leave_by_type: AdminAnalyticsLeaveByTypeRow[];
  leave_approval_rate: AdminAnalyticsLeaveApprovalRate;
  payroll_trend: AdminAnalyticsPayrollTrendRow[];
  recruitment_pipeline: AdminAnalyticsRecruitmentPipelineRow[];
  period: AdminAnalyticsPeriod;
}

export interface AdminAnalyticsAcademicCoursePopularityRow {
  id: string;
  name: string;
  active_enrollments: number;
  total_enrollments: number;
}

export interface AdminAnalyticsPassRateRow {
  subject: string;
  total: number;
  passed: number;
  pass_rate: number;
  avg_score: number;
}

export interface AdminAnalyticsAssignmentStats {
  total_assignments: number;
  submitted: number;
  overdue: number;
  pending: number;
}

export interface AdminAnalyticsClassesByLevelRow {
  level: string;
  count: number;
}

export interface AdminAnalyticsAcademic {
  course_popularity: AdminAnalyticsAcademicCoursePopularityRow[];
  pass_rates: AdminAnalyticsPassRateRow[];
  assignment_stats: AdminAnalyticsAssignmentStats;
  grade_distribution: AdminAnalyticsGradeDistributionRow[];
  classes_by_level: AdminAnalyticsClassesByLevelRow[];
}

export type AdminAnalyticsOverviewResponse =
  AdminAnalyticsSuccessResponse<AdminAnalyticsOverview>;

export type AdminAnalyticsFinanceResponse =
  AdminAnalyticsSuccessResponse<AdminAnalyticsFinance>;

export type AdminAnalyticsStudentsResponse =
  AdminAnalyticsSuccessResponse<AdminAnalyticsStudents>;

export type AdminAnalyticsStaffResponse =
  AdminAnalyticsSuccessResponse<AdminAnalyticsStaff>;

export type AdminAnalyticsAcademicResponse =
  AdminAnalyticsSuccessResponse<AdminAnalyticsAcademic>;
