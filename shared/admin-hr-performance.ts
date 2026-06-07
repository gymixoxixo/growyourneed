export interface AdminHrPerformanceSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminHrPerformanceDeleteResult {
  id: string;
}

export type AdminHrJsonPrimitive = string | number | boolean | null;

export type AdminHrJsonValue =
  | AdminHrJsonPrimitive
  | AdminHrJsonValue[]
  | { [key: string]: AdminHrJsonValue };

export const adminProfessionalDevTypes = [
  "workshop",
  "course",
  "conference",
  "coaching",
  "certification",
  "other",
] as const;

export type AdminProfessionalDevType =
  (typeof adminProfessionalDevTypes)[number];

export const adminProfessionalDevStatuses = [
  "planned",
  "in-progress",
  "completed",
] as const;

export type AdminProfessionalDevStatus =
  (typeof adminProfessionalDevStatuses)[number];

export const adminTeacherReviewStatuses = [
  "draft",
  "submitted",
  "acknowledged",
  "final",
] as const;

export type AdminTeacherReviewStatus =
  (typeof adminTeacherReviewStatuses)[number];

export interface AdminTeacherOption {
  id: string;
  name: string;
  email: string;
}

export interface AdminProfessionalDevRecord {
  id: string;
  teacher_id: string;
  title: string;
  pd_type: AdminProfessionalDevType;
  provider: string | null;
  hours: number;
  completed_date: string | null;
  certificate_url: string | null;
  status: AdminProfessionalDevStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  teacher_name: string | null;
}

export interface AdminProfessionalDevSummaryEntry {
  teacher_id: string;
  teacher_name: string | null;
  completed_hours: number;
  total_activities: number;
}

export interface AdminProfessionalDevFilters {
  teacher_id?: string;
  status?: AdminProfessionalDevStatus;
  pd_type?: AdminProfessionalDevType;
}

export interface AdminProfessionalDevCreatePayload {
  teacher_id: string;
  title: string;
  pd_type: AdminProfessionalDevType;
  provider?: string;
  hours?: number;
  completed_date?: string;
  certificate_url?: string;
  status?: AdminProfessionalDevStatus;
  notes?: string;
}

export interface AdminProfessionalDevUpdatePayload
  extends Partial<Omit<AdminProfessionalDevCreatePayload, "teacher_id">> {
  id: string;
}

export type AdminProfessionalDevListResponse =
  AdminHrPerformanceSuccessResponse<AdminProfessionalDevRecord[]>;

export type AdminProfessionalDevResponse =
  AdminHrPerformanceSuccessResponse<AdminProfessionalDevRecord>;

export type AdminProfessionalDevSummaryResponse =
  AdminHrPerformanceSuccessResponse<AdminProfessionalDevSummaryEntry[]>;

export type AdminProfessionalDevDeleteResponse =
  AdminHrPerformanceSuccessResponse<AdminHrPerformanceDeleteResult>;

export interface AdminTeacherReview {
  id: string;
  teacher_id: string;
  reviewer_id: string;
  review_period: string;
  categories_json: string;
  overall_score: number | null;
  strengths: string | null;
  areas_for_growth: string | null;
  goals_json: string;
  status: AdminTeacherReviewStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  teacher_name: string | null;
  reviewer_name: string | null;
}

export interface AdminTeacherReviewFilters {
  teacher_id?: string;
  status?: AdminTeacherReviewStatus;
  period?: string;
}

export interface AdminTeacherReviewCreatePayload {
  teacher_id: string;
  review_period: string;
  categories?: Record<string, number>;
  overall_score?: number;
  strengths?: string;
  areas_for_growth?: string;
  goals?: AdminHrJsonValue[];
  status?: AdminTeacherReviewStatus;
}

export interface AdminTeacherReviewUpdatePayload
  extends Partial<Omit<AdminTeacherReviewCreatePayload, "teacher_id">> {
  id: string;
}

export type AdminTeacherReviewListResponse =
  AdminHrPerformanceSuccessResponse<AdminTeacherReview[]>;

export type AdminTeacherReviewResponse =
  AdminHrPerformanceSuccessResponse<AdminTeacherReview>;

export type AdminTeacherReviewDeleteResponse =
  AdminHrPerformanceSuccessResponse<AdminHrPerformanceDeleteResult>;
