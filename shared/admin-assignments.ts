export const adminAssignmentStatuses = ["active", "closed", "draft"] as const;

export type AdminAssignmentStatus = (typeof adminAssignmentStatuses)[number];

export const adminAssignmentTitleMinLength = 2;
export const adminAssignmentTitleMaxLength = 160;
export const adminAssignmentDescriptionMaxLength = 5000;
export const adminAssignmentMinScore = 0;
export const adminAssignmentMaxScore = 10000;
export const adminAssignmentDefaultMaxScore = 100;

export interface AdminAssignmentsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminAssignmentRecord {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: AdminAssignmentStatus;
  school_id: string;
  course_name: string | null;
  course_code: string | null;
  enrolled_student_count?: number;
  submitted_count?: number;
  pending_review_count?: number;
  graded_count?: number;
  returned_count?: number;
  late_count?: number;
  missing_submission_count?: number;
  latest_submission_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAssignmentFilters {
  course_id?: string;
  status?: AdminAssignmentStatus;
}

export interface AdminAssignmentCreatePayload {
  course_id: string;
  title: string;
  description?: string;
  due_date?: string;
  max_score?: number;
  status?: AdminAssignmentStatus;
}

export interface AdminAssignmentUpdatePayload
  extends Partial<AdminAssignmentCreatePayload> {
  id: string;
}

export type AdminAssignmentListResponse =
  AdminAssignmentsSuccessResponse<AdminAssignmentRecord[]>;

export type AdminAssignmentResponse =
  AdminAssignmentsSuccessResponse<AdminAssignmentRecord>;

export type AdminAssignmentDeleteResponse = AdminAssignmentsSuccessResponse<{
  id: string;
}>;
