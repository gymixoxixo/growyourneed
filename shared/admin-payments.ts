export const adminPaymentMethods = [
  "card",
  "ach",
  "cash",
  "check",
  "other",
] as const;

export type AdminPaymentMethod = (typeof adminPaymentMethods)[number];

export const adminPaymentStatuses = [
  "pending",
  "completed",
  "failed",
  "refunded",
] as const;

export type AdminPaymentStatus = (typeof adminPaymentStatuses)[number];

export const adminPaymentDefaultCurrency = "USD";
export const adminPaymentCurrencyLength = 3;
export const adminPaymentGatewayRefMaxLength = 200;
export const adminPaymentMaxAmount = 1_000_000;

export interface AdminPaymentTransaction {
  id: string;
  invoice_id: string | null;
  invoice_number: string | null;
  student_id: string;
  student_name: string | null;
  amount: number;
  currency: string;
  method: AdminPaymentMethod;
  status: AdminPaymentStatus;
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  school_id: string;
  created_at: string;
}

export interface AdminPaymentSummary {
  total_collected: number;
  total_pending: number;
  completed_count: number;
  failed_count: number;
  total_transactions: number;
}

export interface AdminPaymentFilters {
  status?: AdminPaymentStatus;
  method?: AdminPaymentMethod;
  student_id?: string;
}

export interface AdminPaymentRecordPayload {
  student_id: string;
  invoice_id?: string;
  amount: number;
  currency?: string;
  method: AdminPaymentMethod;
  gateway_ref?: string;
  is_autopay?: boolean;
}

export interface AdminPaymentSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminPaymentListResponse = AdminPaymentSuccessResponse<
  AdminPaymentTransaction[]
>;

export type AdminPaymentTransactionResponse =
  AdminPaymentSuccessResponse<AdminPaymentTransaction>;

export type AdminPaymentSummaryResponse =
  AdminPaymentSuccessResponse<AdminPaymentSummary>;
