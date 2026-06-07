export interface AdminReportSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminReportsDefaultPage = 1;
export const adminReportsDefaultLimit = 50;
export const adminReportsMaxLimit = 100;

export interface AdminReportStatusSummary {
  status: string;
  count: number;
  total: number;
}

export interface AdminReportBudgetSummary {
  department: string;
  allocated: number;
  spent: number;
}

export interface AdminFinancialReportData {
  invoices: AdminReportStatusSummary[];
  payroll: AdminReportStatusSummary[];
  budget: AdminReportBudgetSummary[];
}

export interface AdminAcademicGradeAverage {
  name: string | null;
  avg_grade: number | null;
  count: number;
}

export interface AdminAcademicAttendanceRate {
  rate: number | null;
}

export interface AdminAcademicReportData {
  grade_averages: AdminAcademicGradeAverage[];
  attendance_rate: AdminAcademicAttendanceRate;
}

export interface AdminReportAuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  ip_address: string | null;
  school_id: string;
  created_at: string;
  user_name: string | null;
}

export interface AdminReportAuditLogListData {
  total: number;
  page: number;
  limit: number;
  data: AdminReportAuditLog[];
}

export interface AdminReportAuditLogFilters {
  page?: number;
  limit?: number;
}

export type AdminFinancialReportResponse =
  AdminReportSuccessResponse<AdminFinancialReportData>;

export type AdminAcademicReportResponse =
  AdminReportSuccessResponse<AdminAcademicReportData>;

export type AdminReportAuditLogListResponse =
  AdminReportSuccessResponse<AdminReportAuditLogListData>;
