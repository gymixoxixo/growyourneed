export type AdminApprovalSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminApprovalTypes = ["leave", "application"] as const;

export type AdminApprovalType = (typeof adminApprovalTypes)[number];

export const adminApprovalStatuses = [
  "pending",
  "approved",
  "rejected",
] as const;

export type AdminApprovalStatus = (typeof adminApprovalStatuses)[number];

export const adminApprovalDecisions = ["approved", "rejected"] as const;

export type AdminApprovalDecision = (typeof adminApprovalDecisions)[number];

export type AdminApprovalListFilters = {
  status?: AdminApprovalStatus;
  type?: AdminApprovalType;
};

export type AdminApprovalBase = {
  id: string;
  entity_id: string;
  type: AdminApprovalType;
  status: AdminApprovalStatus;
  source_status: string;
  requested_by: string;
  requested_by_name: string | null;
  decided_by: string | null;
  reason: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminLeaveApproval = AdminApprovalBase & {
  type: "leave";
  leave_type: string;
  start_date: string;
  end_date: string;
};

export type AdminApplicationApproval = AdminApprovalBase & {
  type: "application";
  student_name: string;
  parent_name: string;
  email: string;
  phone: string | null;
  grade_applying_for: string | null;
  notes: string | null;
};

export type AdminApproval = AdminLeaveApproval | AdminApplicationApproval;

export type AdminApprovalActionPayload = {
  type: AdminApprovalType;
  id: string;
  decision: AdminApprovalDecision;
  reason?: string;
};

export type AdminApprovalListResponse =
  AdminApprovalSuccessResponse<AdminApproval[]>;

export type AdminApprovalResponse = AdminApprovalSuccessResponse<AdminApproval>;
