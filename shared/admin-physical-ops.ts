export interface AdminPhysicalOpsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminPhysicalOpsDeleteResult {
  id: string;
}

export const adminInventoryStatuses = [
  "in-stock",
  "low-stock",
  "out-of-stock",
] as const;

export type AdminInventoryStatus = (typeof adminInventoryStatuses)[number];

export const adminFacilityStatuses = [
  "available",
  "maintenance",
  "occupied",
  "reserved",
] as const;

export type AdminFacilityStatus = (typeof adminFacilityStatuses)[number];

export const adminBuildingTypes = [
  "academic",
  "administrative",
  "residential",
  "sports",
  "library",
  "laboratory",
  "auditorium",
  "cafeteria",
  "other",
] as const;

export type AdminBuildingType = (typeof adminBuildingTypes)[number];

export const adminBuildingStatuses = [
  "active",
  "under_construction",
  "renovation",
  "decommissioned",
] as const;

export type AdminBuildingStatus = (typeof adminBuildingStatuses)[number];

export interface AdminInventoryItem {
  id: string;
  item_name: string;
  category: string | null;
  quantity: number;
  minimum_quantity: number;
  unit: string | null;
  location: string | null;
  status: AdminInventoryStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminInventoryFilters {
  category?: string;
  status?: AdminInventoryStatus;
  search?: string;
}

export interface AdminInventoryCreatePayload {
  item_name: string;
  category?: string;
  quantity?: number;
  minimum_quantity?: number;
  unit?: string;
  location?: string;
  status?: AdminInventoryStatus;
}

export interface AdminInventoryUpdatePayload
  extends Partial<AdminInventoryCreatePayload> {
  id: string;
}

export type AdminInventoryListResponse =
  AdminPhysicalOpsSuccessResponse<AdminInventoryItem[]>;

export type AdminInventoryItemResponse =
  AdminPhysicalOpsSuccessResponse<AdminInventoryItem>;

export type AdminInventoryDeleteResponse =
  AdminPhysicalOpsSuccessResponse<AdminPhysicalOpsDeleteResult>;

export interface AdminBuilding {
  id: string;
  name: string;
  code: string | null;
  address: string | null;
  floors: number | null;
  year_built: number | null;
  area_sqft: number | null;
  building_type: AdminBuildingType | null;
  status: AdminBuildingStatus;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  description: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminBuildingFilters {
  building_type?: AdminBuildingType;
  status?: AdminBuildingStatus;
}

export interface AdminBuildingCreatePayload {
  name: string;
  code?: string;
  address?: string;
  floors?: number;
  year_built?: number;
  area_sqft?: number;
  building_type?: AdminBuildingType;
  status?: AdminBuildingStatus;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  description?: string;
}

export interface AdminBuildingUpdatePayload
  extends Partial<AdminBuildingCreatePayload> {
  id: string;
}

export type AdminBuildingListResponse =
  AdminPhysicalOpsSuccessResponse<AdminBuilding[]>;

export type AdminBuildingResponse =
  AdminPhysicalOpsSuccessResponse<AdminBuilding>;

export type AdminBuildingDeleteResponse =
  AdminPhysicalOpsSuccessResponse<AdminPhysicalOpsDeleteResult>;

export interface AdminFacility {
  id: string;
  name: string;
  type: string | null;
  capacity: number | null;
  location: string | null;
  status: AdminFacilityStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminFacilityFilters {
  type?: string;
  status?: AdminFacilityStatus;
}

export interface AdminFacilityCreatePayload {
  name: string;
  type?: string;
  capacity?: number;
  location?: string;
  status?: AdminFacilityStatus;
}

export interface AdminFacilityUpdatePayload
  extends Partial<AdminFacilityCreatePayload> {
  id: string;
}

export type AdminFacilityListResponse =
  AdminPhysicalOpsSuccessResponse<AdminFacility[]>;

export type AdminFacilityResponse =
  AdminPhysicalOpsSuccessResponse<AdminFacility>;

export type AdminFacilityDeleteResponse =
  AdminPhysicalOpsSuccessResponse<AdminPhysicalOpsDeleteResult>;

export type AdminFacilityDetailItem =
  | (AdminBuilding & { _type: "building" })
  | (AdminFacility & { _type: "space" });
