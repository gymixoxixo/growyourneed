export interface AdminVisitorSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminVisitorStatuses = [
  "checked-in",
  "checked-out",
  "expected",
  "denied",
] as const;

export type AdminVisitorStatus = (typeof adminVisitorStatuses)[number];

export const adminVisitorPurposes = [
  "visit",
  "meeting",
  "delivery",
  "maintenance",
  "parent",
  "other",
] as const;

export type AdminVisitorPurpose = (typeof adminVisitorPurposes)[number];

export const adminVisitorIdTypes = [
  "passport",
  "drivers_license",
  "national_id",
] as const;

export type AdminVisitorIdType = (typeof adminVisitorIdTypes)[number];

export interface AdminVisitor {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  purpose: AdminVisitorPurpose;
  visiting_whom: string | null;
  id_type: AdminVisitorIdType | null;
  id_number: string | null;
  check_in: string;
  check_out: string | null;
  badge_number: string | null;
  vehicle_number: string | null;
  status: AdminVisitorStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminVisitorStats {
  total_today: number;
  currently_in: number;
  checked_out: number;
}

export interface AdminVisitorFilters {
  status?: AdminVisitorStatus;
  date?: string;
  purpose?: AdminVisitorPurpose;
}

export interface AdminVisitorCreatePayload {
  name: string;
  phone?: string;
  email?: string;
  purpose?: AdminVisitorPurpose;
  visiting_whom?: string;
  id_type?: AdminVisitorIdType;
  id_number?: string;
  badge_number?: string;
  vehicle_number?: string;
  notes?: string;
}

export interface AdminVisitorUpdatePayload
  extends Partial<Omit<AdminVisitorCreatePayload, "email" | "id_type">> {
  id: string;
  email?: string | null;
  id_type?: AdminVisitorIdType | null;
}

export interface AdminVisitorDeleteResult {
  id: string;
}

export type AdminVisitorListResponse =
  AdminVisitorSuccessResponse<AdminVisitor[]>;

export type AdminVisitorResponse = AdminVisitorSuccessResponse<AdminVisitor>;

export type AdminVisitorStatsResponse =
  AdminVisitorSuccessResponse<AdminVisitorStats>;

export type AdminVisitorDeleteResponse =
  AdminVisitorSuccessResponse<AdminVisitorDeleteResult>;
