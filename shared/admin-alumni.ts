export const adminAlumniEngagementLevels = [
  "active",
  "moderate",
  "inactive",
] as const;

export type AdminAlumniEngagementLevel =
  (typeof adminAlumniEngagementLevels)[number];

export const adminAlumniDonationStatuses = [
  "pledged",
  "completed",
  "cancelled",
] as const;

export type AdminAlumniDonationStatus =
  (typeof adminAlumniDonationStatuses)[number];

export const adminAlumniPaymentMethods = [
  "bank_transfer",
  "credit_card",
  "cash",
  "check",
  "online",
] as const;

export type AdminAlumniPaymentMethod =
  (typeof adminAlumniPaymentMethods)[number];

export const adminAlumniNameMaxLength = 160;
export const adminAlumniEmailMaxLength = 320;
export const adminAlumniTextMaxLength = 240;
export const adminAlumniUrlMaxLength = 500;
export const adminAlumniNotesMaxLength = 1000;
export const adminAlumniPurposeMaxLength = 240;
export const adminAlumniReceiptMaxLength = 120;
export const adminAlumniGraduationYearMin = 1900;
export const adminAlumniGraduationYearMax = 2100;

export interface AdminAlumni {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  graduation_year: number;
  degree: string | null;
  department: string | null;
  current_company: string | null;
  current_position: string | null;
  location: string | null;
  linkedin_url: string | null;
  engagement_level: AdminAlumniEngagementLevel;
  total_donations: number;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAlumniDonation {
  id: string;
  alumni_id: string;
  alumni_name: string | null;
  amount: number;
  purpose: string | null;
  date: string;
  payment_method: AdminAlumniPaymentMethod | null;
  receipt_number: string | null;
  status: AdminAlumniDonationStatus;
  school_id: string;
  created_at: string;
}

export interface AdminAlumniDetail extends AdminAlumni {
  donations: AdminAlumniDonation[];
}

export interface AdminAlumniStatsYear {
  graduation_year: number;
  count: number;
}

export interface AdminAlumniStats {
  total: number;
  active: number;
  total_donations: number;
  by_year: AdminAlumniStatsYear[];
}

export interface AdminAlumniFilters {
  graduation_year?: number;
  engagement_level?: AdminAlumniEngagementLevel;
  department?: string;
}

export interface AdminAlumniCreatePayload {
  name: string;
  email?: string;
  phone?: string;
  graduation_year: number;
  degree?: string;
  department?: string;
  current_company?: string;
  current_position?: string;
  location?: string;
  linkedin_url?: string;
  engagement_level?: AdminAlumniEngagementLevel;
  notes?: string;
}

export type AdminAlumniUpdatePayload = Partial<AdminAlumniCreatePayload>;

export interface AdminAlumniDonationCreatePayload {
  amount: number;
  purpose?: string;
  date: string;
  payment_method?: AdminAlumniPaymentMethod;
  receipt_number?: string;
  status?: AdminAlumniDonationStatus;
}

export interface AdminAlumniMutationResult {
  id: string;
}

export interface AdminAlumniSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminAlumniListResponse =
  AdminAlumniSuccessResponse<AdminAlumni[]>;
export type AdminAlumniDetailResponse =
  AdminAlumniSuccessResponse<AdminAlumniDetail>;
export type AdminAlumniResponse = AdminAlumniSuccessResponse<AdminAlumni>;
export type AdminAlumniDeleteResponse =
  AdminAlumniSuccessResponse<AdminAlumniMutationResult>;
export type AdminAlumniStatsResponse =
  AdminAlumniSuccessResponse<AdminAlumniStats>;
export type AdminAlumniDonationListResponse =
  AdminAlumniSuccessResponse<AdminAlumniDonation[]>;
export type AdminAlumniDonationResponse =
  AdminAlumniSuccessResponse<AdminAlumniDonation>;
