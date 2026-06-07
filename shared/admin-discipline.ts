export interface AdminDisciplineSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminDisciplineIncidentTypes = [
  "minor",
  "moderate",
  "major",
  "critical",
] as const;

export type AdminDisciplineIncidentType =
  (typeof adminDisciplineIncidentTypes)[number];

export const adminDisciplineCategories = [
  "behavioral",
  "academic",
  "attendance",
  "bullying",
  "vandalism",
  "other",
  "positive",
] as const;

export type AdminDisciplineCategory =
  (typeof adminDisciplineCategories)[number];

export const adminDisciplineStatuses = [
  "open",
  "investigating",
  "resolved",
  "escalated",
] as const;

export type AdminDisciplineStatus = (typeof adminDisciplineStatuses)[number];

export interface AdminDisciplineRecord {
  id: string;
  student_id: string;
  incident_type: AdminDisciplineIncidentType;
  category: AdminDisciplineCategory;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string;
  reporter_name: string | null;
  date: string;
  parent_notified: number;
  status: AdminDisciplineStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  student_name: string | null;
  student_number: string;
  grade: string | null;
}

export interface AdminDisciplineCategoryCount {
  category: AdminDisciplineCategory;
  count: number;
}

export interface AdminDisciplineStats {
  total: number;
  open: number;
  this_month: number;
  by_category: AdminDisciplineCategoryCount[];
}

export interface AdminDisciplineFilters {
  student_id?: string;
  category?: AdminDisciplineCategory;
  status?: AdminDisciplineStatus;
  incident_type?: AdminDisciplineIncidentType;
}

export interface AdminDisciplineCreatePayload {
  student_id: string;
  incident_type?: AdminDisciplineIncidentType;
  category?: AdminDisciplineCategory;
  title: string;
  description?: string;
  action_taken?: string;
  reported_by?: string;
  date?: string;
  parent_notified?: boolean;
  status?: AdminDisciplineStatus;
}

export interface AdminDisciplineUpdatePayload
  extends Partial<AdminDisciplineCreatePayload> {
  id: string;
}

export interface AdminDisciplineDeleteResult {
  id: string;
  student_id: string;
}

export type AdminDisciplineListResponse =
  AdminDisciplineSuccessResponse<AdminDisciplineRecord[]>;

export type AdminDisciplineResponse =
  AdminDisciplineSuccessResponse<AdminDisciplineRecord>;

export type AdminDisciplineStatsResponse =
  AdminDisciplineSuccessResponse<AdminDisciplineStats>;

export type AdminDisciplineDeleteResponse =
  AdminDisciplineSuccessResponse<AdminDisciplineDeleteResult>;
