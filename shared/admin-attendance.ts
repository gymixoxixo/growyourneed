export interface AdminAttendanceSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminAttendancePaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const adminAttendanceStatuses = [
  "present",
  "absent",
  "late",
  "excused",
] as const;

export type AdminAttendanceStatus = (typeof adminAttendanceStatuses)[number];

export interface AdminAttendanceRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: AdminAttendanceStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAttendanceFilters {
  student_id?: string;
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: AdminAttendanceStatus;
  page?: number;
  limit?: number;
}

export interface AdminAttendanceCreatePayload {
  student_id: string;
  date: string;
  status: AdminAttendanceStatus;
  notes?: string;
}

export const adminAttendanceBulkMaxRecords = 200;

export interface AdminAttendanceBulkCreatePayload {
  records: AdminAttendanceCreatePayload[];
}

export interface AdminAttendanceUpdatePayload
  extends AdminAttendanceCreatePayload {
  id: string;
}

export interface AdminAttendanceDeleteResult {
  id: string;
}

export interface AdminAttendanceListResponse
  extends AdminAttendanceSuccessResponse<AdminAttendanceRecord[]> {
  pagination: AdminAttendancePaginationMeta;
}

export type AdminAttendanceRecordResponse =
  AdminAttendanceSuccessResponse<AdminAttendanceRecord>;

export type AdminAttendanceBulkCreateResponse =
  AdminAttendanceSuccessResponse<AdminAttendanceRecord[]>;

export type AdminAttendanceDeleteResponse =
  AdminAttendanceSuccessResponse<AdminAttendanceDeleteResult>;
