export const accountProfileRoles = [
  "provider",
  "admin",
  "teacher",
  "parent",
  "student",
  "staff",
  "individual",
] as const;

export type AccountProfileRole = (typeof accountProfileRoles)[number];

export interface AccountProfile {
  id: string;
  email: string;
  name: string;
  role: AccountProfileRole;
  phone: string | null;
  avatar_url: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  is_super_admin: number;
  email_verified: number;
  created_at: string;
  updated_at: string;
}

export interface AccountProfileStats {
  sessions: number;
  completion_rate: number;
  documents: number;
  days_active: number;
}

export interface AccountProfileUpdatePayload {
  name?: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface AvatarUploadResult {
  id: string;
  url: string;
}

export interface AccountProfileSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AccountProfileResponse = AccountProfileSuccessResponse<AccountProfile>;

export type AccountProfileStatsResponse = AccountProfileSuccessResponse<AccountProfileStats>;

export type AvatarUploadResponse = AccountProfileSuccessResponse<AvatarUploadResult>;
