import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export type AnalyticsPeriod = "month" | "quarter" | "year";

// ── Overview ─────────────────────────────────────────────────────────────────

interface AttendanceRow {
  status: string;
  count: number;
}

interface GradeDistRow {
  grade: string;
  count: number;
}

interface RevenueRow {
  status: string;
  total: number;
  count: number;
}

interface EnrollmentTrendRow {
  date: string;
  count: number;
}

interface CoursePopRow {
  name: string;
  enrollment_count: number;
}

interface OverviewData {
  attendance: AttendanceRow[];
  grade_distribution: GradeDistRow[];
  revenue: RevenueRow[];
  enrollment_trend: EnrollmentTrendRow[];
  course_popularity: CoursePopRow[];
  period: AnalyticsPeriod;
}

export function useAnalyticsOverview(period: AnalyticsPeriod = "month") {
  return useQuery<OverviewData>({
    queryKey: ["analytics", "overview", period],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: OverviewData;
      }>(`/analytics?period=${period}`);
      return data.data;
    },
  });
}

// Keep old export for backward compat with Analytics.tsx
export function useAnalytics(period: AnalyticsPeriod = "month") {
  return useAnalyticsOverview(period);
}

// ── Finance ───────────────────────────────────────────────────────────────────

interface RevenueTrendRow {
  month: string;
  paid: number;
  pending: number;
  overdue: number;
  invoice_count: number;
}

interface InvoiceAgingRow {
  bucket: string;
  count: number;
  total: number;
}

interface CollectionSummary {
  collected: number;
  outstanding: number;
  total: number;
  paid_count: number;
  total_count: number;
}

interface OutstandingStudentRow {
  student_id: string;
  student_name: string | null;
  invoice_count: number;
  total_outstanding: number;
}

interface FinanceAnalyticsData {
  revenue_trend: RevenueTrendRow[];
  invoice_aging: InvoiceAgingRow[];
  collection_summary: CollectionSummary;
  outstanding_by_student: OutstandingStudentRow[];
  period: AnalyticsPeriod;
}

export function useAnalyticsFinance(period: AnalyticsPeriod = "month") {
  return useQuery<FinanceAnalyticsData>({
    queryKey: ["analytics", "finance", period],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: FinanceAnalyticsData;
      }>(`/analytics/finance?period=${period}`);
      return data.data;
    },
  });
}

// ── Students ──────────────────────────────────────────────────────────────────

interface SubjectAverageRow {
  subject: string;
  avg_score: number;
  count: number;
}

interface StudentStatusRow {
  status: string;
  count: number;
}

interface AtRiskStudent {
  student_id: string;
  name: string | null;
  grade: string | null;
  total_days: number;
  absent_days: number;
  absent_pct: number;
}

interface StudentsAnalyticsData {
  enrollment_curve: EnrollmentTrendRow[];
  grade_distribution: GradeDistRow[];
  subject_averages: SubjectAverageRow[];
  attendance_summary: AttendanceRow[];
  status_breakdown: StudentStatusRow[];
  at_risk_students: AtRiskStudent[];
  period: AnalyticsPeriod;
}

export function useAnalyticsStudents(period: AnalyticsPeriod = "month") {
  return useQuery<StudentsAnalyticsData>({
    queryKey: ["analytics", "students", period],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StudentsAnalyticsData;
      }>(`/analytics/students?period=${period}`);
      return data.data;
    },
  });
}

// ── Staff ─────────────────────────────────────────────────────────────────────

interface HeadcountByRoleRow {
  role: string;
  count: number;
}

interface LeaveByTypeRow {
  leave_type: string;
  status: string;
  count: number;
}

interface LeaveApprovalRate {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
}

interface PayrollTrendRow {
  month: string;
  total: number;
  count: number;
}

interface RecruitmentPipelineRow {
  status: string;
  count: number;
}

interface StaffAnalyticsData {
  headcount_by_role: HeadcountByRoleRow[];
  leave_by_type: LeaveByTypeRow[];
  leave_approval_rate: LeaveApprovalRate;
  payroll_trend: PayrollTrendRow[];
  recruitment_pipeline: RecruitmentPipelineRow[];
  period: AnalyticsPeriod;
}

export function useAnalyticsStaff(period: AnalyticsPeriod = "month") {
  return useQuery<StaffAnalyticsData>({
    queryKey: ["analytics", "staff", period],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StaffAnalyticsData;
      }>(`/analytics/staff?period=${period}`);
      return data.data;
    },
  });
}

// ── Academic ──────────────────────────────────────────────────────────────────

interface CoursePopularityRow {
  name: string;
  id: string;
  active_enrollments: number;
  total_enrollments: number;
}

interface PassRateRow {
  subject: string;
  total: number;
  passed: number;
  pass_rate: number;
  avg_score: number;
}

interface AssignmentStats {
  total_assignments: number;
  submitted: number;
  overdue: number;
  pending: number;
}

interface ClassesByLevelRow {
  level: string;
  count: number;
}

interface AcademicAnalyticsData {
  course_popularity: CoursePopularityRow[];
  pass_rates: PassRateRow[];
  assignment_stats: AssignmentStats;
  grade_distribution: GradeDistRow[];
  classes_by_level: ClassesByLevelRow[];
}

export function useAnalyticsAcademic() {
  return useQuery<AcademicAnalyticsData>({
    queryKey: ["analytics", "academic"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AcademicAnalyticsData;
      }>("/analytics/academic");
      return data.data;
    },
  });
}