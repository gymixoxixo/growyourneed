export const adminCredentialTextMaxLength = 255;
export const adminCredentialDescriptionMaxLength = 500;
export const adminCredentialContentMaxLength = 5000;
export const adminCredentialSearchMaxLength = 120;

export const adminCertificateStatuses = ["active", "revoked", "expired"] as const;
export type AdminCertificateStatus = (typeof adminCertificateStatuses)[number];

export const adminCertificateTemplateTypes = [
  "completion",
  "achievement",
  "participation",
  "honor",
  "graduation",
  "merit",
  "award",
] as const;
export type AdminCertificateTemplateType =
  (typeof adminCertificateTemplateTypes)[number];

export interface AdminCredentialSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminCredentialDeleteResult {
  id: string;
}

export interface AdminBadge {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  criteria: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminBadgeFilters {
  search?: string;
}

export interface AdminBadgeCreatePayload {
  name: string;
  description?: string;
  icon?: string;
  criteria?: string;
}

export interface AdminBadgeUpdatePayload
  extends Partial<AdminBadgeCreatePayload> {
  id: string;
}

export interface AdminBadgeAward {
  id: string;
  badge_id: string;
  student_id: string;
  awarded_by: string;
  note: string | null;
  school_id: string;
  created_at: string;
  badge_name: string;
  student_name: string;
}

export interface AdminBadgeLeaderboardEntry {
  student_id: string;
  student_name: string;
  badge_count: number;
}

export interface AdminBadgeAwardPayload {
  badgeId: string;
  student_id: string;
  note?: string;
}

export interface AdminBadgeAwardResult {
  id: string;
}

export interface AdminCertificate {
  id: string;
  student_id: string;
  student_name: string | null;
  title: string;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  status: AdminCertificateStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminCertificateFilters {
  student_id?: string;
  type?: string;
  status?: AdminCertificateStatus;
}

export interface AdminCertificateCreatePayload {
  student_id: string;
  title: string;
  type?: string;
  issue_date: string;
  expiry_date?: string;
  status?: AdminCertificateStatus;
}

export interface AdminCertificateUpdatePayload
  extends Partial<AdminCertificateCreatePayload> {
  id: string;
}

export interface AdminCertificateTemplate {
  id: string;
  name: string;
  type: AdminCertificateTemplateType;
  description: string | null;
  content: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminCertificateTemplateCreatePayload {
  name: string;
  type?: AdminCertificateTemplateType;
  description?: string;
  content?: string;
}

export interface AdminCertificateTemplateUpdatePayload
  extends Partial<AdminCertificateTemplateCreatePayload> {
  id: string;
}

export interface AdminVerifiedCertificate extends AdminCertificate {
  verified: boolean;
}

export interface AdminCertificateVerificationResult {
  certificate_id: string;
  student_name: string | null;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  verified: boolean;
  verification_status: "valid" | "expired_or_revoked";
}

export type AdminBadgeListResponse =
  AdminCredentialSuccessResponse<AdminBadge[]>;
export type AdminBadgeResponse = AdminCredentialSuccessResponse<AdminBadge>;
export type AdminBadgeDeleteResponse =
  AdminCredentialSuccessResponse<AdminCredentialDeleteResult>;
export type AdminBadgeAwardListResponse =
  AdminCredentialSuccessResponse<AdminBadgeAward[]>;
export type AdminBadgeAwardResponse =
  AdminCredentialSuccessResponse<AdminBadgeAwardResult>;
export type AdminBadgeLeaderboardResponse =
  AdminCredentialSuccessResponse<AdminBadgeLeaderboardEntry[]>;

export type AdminCertificateListResponse =
  AdminCredentialSuccessResponse<AdminCertificate[]>;
export type AdminCertificateResponse =
  AdminCredentialSuccessResponse<AdminCertificate>;
export type AdminCertificateDeleteResponse =
  AdminCredentialSuccessResponse<AdminCredentialDeleteResult>;
export type AdminCertificateTemplateListResponse =
  AdminCredentialSuccessResponse<AdminCertificateTemplate[]>;
export type AdminCertificateTemplateResponse =
  AdminCredentialSuccessResponse<AdminCertificateTemplate>;
export type AdminCertificateTemplateDeleteResponse =
  AdminCredentialSuccessResponse<AdminCredentialDeleteResult>;
export type AdminVerifiedCertificateListResponse =
  AdminCredentialSuccessResponse<AdminVerifiedCertificate[]>;
export type AdminCertificateVerificationResponse =
  AdminCredentialSuccessResponse<AdminCertificateVerificationResult>;
