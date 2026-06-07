export const adminFeeStructureFrequencies = [
  "monthly",
  "quarterly",
  "semester",
  "semi-annual",
  "annual",
  "one-time",
] as const;

export type AdminFeeStructureFrequency =
  (typeof adminFeeStructureFrequencies)[number];

export const adminFeeStructureCategories = [
  "tuition",
  "transport",
  "library",
  "lab",
  "sports",
  "exam",
  "other",
] as const;

export type AdminFeeStructureCategory =
  (typeof adminFeeStructureCategories)[number];

export const adminFeeStructureStatuses = ["active", "inactive"] as const;

export type AdminFeeStructureStatus =
  (typeof adminFeeStructureStatuses)[number];

export const adminFeeStructureNameMaxLength = 160;
export const adminFeeStructureGradeMaxLength = 80;
export const adminFeeStructureAcademicYearMaxLength = 40;
export const adminFeeStructureMaxAmount = 1_000_000;

export interface AdminFeeStructure {
  id: string;
  name: string;
  grade: string | null;
  amount: number;
  frequency: AdminFeeStructureFrequency;
  category: AdminFeeStructureCategory;
  academic_year: string | null;
  status: AdminFeeStructureStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminFeeStructureFilters {
  grade?: string;
  category?: AdminFeeStructureCategory;
  academic_year?: string;
  status?: AdminFeeStructureStatus;
}

export interface AdminFeeStructureCreatePayload {
  name: string;
  grade?: string;
  amount: number;
  frequency?: AdminFeeStructureFrequency;
  category?: AdminFeeStructureCategory;
  academic_year?: string;
  status?: AdminFeeStructureStatus;
}

export type AdminFeeStructureUpdatePayload =
  Partial<AdminFeeStructureCreatePayload>;

export interface AdminFeeStructureDeleteResult {
  id: string;
}

export interface AdminFeeStructureSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminFeeStructureListResponse =
  AdminFeeStructureSuccessResponse<AdminFeeStructure[]>;
export type AdminFeeStructureResponse =
  AdminFeeStructureSuccessResponse<AdminFeeStructure>;
export type AdminFeeStructureDeleteResponse =
  AdminFeeStructureSuccessResponse<AdminFeeStructureDeleteResult>;
