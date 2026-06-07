export const adminEnrollmentStatuses = [
  "active",
  "completed",
  "dropped",
  "suspended",
] as const;
export type AdminEnrollmentStatus = (typeof adminEnrollmentStatuses)[number];

export const adminEnrollmentPageMin = 1;
export const adminEnrollmentPageMaxLimit = 100;
export const adminEnrollmentDefaultLimit = 25;

export interface AdminEnrollmentSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminEnrollmentPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminEnrollmentListResponse
  extends AdminEnrollmentSuccessResponse<AdminEnrollment[]> {
  pagination: AdminEnrollmentPagination;
}

export interface AdminEnrollment {
  id: string;
  student_id: string;
  course_id: string;
  enrollment_date: string;
  status: AdminEnrollmentStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  student_name: string | null;
  course_name: string | null;
}

export interface AdminEnrollmentFilters {
  status?: AdminEnrollmentStatus;
  student_id?: string;
  course_id?: string;
  page?: number;
  limit?: number;
}

export interface AdminEnrollmentCreatePayload {
  student_id: string;
  course_id: string;
  enrollment_date?: string;
}

export interface AdminEnrollmentStatusPayload {
  id: string;
  status: AdminEnrollmentStatus;
}

export interface AdminEnrollmentDeleteResult {
  id: string;
}

export type AdminEnrollmentResponse =
  AdminEnrollmentSuccessResponse<AdminEnrollment>;
export type AdminEnrollmentDeleteResponse =
  AdminEnrollmentSuccessResponse<AdminEnrollmentDeleteResult>;
