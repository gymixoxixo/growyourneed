import type { PaymentProviderId } from "../../shared/payments";

export type BillingPlan = "starter" | "professional" | "enterprise";
export type BillingInterval = "monthly" | "annual";
export type SubscriptionStatus =
  | "incomplete"
  | "incomplete_expired"
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "paused";

export interface BillingPlanRow {
  id: BillingPlan;
  name: string;
  description: string | null;
  tagline: string | null;
  accent: string | null;
  features_json: string | null;
  position: number;
  is_active: number;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface BillingPlanPriceRow {
  id: string;
  plan_id: BillingPlan;
  billing_interval: BillingInterval;
  currency: string;
  amount: number;
  stripe_price_id: string | null;
  is_active: number;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface BillingCustomerRow {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  provider: PaymentProviderId;
  provider_customer_id: string;
  email: string | null;
  name: string | null;
  default_payment_method_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingSubscriptionRow {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  customer_id: string | null;
  provider: PaymentProviderId;
  provider_subscription_id: string;
  provider_customer_id: string;
  plan_id: BillingPlan | null;
  price_id: string | null;
  status: SubscriptionStatus;
  billing_interval: BillingInterval | null;
  currency: string | null;
  unit_amount: number | null;
  cancel_at_period_end: number;
  current_period_start: string | null;
  current_period_end: string | null;
  trial_ends_at: string | null;
  canceled_at: string | null;
  provider_payload: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingInvoiceRow {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  customer_id: string | null;
  subscription_id: string | null;
  provider: PaymentProviderId;
  provider_invoice_id: string;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  status: string;
  currency: string | null;
  amount_due: number | null;
  amount_paid: number | null;
  amount_remaining: number | null;
  hosted_invoice_url: string | null;
  invoice_pdf: string | null;
  billing_reason: string | null;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  paid_at: string | null;
  provider_payload: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingPaymentMethodRow {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  customer_id: string | null;
  provider: PaymentProviderId;
  provider_payment_method_id: string;
  provider_customer_id: string | null;
  type: string | null;
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  funding: string | null;
  country: string | null;
  is_default: number;
  provider_payload: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingWebhookEventRow {
  id: string;
  provider: PaymentProviderId;
  provider_event_id: string;
  school_id: string | null;
  individual_account_id: string | null;
  event_type: string;
  signature: string | null;
  payload: string;
  processed: number;
  received_at: string;
  processed_at: string | null;
  error_message: string | null;
}

export interface BillingPlanPriceSummary {
  id: string;
  interval: BillingInterval;
  currency: string;
  amount: number;
  stripe_price_id: string | null;
  is_default: boolean;
  is_configured: boolean;
}

export interface BillingPlanSummary {
  id: BillingPlan;
  name: string;
  description: string | null;
  tagline: string | null;
  accent: string | null;
  features: string[];
  is_default: boolean;
  prices: BillingPlanPriceSummary[];
}
