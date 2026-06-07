export interface AdminRecruitmentSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminRecruitmentDeleteResult {
  id: string;
}

export const adminRecruitmentStatuses = [
  "open",
  "closed",
  "on-hold",
  "filled",
] as const;

export type AdminRecruitmentStatus =
  (typeof adminRecruitmentStatuses)[number];

export const adminRecruitmentTextMaxLength = 5000;
export const adminRecruitmentTitleMaxLength = 160;
export const adminRecruitmentDepartmentMaxLength = 120;
export const adminRecruitmentSalaryRangeMaxLength = 120;
export const adminRecruitmentSearchMaxLength = 120;

export interface AdminRecruitmentPosting {
  id: string;
  job_title: string;
  department: string | null;
  status: AdminRecruitmentStatus;
  description: string | null;
  requirements: string | null;
  salary_range: string | null;
  deadline: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminRecruitmentFilters {
  status?: AdminRecruitmentStatus;
  department?: string;
  search?: string;
}

export interface AdminRecruitmentCreatePayload {
  job_title: string;
  department?: string;
  status?: AdminRecruitmentStatus;
  description?: string;
  requirements?: string;
  salary_range?: string;
  deadline?: string;
}

export interface AdminRecruitmentUpdatePayload
  extends Partial<AdminRecruitmentCreatePayload> {
  id: string;
}

export type AdminRecruitmentListResponse =
  AdminRecruitmentSuccessResponse<AdminRecruitmentPosting[]>;

export type AdminRecruitmentResponse =
  AdminRecruitmentSuccessResponse<AdminRecruitmentPosting>;

export type AdminRecruitmentDeleteResponse =
  AdminRecruitmentSuccessResponse<AdminRecruitmentDeleteResult>;
