import {
  type AdminInvoiceStatus,
  type AdminInvoiceType,
  adminInvoiceStatuses,
  adminInvoiceTypes,
} from "./admin-invoices";
import {
  type AdminPaymentMethod,
  type AdminPaymentStatus,
  adminPaymentMethods,
  adminPaymentStatuses,
} from "./admin-payments";

export const parentFeeTypes = adminInvoiceTypes;
export const parentFeeStatuses = adminInvoiceStatuses;
export const parentFeePaymentMethods = adminPaymentMethods;
export const parentFeePaymentStatuses = adminPaymentStatuses;

export type ParentFeeType = AdminInvoiceType;
export type ParentFeeStatus = AdminInvoiceStatus;
export type ParentFeePaymentMethod = AdminPaymentMethod;
export type ParentFeePaymentStatus = AdminPaymentStatus;

export interface ParentFee {
  id: string;
  invoice_number: string;
  type: ParentFeeType;
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: ParentFeeStatus;
  due_date: string | null;
  description: string | null;
  paid_amount: number;
  balance_due: number;
  payment_count: number;
  last_payment_amount: number | null;
  last_payment_currency: string | null;
  last_payment_method: ParentFeePaymentMethod | null;
  last_payment_status: ParentFeePaymentStatus | null;
  last_payment_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentFeePayment {
  id: string;
  invoice_id: string | null;
  invoice_number: string | null;
  student_id: string;
  student_name: string | null;
  amount: number;
  currency: string;
  method: ParentFeePaymentMethod;
  status: ParentFeePaymentStatus;
  gateway_ref: string | null;
  provider: import("./payments").PaymentProviderId | null;
  provider_payment_id: string | null;
  refund_amount: number;
  refund_reason: string | null;
  refund_provider_id: string | null;
  checkout_url: string | null;
  processed_at: string | null;
  refunded_at: string | null;
  is_autopay: number;
  school_id: string;
  created_at: string;
  updated_at: string | null;
}

export interface ParentFeesListResponse {
  status: "success";
  data: ParentFee[];
}

export interface ParentFeePaymentsListResponse {
  status: "success";
  data: ParentFeePayment[];
}

export function getParentFeeBalance(fee: ParentFee): number {
  return Math.max(0, Number(fee.balance_due ?? fee.amount ?? 0));
}

export function getParentPaymentRecordedAt(payment: ParentFeePayment): string {
  return payment.processed_at ?? payment.created_at;
}
