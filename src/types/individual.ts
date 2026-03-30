export type TenantType = "school" | "individual";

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

export interface IndividualAccountSummary {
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

export interface IndividualActivityItem {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface IndividualOverviewData {
  account: IndividualAccountSummary;
  member_since: {
    created_at: string;
    days: number;
  };
  counts: {
    documents: number;
    open_tickets: number;
    unread_notifications: number;
    ai_conversations: number;
    training_sources: number;
  };
  recent_activity: IndividualActivityItem[];
}

export interface IndividualUsageSummary {
  documents: number;
  conversations: number;
  tickets: number;
  training_sources: number;
  notifications: number;
}

export interface IndividualBillingEvent {
  id: string;
  event_type: string;
  old_value: string | null;
  new_value: string | null;
  amount: number | null;
  currency: string;
  notes: string | null;
  created_at: string;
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

export interface IndividualCustomerSnapshot {
  id: string;
  provider_customer_id: string;
  email: string | null;
  name: string | null;
}

export interface IndividualSubscription {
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
}

export interface IndividualPaymentMethod {
  id?: string;
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  funding: string | null;
  country: string | null;
  type?: string | null;
}

export interface IndividualInvoice {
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

export interface IndividualBillingData {
  account: IndividualAccountSummary;
  usage: IndividualUsageSummary;
  history: IndividualBillingEvent[];
  subscription: IndividualSubscription | null;
  payment_method: IndividualPaymentMethod | null;
  invoices: IndividualInvoice[];
}

export interface IndividualBillingPlansResponse {
  current_plan: BillingPlan;
  plans: BillingPlanSummary[];
}

export interface IndividualSubscriptionSnapshot {
  account: IndividualAccountSummary;
  customer: IndividualCustomerSnapshot | null;
  subscription: IndividualSubscription | null;
  payment_method: IndividualPaymentMethod | null;
  invoices: IndividualInvoice[];
  portal_available: boolean;
  configuration_ready: boolean;
}

export interface CheckoutSessionRequest {
  price_id: string;
  success_path?: string;
  cancel_path?: string;
}

export interface CheckoutSessionResponse {
  id: string;
  url: string;
}

export interface BillingPortalSessionRequest {
  return_path?: string;
}

export interface BillingPortalSessionResponse {
  id: string;
  url: string;
}

export interface HelpArticle {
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

export const individualQueryKeys = {
  root: ["individual"] as const,
  overview: () => ["individual", "overview"] as const,
  billing: () => ["individual", "billing", "summary"] as const,
  billingPlans: () => ["individual", "billing", "plans"] as const,
  subscription: () => ["individual", "billing", "subscription"] as const,
  helpArticles: (filters?: { q?: string; category?: string }) =>
    ["individual", "help", "articles", filters ?? {}] as const,
  accountProfile: () => ["individual", "account", "profile"] as const,
  accountStats: () => ["individual", "account", "stats"] as const,
};
