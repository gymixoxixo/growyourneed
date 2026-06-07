export interface SchoolGeneralSettings {
  school_name: string;
  contact_email: string;
  phone_number: string;
  address: string;
  academic_year: string;
}

export interface SchoolLocalizationSettings {
  timezone: string;
  date_format: string;
  currency: string;
  language: string;
}

export interface SchoolSystemSettingRow {
  key: string;
  value: string;
  school_id: string;
}

export interface SchoolSystemSettingInput {
  key: string;
  value: string;
}

export type SchoolSystemSettingsMap = Record<string, string>;

export interface SchoolSecuritySettings {
  session_timeout_minutes: number;
  min_password_length: number;
  require_uppercase: boolean;
  require_numbers: boolean;
}

export interface SchoolUserPreferences {
  notifications: boolean;
  compact_mode: boolean;
  theme: "light" | "dark" | "system";
}

export interface SchoolLoginHistoryEntry {
  id: string;
  user_id: string;
  action: string;
  details: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface SchoolSettingsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface SchoolSettingsStatusResponse {
  status: "success";
}

export type SchoolGeneralSettingsResponse =
  SchoolSettingsSuccessResponse<SchoolGeneralSettings>;

export type SchoolLocalizationSettingsResponse =
  SchoolSettingsSuccessResponse<SchoolLocalizationSettings>;

export type SchoolSystemSettingsResponse = SchoolSettingsSuccessResponse<
  SchoolSystemSettingRow[]
>;

export type SchoolSecuritySettingsResponse =
  SchoolSettingsSuccessResponse<SchoolSecuritySettings>;

export type SchoolUserPreferencesResponse =
  SchoolSettingsSuccessResponse<SchoolUserPreferences>;

export type SchoolLoginHistoryResponse = SchoolSettingsSuccessResponse<
  SchoolLoginHistoryEntry[]
>;
