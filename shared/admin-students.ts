export const adminStudentStatuses = [
  "active",
  "inactive",
  "graduated",
  "transferred",
] as const;

export type AdminStudentStatus = (typeof adminStudentStatuses)[number];

export const adminStudentNameMaxLength = 120;
export const adminStudentEmailMaxLength = 254;
export const adminStudentGradeMaxLength = 40;
export const adminStudentParentNameMaxLength = 120;
export const adminStudentParentPhoneMaxLength = 40;
export const adminStudentAddressMaxLength = 500;
export const adminStudentSearchMaxLength = 100;
export const adminStudentsDefaultPage = 1;
export const adminStudentsDefaultLimit = 25;
export const adminStudentsMaxLimit = 100;

export interface AdminStudentsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminStudentsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminStudent {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  status: AdminStudentStatus;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminStudentFilters {
  grade?: string;
  status?: AdminStudentStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminStudentCreatePayload {
  name: string;
  email?: string;
  grade?: string;
  status?: AdminStudentStatus;
  parent_name?: string;
  parent_email?: string;
  parent_phone?: string;
  date_of_birth?: string;
  address?: string;
}

export interface AdminStudentUpdatePayload
  extends Partial<AdminStudentCreatePayload> {
  id: string;
}

export interface AdminStudentDeleteResult {
  id: string;
}

export interface AdminStudentListResponse
  extends AdminStudentsSuccessResponse<AdminStudent[]> {
  pagination: AdminStudentsPagination;
}

export type AdminStudentResponse =
  AdminStudentsSuccessResponse<AdminStudent>;

export type AdminStudentDeleteResponse =
  AdminStudentsSuccessResponse<AdminStudentDeleteResult>;
