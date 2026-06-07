export interface AdminSubstitutionSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminSubstitutionStatuses = [
  "pending",
  "confirmed",
  "cancelled",
  "completed",
] as const;

export type AdminSubstitutionStatus =
  (typeof adminSubstitutionStatuses)[number];

export interface AdminSubstitution {
  id: string;
  original_teacher_id: string;
  substitute_teacher_id: string | null;
  course_id: string | null;
  date: string;
  start_time: string;
  end_time: string;
  reason: string | null;
  status: AdminSubstitutionStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  original_teacher_name: string | null;
  substitute_teacher_name: string | null;
  course_name: string | null;
  course_code: string | null;
}

export interface AdminSubstitutionFilters {
  date?: string;
  status?: AdminSubstitutionStatus;
  original_teacher_id?: string;
  substitute_teacher_id?: string;
}

export interface AdminSubstitutionCreatePayload {
  original_teacher_id: string;
  substitute_teacher_id: string;
  course_id?: string;
  date: string;
  start_time: string;
  end_time: string;
  reason?: string;
  status?: AdminSubstitutionStatus;
}

export interface AdminSubstitutionUpdatePayload
  extends Partial<Omit<AdminSubstitutionCreatePayload, "course_id">> {
  id: string;
  course_id?: string | null;
}

export interface AdminSubstitutionDeleteResult {
  id: string;
}

export type AdminSubstitutionListResponse =
  AdminSubstitutionSuccessResponse<AdminSubstitution[]>;

export type AdminSubstitutionResponse =
  AdminSubstitutionSuccessResponse<AdminSubstitution>;

export type AdminSubstitutionDeleteResponse =
  AdminSubstitutionSuccessResponse<AdminSubstitutionDeleteResult>;
