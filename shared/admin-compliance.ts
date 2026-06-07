export interface AdminComplianceSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminComplianceReportTypes = [
  "enrollment_census",
  "attendance_summary",
  "special_education",
  "ell_report",
  "staff_roster",
  "financial_audit",
  "title1_report",
  "graduation_rate",
  "discipline_summary",
] as const;

export type AdminComplianceReportType =
  (typeof adminComplianceReportTypes)[number];

export const adminComplianceReportStatuses = [
  "pending",
  "generated",
  "submitted",
  "error",
] as const;

export type AdminComplianceReportStatus =
  (typeof adminComplianceReportStatuses)[number];

export interface AdminComplianceReport {
  id: string;
  report_type: AdminComplianceReportType;
  report_year: string;
  status: AdminComplianceReportStatus;
  file_url: string | null;
  generated_by: string;
  generated_at: string;
  submitted_at: string | null;
  notes: string | null;
  school_id: string;
  generated_by_name: string | null;
}

export interface AdminComplianceReportFilters {
  report_type?: AdminComplianceReportType;
  status?: AdminComplianceReportStatus;
}

export interface AdminComplianceGeneratePayload {
  report_type: AdminComplianceReportType;
  report_year: string;
  notes?: string;
}

export interface AdminComplianceEnrollmentCensusRow {
  grade: string | null;
  status: string | null;
  count: number;
}

export interface AdminComplianceAttendanceSummaryRow {
  status: string | null;
  count: number;
}

export interface AdminComplianceSpecialEducationRow {
  program_type: string | null;
  status: string | null;
  count: number;
}

export interface AdminComplianceStaffRosterRow {
  id: string;
  name: string | null;
  email: string;
  role: string;
  status: string | null;
}

export interface AdminComplianceGenericReportData {
  report_type: AdminComplianceReportType;
  report_year: string;
  school_id: string;
}

export type AdminComplianceReportData =
  | AdminComplianceEnrollmentCensusRow[]
  | AdminComplianceAttendanceSummaryRow[]
  | AdminComplianceSpecialEducationRow[]
  | AdminComplianceStaffRosterRow[]
  | AdminComplianceGenericReportData;

export interface AdminComplianceGenerateResult {
  report: AdminComplianceReport;
  report_data: AdminComplianceReportData;
}

export type AdminComplianceListResponse =
  AdminComplianceSuccessResponse<AdminComplianceReport[]>;

export type AdminComplianceReportTypesResponse =
  AdminComplianceSuccessResponse<AdminComplianceReportType[]>;

export type AdminComplianceGenerateResponse =
  AdminComplianceSuccessResponse<AdminComplianceGenerateResult>;

export type AdminComplianceSubmitResponse =
  AdminComplianceSuccessResponse<AdminComplianceReport>;
