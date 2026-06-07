export interface AdminAssetsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminAssetDeleteResult {
  id: string;
}

export const adminAssetCategories = [
  "laptop",
  "projector",
  "tablet",
  "printer",
  "camera",
  "monitor",
  "other",
] as const;

export type AdminAssetCategory = (typeof adminAssetCategories)[number];

export const adminAssetConditions = [
  "new",
  "good",
  "fair",
  "poor",
  "damaged",
  "retired",
] as const;

export type AdminAssetCondition = (typeof adminAssetConditions)[number];

export const adminAssetStatuses = [
  "available",
  "assigned",
  "maintenance",
  "retired",
  "lost",
] as const;

export type AdminAssetStatus = (typeof adminAssetStatuses)[number];

export const adminAssetTextMaxLength = 255;
export const adminAssetNotesMaxLength = 1000;

export interface AdminAsset {
  id: string;
  name: string;
  asset_tag: string | null;
  category: AdminAssetCategory;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_cost: number | null;
  warranty_expiry: string | null;
  condition: AdminAssetCondition;
  assigned_to: string | null;
  assigned_to_name: string | null;
  location: string | null;
  status: AdminAssetStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAssetCategoryCount {
  category: AdminAssetCategory;
  count: number;
}

export interface AdminAssetStats {
  total: number;
  assigned: number;
  available: number;
  maintenance: number;
  retired: number;
  lost: number;
  total_value: number;
  by_category: AdminAssetCategoryCount[];
}

export interface AdminAssetFilters {
  category?: AdminAssetCategory;
  status?: AdminAssetStatus;
  condition?: AdminAssetCondition;
  search?: string;
}

export interface AdminAssetCreatePayload {
  name: string;
  asset_tag?: string;
  category: AdminAssetCategory;
  brand?: string;
  model?: string;
  serial_number?: string;
  purchase_date?: string;
  purchase_cost?: number;
  warranty_expiry?: string;
  condition?: AdminAssetCondition;
  location?: string;
  status?: AdminAssetStatus;
  notes?: string;
}

export interface AdminAssetUpdatePayload
  extends Partial<AdminAssetCreatePayload> {
  id: string;
}

export interface AdminAssetAssignPayload {
  id: string;
  assigned_to: string;
  assigned_to_name: string;
  location?: string;
}

export type AdminAssetListResponse = AdminAssetsSuccessResponse<AdminAsset[]>;
export type AdminAssetResponse = AdminAssetsSuccessResponse<AdminAsset>;
export type AdminAssetStatsResponse = AdminAssetsSuccessResponse<AdminAssetStats>;
export type AdminAssetDeleteResponse =
  AdminAssetsSuccessResponse<AdminAssetDeleteResult>;
