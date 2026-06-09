export interface AdminStandardsConfigSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminStandardsConfigMutationResult {
  id: string;
}

export const adminStandardsConfigNameMaxLength = 160;
export const adminStandardsConfigDescriptionMaxLength = 1000;
export const adminStandardsConfigLevelLabelMaxLength = 80;
export const adminStandardsConfigLevelColorMaxLength = 32;

export interface AdminGradingLevel {
  label: string;
  min_score: number;
  max_score: number;
  color?: string;
}

export const adminDefaultGradingLevels = [
  { label: "A", min_score: 90, max_score: 100, color: "#16a34a" },
  { label: "B", min_score: 80, max_score: 89, color: "#2563eb" },
  { label: "C", min_score: 70, max_score: 79, color: "#ca8a04" },
  { label: "D", min_score: 60, max_score: 69, color: "#ea580c" },
  { label: "F", min_score: 0, max_score: 59, color: "#dc2626" },
] as const satisfies readonly AdminGradingLevel[];

export interface AdminGradingStandardsConfig {
  id: string;
  name: string;
  levels_json: string;
  description: string | null;
  is_default: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminGradingStandardsConfigCreatePayload {
  name: string;
  levels: AdminGradingLevel[];
  description?: string;
  is_default?: boolean;
}

export interface AdminGradingStandardsConfigUpdatePayload
  extends Partial<AdminGradingStandardsConfigCreatePayload> {
  id: string;
}

export type AdminGradingStandardsConfigListResponse = AdminStandardsConfigSuccessResponse<
  AdminGradingStandardsConfig[]
>;

export type AdminGradingStandardsConfigResponse =
  AdminStandardsConfigSuccessResponse<AdminGradingStandardsConfig>;

export type AdminGradingStandardsConfigDeleteResponse =
  AdminStandardsConfigSuccessResponse<AdminStandardsConfigMutationResult>;
