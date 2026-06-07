export const adminGradePublishStatuses = [
  "draft",
  "published",
  "finalized",
] as const;

export const adminGradeWritablePublishStatuses = [
  "draft",
  "published",
] as const;

export type AdminGradePublishStatus =
  (typeof adminGradePublishStatuses)[number];

export type AdminGradeWritablePublishStatus =
  (typeof adminGradeWritablePublishStatuses)[number];

export const adminGradeMaxScore = 100;
export const adminGradeMaxWeight = 100;
export const adminGradeSemesterMaxLength = 80;
export const adminGradeCommentsMaxLength = 2000;
export const adminGradeValueMaxLength = 40;
export const adminGradesDefaultPage = 1;
export const adminGradesDefaultLimit = 100;
export const adminGradesMaxLimit = 100;

export interface AdminGradesSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminGradesPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminGradeRecord {
  id: string;
  student_id: string;
  course_id: string;
  grade_category_id: string | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: AdminGradePublishStatus;
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  student_name: string | null;
  course_name: string | null;
  category_name: string | null;
  category_weight: number | null;
  created_at: string;
  updated_at: string;
}

export interface AdminGradeFilters {
  student_id?: string;
  course_id?: string;
  publish_status?: AdminGradePublishStatus;
  semester?: string;
  page?: number;
  limit?: number;
}

export interface AdminGradeCreatePayload {
  student_id: string;
  course_id: string;
  grade: string;
  score?: number;
  grade_category_id?: string;
  weight?: number;
  publish_status?: AdminGradeWritablePublishStatus;
  semester?: string;
  comments?: string;
}

export interface AdminGradeUpdatePayload
  extends Partial<AdminGradeCreatePayload> {
  id: string;
}

export interface AdminGradeCategorySummary {
  grade_category_id: string | null;
  category_name: string;
  category_weight: number;
  average_score: number | null;
  grade_count: number;
}

export interface AdminStudentGradeSummary {
  student_id: string;
  student_name: string | null;
  percentage: number | null;
  gpa: number | null;
  grade_count: number;
  categories: AdminGradeCategorySummary[];
}

export type AdminGradeListResponse = AdminGradesSuccessResponse<
  AdminGradeRecord[]
> & {
  pagination: AdminGradesPagination;
};

export type AdminGradeResponse = AdminGradesSuccessResponse<AdminGradeRecord>;

export type AdminGradeSummaryResponse = AdminGradesSuccessResponse<
  AdminStudentGradeSummary[]
>;

export type AdminGradeDeleteResponse = AdminGradesSuccessResponse<{
  id: string;
}>;
