import type {
  BillingInterval,
  BillingPlan,
  SubscriptionStatus,
} from "./billing";

export interface IndividualAccountRow {
  id: string;
  user_id: string;
  slug: string;
  display_name: string;
  plan: BillingPlan;
  status: "trial" | "active" | "suspended" | "cancelled";
  billing_email: string;
  timezone: string;
  country: string | null;
  created_at: string;
  updated_at: string;
}

export interface IndividualActivityRow {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface IndividualBillingEventRow {
  id: string;
  event_type: string;
  old_value: string | null;
  new_value: string | null;
  amount: number | null;
  currency: string;
  notes: string | null;
  created_at: string;
}

export interface IndividualUsageRow {
  documents: number;
  conversations: number;
  tickets: number;
  training_sources: number;
  notifications: number;
}

export interface IndividualBillingSubscriptionRow {
  id: string;
  provider_subscription_id: string;
  plan_id: BillingPlan | null;
  status: SubscriptionStatus;
  billing_interval: BillingInterval | null;
  currency: string | null;
  unit_amount: number | null;
  cancel_at_period_end: number;
  current_period_start: string | null;
  current_period_end: string | null;
  trial_ends_at: string | null;
  canceled_at: string | null;
}

export interface IndividualBillingPaymentMethodRow {
  id: string;
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  funding: string | null;
  country: string | null;
  type: string | null;
}

export interface IndividualBillingInvoiceRow {
  id: string;
  provider_invoice_id: string;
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
  created_at: string;
}

export interface IndividualBillingSummary {
  account: IndividualAccountRow;
  usage: IndividualUsageRow;
  history: IndividualBillingEventRow[];
  subscription:
    | (Omit<IndividualBillingSubscriptionRow, "cancel_at_period_end"> & {
        cancel_at_period_end: boolean;
      })
    | null;
  payment_method: IndividualBillingPaymentMethodRow | null;
  invoices: IndividualBillingInvoiceRow[];
}

export interface IndividualHelpArticleRow {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body_markdown: string;
  category: string;
  icon: string | null;
  sort_order: number;
  updated_at: string;
}

export interface IndividualHelpCategoryRow {
  category: string;
  article_count: number;
  updated_at: string | null;
}

export interface IndividualSubscriptionSnapshot {
  account: IndividualAccountRow;
  customer: {
    id: string;
    provider_customer_id: string;
    email: string | null;
    name: string | null;
  } | null;
  subscription: {
    id: string;
    provider_subscription_id: string;
    plan_id: BillingPlan | null;
    status: SubscriptionStatus;
    billing_interval: BillingInterval | null;
    currency: string | null;
    unit_amount: number | null;
    cancel_at_period_end: boolean;
    current_period_start: string | null;
    current_period_end: string | null;
    trial_ends_at: string | null;
    canceled_at: string | null;
  } | null;
  payment_method: {
    id: string;
    brand: string | null;
    last4: string | null;
    exp_month: number | null;
    exp_year: number | null;
    funding: string | null;
    country: string | null;
    type: string | null;
  } | null;
  invoices: IndividualBillingInvoiceRow[];
  portal_available: boolean;
  configuration_ready: boolean;
}
