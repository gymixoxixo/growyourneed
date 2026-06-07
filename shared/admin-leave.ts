export type AdminLeaveSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminLeaveTypes = [
  "sick",
  "vacation",
  "personal",
  "maternity",
  "other",
] as const;

export type AdminLeaveType = (typeof adminLeaveTypes)[number];

export const adminLeaveStatuses = [
  "pending",
  "approved",
  "rejected",
] as const;

export type AdminLeaveStatus = (typeof adminLeaveStatuses)[number];

export const adminLeaveDecisionStatuses = ["approved", "rejected"] as const;

export type AdminLeaveDecisionStatus =
  (typeof adminLeaveDecisionStatuses)[number];

export const adminLeaveSearchMaxLength = 100;
export const adminLeaveReasonMaxLength = 1000;

export interface AdminLeaveRequest {
  id: string;
  user_id: string;
  user_name: string | null;
  type: AdminLeaveType;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: AdminLeaveStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminLeaveFilters {
  status?: AdminLeaveStatus;
  type?: AdminLeaveType;
  user_id?: string;
  search?: string;
}

export interface AdminLeaveCreatePayload {
  type: AdminLeaveType;
  start_date: string;
  end_date: string;
  reason?: string;
}

export interface AdminLeaveUpdatePayload extends AdminLeaveCreatePayload {
  id: string;
}

export interface AdminLeaveStatusUpdatePayload {
  id: string;
  status: AdminLeaveDecisionStatus;
}

export type AdminLeaveListResponse = AdminLeaveSuccessResponse<
  AdminLeaveRequest[]
>;
export type AdminLeaveResponse = AdminLeaveSuccessResponse<AdminLeaveRequest>;
export type AdminLeaveDeleteResponse = AdminLeaveSuccessResponse<{ id: string }>;
