export const adminAcademicYearStatuses = [
  "planning",
  "active",
  "completed",
  "archived",
] as const;

export type AdminAcademicYearStatus =
  (typeof adminAcademicYearStatuses)[number];

export const adminAcademicYearRolloverActions = [
  "promote",
  "retain",
  "transfer",
  "archive",
] as const;

export type AdminAcademicYearRolloverAction =
  (typeof adminAcademicYearRolloverActions)[number];

export const adminAcademicYearRolloverStatuses = [
  "pending",
  "in-progress",
  "completed",
  "failed",
  "rolled-back",
] as const;

export type AdminAcademicYearRolloverStatus =
  (typeof adminAcademicYearRolloverStatuses)[number];

export const adminAcademicYearNameMaxLength = 80;

export interface AdminAcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: number;
  status: AdminAcademicYearStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAcademicYearCreatePayload {
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean | number;
  status?: AdminAcademicYearStatus;
}

export type AdminAcademicYearUpdatePayload =
  Partial<AdminAcademicYearCreatePayload>;

export interface AdminAcademicYearDeleteResult {
  id: string;
}

export interface AdminAcademicYearRolloverPayload {
  from_year_id: string;
  to_year_id: string;
  action?: AdminAcademicYearRolloverAction;
}

export interface AdminAcademicYearRolloverResult {
  id: string;
  affected_students: number;
  affected_sections: number;
}

export interface AdminAcademicYearRolloverLog {
  id: string;
  from_year_id: string;
  to_year_id: string;
  action: AdminAcademicYearRolloverAction;
  affected_students: number;
  affected_sections: number;
  status: AdminAcademicYearRolloverStatus;
  performed_by: string | null;
  details: string | null;
  school_id: string;
  created_at: string;
  from_year_name: string | null;
  to_year_name: string | null;
}

export interface AdminAcademicYearSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminAcademicYearListResponse =
  AdminAcademicYearSuccessResponse<AdminAcademicYear[]>;
export type AdminAcademicYearResponse =
  AdminAcademicYearSuccessResponse<AdminAcademicYear>;
export type AdminCurrentAcademicYearResponse =
  AdminAcademicYearSuccessResponse<AdminAcademicYear | null>;
export type AdminAcademicYearDeleteResponse =
  AdminAcademicYearSuccessResponse<AdminAcademicYearDeleteResult>;
export type AdminAcademicYearRolloverResponse =
  AdminAcademicYearSuccessResponse<AdminAcademicYearRolloverResult>;
export type AdminAcademicYearRolloverLogListResponse =
  AdminAcademicYearSuccessResponse<AdminAcademicYearRolloverLog[]>;
