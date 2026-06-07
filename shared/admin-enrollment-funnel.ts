export interface AdminEnrollmentFunnelSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminEnrollmentFunnelMutationResult {
  id: string;
}

export const adminEnrollmentLeadStages = [
  "inquiry",
  "contacted",
  "toured",
  "applied",
  "enrolled",
  "lost",
] as const;

export type AdminEnrollmentLeadStage =
  (typeof adminEnrollmentLeadStages)[number];

export const adminEnrollmentLeadSources = [
  "website",
  "referral",
  "event",
  "social",
  "other",
] as const;

export type AdminEnrollmentLeadSource =
  (typeof adminEnrollmentLeadSources)[number];

export const adminEnrollmentLeadNameMaxLength = 160;
export const adminEnrollmentLeadTextMaxLength = 500;
export const adminEnrollmentLeadNotesMaxLength = 2000;
export const adminEnrollmentExpectedYearMaxLength = 40;

export interface AdminEnrollmentLead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  grade_level: string | null;
  source: AdminEnrollmentLeadSource | null;
  stage: AdminEnrollmentLeadStage;
  notes: string | null;
  assigned_to: string | null;
  expected_year: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  assigned_name: string | null;
}

export interface AdminEnrollmentLeadFilters {
  stage?: AdminEnrollmentLeadStage;
  source?: AdminEnrollmentLeadSource;
}

export interface AdminEnrollmentLeadCreatePayload {
  name: string;
  email?: string;
  phone?: string;
  grade_level?: string;
  source?: AdminEnrollmentLeadSource;
  stage?: AdminEnrollmentLeadStage;
  notes?: string;
  assigned_to?: string;
  expected_year?: string;
}

export interface AdminEnrollmentLeadUpdatePayload
  extends Partial<AdminEnrollmentLeadCreatePayload> {
  id: string;
}

export interface AdminEnrollmentStageSourceCount {
  stage: AdminEnrollmentLeadStage;
  source: AdminEnrollmentLeadSource | null;
  count: number;
}

export type AdminEnrollmentStageCounts = Record<
  AdminEnrollmentLeadStage,
  number
>;

export interface AdminEnrollmentFunnelStats {
  by_stage: AdminEnrollmentStageCounts;
  by_stage_source: AdminEnrollmentStageSourceCount[];
  total: number;
  conversion_rate: number;
}

export type AdminEnrollmentLeadListResponse =
  AdminEnrollmentFunnelSuccessResponse<AdminEnrollmentLead[]>;

export type AdminEnrollmentLeadResponse =
  AdminEnrollmentFunnelSuccessResponse<AdminEnrollmentLead>;

export type AdminEnrollmentLeadDeleteResponse =
  AdminEnrollmentFunnelSuccessResponse<AdminEnrollmentFunnelMutationResult>;

export type AdminEnrollmentFunnelStatsResponse =
  AdminEnrollmentFunnelSuccessResponse<AdminEnrollmentFunnelStats>;
