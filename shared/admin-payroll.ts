export type AdminPayrollSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminPayrollStatuses = ["paid", "pending", "cancelled"] as const;

export type AdminPayrollStatus = (typeof adminPayrollStatuses)[number];

export const adminPayrollPayPeriodMaxLength = 50;
export const adminPayrollSearchMaxLength = 100;

export interface AdminPayrollRecord {
  id: string;
  user_id: string;
  employee_name: string | null;
  employee_email: string | null;
  amount: number;
  status: AdminPayrollStatus;
  pay_period: string;
  pay_date: string | null;
  deductions: number;
  net_amount: number | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminPayrollFilters {
  status?: AdminPayrollStatus;
  pay_period?: string;
  user_id?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminPayrollPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminPayrollCreatePayload {
  user_id: string;
  amount: number;
  status?: AdminPayrollStatus;
  pay_period: string;
  pay_date?: string;
  deductions?: number;
}

export interface AdminPayrollUpdatePayload
  extends Partial<AdminPayrollCreatePayload> {
  id: string;
}

export type AdminPayrollListResponse = AdminPayrollSuccessResponse<
  AdminPayrollRecord[]
> & {
  pagination: AdminPayrollPagination;
};

export type AdminPayrollResponse =
  AdminPayrollSuccessResponse<AdminPayrollRecord>;

export type AdminPayrollDeleteResponse = AdminPayrollSuccessResponse<{
  id: string;
}>;
