export interface AdminHostelSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminHostelMutationResult {
  id: string;
}

export const adminHostelRoomTypes = [
  "single",
  "double",
  "shared",
  "dormitory",
] as const;

export type AdminHostelRoomType = (typeof adminHostelRoomTypes)[number];

export const adminHostelRoomGenders = ["male", "female", "any"] as const;

export type AdminHostelRoomGender = (typeof adminHostelRoomGenders)[number];

export const adminHostelRoomStatuses = [
  "available",
  "full",
  "maintenance",
  "closed",
] as const;

export type AdminHostelRoomStatus = (typeof adminHostelRoomStatuses)[number];

export const adminHostelAllocationStatuses = [
  "active",
  "vacated",
  "transferred",
] as const;

export type AdminHostelAllocationStatus =
  (typeof adminHostelAllocationStatuses)[number];

export const adminHostelMealPlans = [
  "full",
  "breakfast-only",
  "none",
] as const;

export type AdminHostelMealPlan = (typeof adminHostelMealPlans)[number];

export const adminHostelSearchMaxLength = 120;
export const adminHostelTextMaxLength = 160;

export interface AdminHostelRoom {
  id: string;
  building_name: string;
  room_number: string;
  floor: number;
  room_type: AdminHostelRoomType;
  capacity: number;
  occupied: number;
  gender: AdminHostelRoomGender | null;
  amenities: string | null;
  monthly_fee: number;
  status: AdminHostelRoomStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminHostelRoomFilters {
  building_name?: string;
  status?: AdminHostelRoomStatus;
  gender?: AdminHostelRoomGender;
  search?: string;
}

export interface AdminHostelRoomCreatePayload {
  building_name: string;
  room_number: string;
  floor?: number;
  room_type?: AdminHostelRoomType;
  capacity?: number;
  gender?: AdminHostelRoomGender;
  amenities?: string;
  monthly_fee?: number;
  status?: AdminHostelRoomStatus;
}

export interface AdminHostelRoomUpdatePayload
  extends Partial<AdminHostelRoomCreatePayload> {
  id: string;
}

export interface AdminHostelAllocation {
  id: string;
  room_id: string;
  student_id: string;
  bed_number: string | null;
  check_in: string;
  check_out: string | null;
  meal_plan: AdminHostelMealPlan;
  status: AdminHostelAllocationStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  building_name: string | null;
  room_number: string | null;
  student_name: string | null;
}

export interface AdminHostelAllocationFilters {
  room_id?: string;
  student_id?: string;
  status?: AdminHostelAllocationStatus;
}

export interface AdminHostelAllocationCreatePayload {
  room_id: string;
  student_id: string;
  bed_number?: string;
  check_in: string;
  meal_plan?: AdminHostelMealPlan;
}

export interface AdminHostelStats {
  total_rooms: number;
  total_beds: number;
  occupied_beds: number;
  active_allocations: number;
}

export type AdminHostelRoomListResponse =
  AdminHostelSuccessResponse<AdminHostelRoom[]>;

export type AdminHostelRoomResponse =
  AdminHostelSuccessResponse<AdminHostelRoom>;

export type AdminHostelRoomDeleteResponse =
  AdminHostelSuccessResponse<AdminHostelMutationResult>;

export type AdminHostelAllocationListResponse =
  AdminHostelSuccessResponse<AdminHostelAllocation[]>;

export type AdminHostelAllocationResponse =
  AdminHostelSuccessResponse<AdminHostelAllocation>;

export type AdminHostelStatsResponse =
  AdminHostelSuccessResponse<AdminHostelStats>;
