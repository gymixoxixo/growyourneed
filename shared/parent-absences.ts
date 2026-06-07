export const parentAbsenceReasons = [
  "sick",
  "family",
  "appointment",
  "emergency",
  "travel",
  "other",
] as const;

export type ParentAbsenceReason = (typeof parentAbsenceReasons)[number];

export const parentAbsenceStatuses = [
  "pending",
  "confirmed",
  "rejected",
] as const;

export type ParentAbsenceStatus = (typeof parentAbsenceStatuses)[number];

export const parentAbsenceNotesMaxLength = 500;

export interface ParentAbsenceReport {
  id: string;
  student_id: string;
  student_name: string | null;
  parent_id: string;
  absence_date: string;
  reason: ParentAbsenceReason;
  notes: string | null;
  status: ParentAbsenceStatus;
  confirmed_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentAbsenceReportCreatePayload {
  student_id: string;
  absence_date: string;
  reason: ParentAbsenceReason;
  notes?: string;
}

export interface ParentAbsenceReportsResponse {
  status: "success";
  data: ParentAbsenceReport[];
}

export interface ParentAbsenceReportResponse {
  status: "success";
  data: ParentAbsenceReport;
}

export interface ParentAbsenceReportEmptyResponse {
  status: "success";
  data: null;
}
