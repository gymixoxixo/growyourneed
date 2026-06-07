export interface AdminSubstituteSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminSubstituteRequestStatuses = [
  "open",
  "filled",
  "cancelled",
] as const;

export type AdminSubstituteRequestStatus =
  (typeof adminSubstituteRequestStatuses)[number];

export interface AdminSubstituteRequestRow {
  id: string;
  teacher_id: string;
  request_date: string;
  class_ids_json: string;
  reason: string | null;
  notes: string | null;
  substitute_id: string | null;
  status: AdminSubstituteRequestStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  teacher_name: string | null;
  substitute_name: string | null;
}

export interface AdminSubstituteRequest extends AdminSubstituteRequestRow {
  class_ids: string[];
}

export interface AdminAvailableSubstitute {
  id: string;
  name: string | null;
  email: string;
  role: "teacher" | "staff";
}

export interface AdminSubstituteRequestFilters {
  status?: AdminSubstituteRequestStatus;
  date?: string;
}

export interface AdminAvailableSubstituteFilters {
  date?: string;
}

export interface AdminSubstituteRequestCreatePayload {
  teacher_id: string;
  request_date: string;
  class_ids: string[];
  reason?: string;
  notes?: string;
}

export interface AdminSubstituteAssignPayload {
  id: string;
  substitute_id: string;
}

export type AdminSubstituteRequestListResponse =
  AdminSubstituteSuccessResponse<AdminSubstituteRequest[]>;

export type AdminAvailableSubstituteListResponse =
  AdminSubstituteSuccessResponse<AdminAvailableSubstitute[]>;

export type AdminSubstituteRequestResponse =
  AdminSubstituteSuccessResponse<AdminSubstituteRequest>;
