export const adminActivityLogDefaultPage = 1;
export const adminActivityLogDefaultLimit = 50;
export const adminActivityLogMaxLimit = 100;
export const adminActivityLogRecentDefaultLimit = 10;
export const adminActivityLogRecentMaxLimit = 50;
export const adminActivityLogActionMaxLength = 120;
export const adminActivityLogEntityTypeMaxLength = 120;
export const adminActivityLogEntityIdMaxLength = 160;
export const adminActivityLogDetailsMaxLength = 4000;
export const adminActivityLogSearchMaxLength = 200;

export interface AdminActivityLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  ip_address: string | null;
  school_id: string;
  created_at: string;
  user_name: string | null;
}

export interface AdminActivityLogFilters {
  page?: number;
  limit?: number;
  action?: string;
  entity_type?: string;
  entity_id?: string;
  user_id?: string;
  search?: string;
}

export interface AdminActivityLogRecentFilters {
  limit?: number;
}

export interface AdminActivityLogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminActivityLogCreatePayload {
  action: string;
  entity_type?: string;
  entity_id?: string;
  details?: string;
}

export interface AdminActivityLogCreateResult {
  id: string;
  action: string;
}

export interface AdminActivityLogSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminActivityLogListResponse
  extends AdminActivityLogSuccessResponse<AdminActivityLog[]> {
  pagination: AdminActivityLogPagination;
}

export type AdminActivityLogRecentResponse =
  AdminActivityLogSuccessResponse<AdminActivityLog[]>;

export type AdminActivityLogCreateResponse =
  AdminActivityLogSuccessResponse<AdminActivityLogCreateResult>;
