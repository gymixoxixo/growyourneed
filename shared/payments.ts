export const paymentProviderIds = ["stripe", "paypal", "stripe_ach"] as const;

export type PaymentProviderId = (typeof paymentProviderIds)[number];

export const isPaymentProviderId = (value: string): value is PaymentProviderId =>
  (paymentProviderIds as readonly string[]).includes(value);

export type PaymentProviderState = "ready" | "unavailable";

export type PaymentRail = "card" | "ach";

export type PaymentProviderEnvironment = "sandbox" | "live";

export interface PaymentProviderDescriptor {
  id: PaymentProviderId;
  label: string;
  rail: PaymentRail;
  configured: boolean;
  state: PaymentProviderState;
  environment: PaymentProviderEnvironment | null;
  message: string;
}

export interface PaymentProvidersResponse {
  status: "success";
  data: PaymentProviderDescriptor[];
}

export interface PaymentCheckoutRequest {
  provider: PaymentProviderId;
  success_path?: string;
  cancel_path?: string;
}

export interface PaymentCheckoutSession {
  id: string;
  provider: PaymentProviderId;
  payment_id: string;
  invoice_id: string;
  amount: number;
  currency: string;
  status: "pending";
  checkout_url: string;
  expires_at: string | null;
}

export interface PaymentCheckoutResponse {
  status: "success";
  data: PaymentCheckoutSession;
}

export interface PaymentStatusSnapshot {
  id: string;
  provider: PaymentProviderId | null;
  invoice_id: string | null;
  student_id: string;
  amount: number;
  currency: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  status: "pending" | "completed" | "failed" | "refunded";
  gateway_ref: string | null;
  provider_payment_id: string | null;
  refund_amount: number;
  refund_reason: string | null;
  refund_provider_id: string | null;
  checkout_url: string | null;
  processed_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface PaymentStatusResponse {
  status: "success";
  data: PaymentStatusSnapshot;
}

export interface PaymentWebhookReceipt {
  provider: PaymentProviderId;
  provider_event_id: string;
  event_type: string;
  processed: boolean;
}

export interface PaymentWebhookResponse {
  status: "success";
  data: PaymentWebhookReceipt;
}

export interface PaymentRefundRequest {
  payment_id: string;
  amount?: number;
  reason?: string;
}

export interface PaymentRefundReceipt {
  provider: PaymentProviderId | null;
  payment_id: string;
  provider_payment_id: string | null;
  provider_refund_id: string | null;
  amount: number;
  currency: string;
  status: "refunded";
  refunded_at: string;
}

export interface PaymentRefundResponse {
  status: "success";
  data: PaymentStatusSnapshot;
  refund: PaymentRefundReceipt;
}

export interface PaymentReconciliationRow {
  id: string;
  provider: PaymentProviderId | null;
  invoice_id: string | null;
  invoice_number: string | null;
  student_id: string;
  student_name: string | null;
  school_id: string;
  amount: number;
  currency: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  status: "pending" | "completed" | "failed" | "refunded";
  gateway_ref: string | null;
  refund_amount: number;
  refund_reason: string | null;
  refund_provider_id: string | null;
  processed_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface PaymentReconciliationResponse {
  status: "success";
  data: PaymentReconciliationRow[];
}
