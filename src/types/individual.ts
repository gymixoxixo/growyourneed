export type {
  AssistantFeedbackRating,
  IndividualAssistantAttachment,
  IndividualAssistantCitation,
  IndividualAssistantConfidence,
  IndividualAssistantFeedbackSummary,
  IndividualChatMessage,
  IndividualConversation,
  IndividualConversationExport,
  CreateIndividualSupportTicketPayload,
  IndividualHelpCategorySummary,
  IndividualKnowledgeEntity,
  IndividualKnowledgeGraph,
  IndividualKnowledgeRelation,
  IndividualKnowledgeStats,
  IndividualKnowledgeVaultData,
  IndividualKnowledgeVaultDocument,
  IndividualKnowledgeVaultEntity,
  IndividualKnowledgeVaultOverview,
  IndividualKnowledgeVaultSearch,
  IndividualKnowledgeVaultTrainingJob,
  IndividualKnowledgeVaultTrainingSource,
  IndividualSearchAnalyticsRecord,
  IndividualSearchAnalyticsSummary,
  IndividualSearchResultItem,
  IndividualSearchResultType,
  IndividualSupportCategory,
  IndividualSupportPriority,
  IndividualSupportTicket,
  IndividualSupportTicketListFilters,
  IndividualSupportTicketListResponse,
  IndividualTrainingJob,
  IndividualTrainingJobStartResult,
  IndividualTrainingJobStatus,
  IndividualTrainingSource,
  IndividualTrainingSourceStatus,
  IndividualTrainingSourceType,
  SupportTicketPagination,
  SupportTicketStatus,
  UpdateIndividualTrainingSourcePayload,
  UpdateIndividualSupportTicketPayload,
  UpdateIndividualSupportTicketStatusPayload,
  CreateIndividualTrainingSourcePayload,
} from "../../shared/individual";
export type {
  IndividualDigitalTwinData,
  IndividualTwinPrediction,
  IndividualTwinPredictionId,
  IndividualTwinPredictionUnit,
  IndividualTwinRecommendation,
  IndividualTwinRecommendationCategory,
  IndividualTwinRecommendationPriority,
  IndividualTwinScore,
  IndividualTwinScoreId,
  IndividualTwinScoreStatus,
  IndividualTwinSignals,
  IndividualTwinTimelineItem,
  IndividualTwinTodayItem,
} from "../../shared/individual-digital-twin";
export type {
  IndividualBookingAppData,
  IndividualFoodAppData,
  IndividualFooterAppId,
  IndividualFooterAppMetric,
  IndividualFooterAppPreference,
  IndividualFooterAppPreferenceInput,
  IndividualFooterAppProviderStatus,
  IndividualFooterChannelCard,
  IndividualFooterSavedItem,
  IndividualFooterSavedItemInput,
  IndividualFooterStatusRow,
  IndividualFooterVisualCard,
  IndividualMarketAppData,
  IndividualMediaAppData,
  IndividualReligionAppData,
  IndividualSportAppData,
  IndividualStudioAppData,
  IndividualWalletAppData,
} from "../../shared/individual-footer-apps";
export {
  assistantFeedbackRatings,
  individualFinanceImportCsvMaxLength,
  individualFinanceImportSourceNameMaxLength,
  individualFinanceImportTemplateCsv,
  individualHelpArticleCategoryMaxLength,
  individualHelpArticleQueryMaxLength,
  individualSearchQueryMaxLength,
  individualSearchResultTypes,
  individualSupportCategories,
  individualSupportPriorities,
  individualTrainingJobStatuses,
  individualTrainingSourceStatuses,
  individualTrainingSourceTypes,
  supportTicketStatuses,
} from "../../shared/individual";
export { individualFooterAppIds } from "../../shared/individual-footer-apps";
export {
  individualTwinPredictionIds,
  individualTwinPredictionUnits,
  individualTwinRecommendationCategories,
  individualTwinRecommendationPriorities,
  individualTwinScoreIds,
  individualTwinScoreStatuses,
} from "../../shared/individual-digital-twin";
import type { IndividualSupportTicketListFilters } from "../../shared/individual";
import type { NotificationItem } from "../../shared/notifications";
import type { SessionRegistryEntry } from "./platform";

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

export type IndividualFinanceInvoiceStatus =
  | "draft"
  | "sent"
  | "paid"
  | "cancelled";

export interface IndividualFinanceBillingAddress {
  company?: string | null;
  contact_name?: string | null;
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country?: string | null;
}

export interface IndividualFinanceTemplateConfig {
  placeholders: string[];
  tone?: "professional" | "friendly" | "direct";
  footer_note?: string | null;
  payment_instructions?: string | null;
  reply_to?: string | null;
  cta_label?: string | null;
}

export interface IndividualFinanceClient {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address_json: string;
  billing_address: IndividualFinanceBillingAddress;
  created_at: string;
  updated_at: string;
  invoice_count: number;
  total_billed: number;
  outstanding_total: number;
  last_invoice_at: string | null;
}

export type IndividualFinanceClientListView =
  | "all"
  | "attention"
  | "uninvoiced";

export type IndividualFinanceClientSortBy =
  | "updated_at"
  | "created_at"
  | "name"
  | "outstanding_total"
  | "total_billed"
  | "invoice_count";

export interface IndividualFinanceInvoice {
  id: string;
  invoice_number: string;
  client_id: string | null;
  client_name: string | null;
  status: IndividualFinanceInvoiceStatus;
  total_amount: number | null;
  currency: string;
  due_date: string | null;
  metadata_json: string;
  overdue: boolean;
  paid_amount: number;
  balance_due: number;
  payment_count: number;
  delivery_status: IndividualFinanceDeliveryStatus | null;
  last_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IndividualFinanceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_amount: number;
  tax_amount: number;
  line_total: number;
  created_at: string;
}

export interface IndividualFinanceTemplate {
  id: string;
  name: string;
  subject: string | null;
  body_html: string | null;
  template_json: string | null;
  config: IndividualFinanceTemplateConfig;
  created_at: string;
}

export type IndividualFinanceTemplatePreviewSource =
  | "selected_invoice"
  | "latest_invoice"
  | "account_only";

export interface IndividualFinanceTemplatePreviewRequest {
  template_id?: string | null;
  invoice_id?: string | null;
  subject?: string | null;
  body_html?: string | null;
  config?: IndividualFinanceTemplateConfig;
}

export interface IndividualFinanceTemplatePreviewContext {
  source: IndividualFinanceTemplatePreviewSource;
  account_name: string;
  billing_email: string;
  invoice_id: string | null;
  invoice_number: string | null;
  client_id: string | null;
  client_name: string | null;
  recipient_email: string | null;
}

export interface IndividualFinanceTemplatePreview {
  recipient_email: string;
  subject: string;
  body_html: string;
  text: string;
  template_id: string | null;
  context: IndividualFinanceTemplatePreviewContext;
}

export type IndividualFinancePaymentEntryType = "payment" | "refund";

export type IndividualFinanceDeliveryStatus = "recorded" | "sent" | "failed";

export interface IndividualFinancePayment {
  id: string;
  invoice_id: string;
  entry_type: IndividualFinancePaymentEntryType;
  amount: number;
  currency: string;
  payment_date: string;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export interface IndividualFinancePaymentInput {
  entry_type?: IndividualFinancePaymentEntryType;
  amount: number;
  payment_date?: string | null;
  reference?: string | null;
  note?: string | null;
}

export interface IndividualFinancePaymentPatch {
  entry_type?: IndividualFinancePaymentEntryType;
  amount?: number;
  payment_date?: string | null;
  reference?: string | null;
  note?: string | null;
}

export interface IndividualFinanceInvoiceDelivery {
  id: string;
  invoice_id: string;
  template_id: string | null;
  recipient_email: string;
  subject: string;
  body_html: string;
  status: IndividualFinanceDeliveryStatus;
  failure_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface IndividualFinanceImportRun {
  id: string;
  source_name: string | null;
  delimiter: string;
  mode: IndividualFinanceImportMode;
  total_rows: number;
  imported_count: number;
  updated_count: number;
  skipped_count: number;
  invalid_count: number;
  error_count: number;
  summary_json: string;
  created_at: string;
}

export type IndividualFinanceInvoiceListStatus =
  | "all"
  | IndividualFinanceInvoiceStatus
  | "overdue";

export type IndividualFinanceInvoiceSortBy =
  | "created_at"
  | "updated_at"
  | "due_date"
  | "total_amount"
  | "invoice_number"
  | "status";

export interface IndividualFinanceClientDetail extends IndividualFinanceClient {
  recent_invoices: IndividualFinanceInvoice[];
}

export interface IndividualFinanceInvoiceDetail
  extends IndividualFinanceInvoice {
  line_items: IndividualFinanceLineItem[];
  client: IndividualFinanceClient | null;
  template: IndividualFinanceTemplate | null;
  payments: IndividualFinancePayment[];
  deliveries: IndividualFinanceInvoiceDelivery[];
}

export interface IndividualFinanceClientInput {
  name: string;
  email?: string;
  phone?: string;
  billing_address_json?: string;
  billing_address?: IndividualFinanceBillingAddress;
}

export interface IndividualFinancePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IndividualFinanceClientListParams {
  search?: string;
  view?: IndividualFinanceClientListView;
  page?: number;
  limit?: number;
  sortBy?: IndividualFinanceClientSortBy;
  sortDir?: "asc" | "desc";
}

export interface IndividualFinanceClientListSummary {
  total_clients: number;
  total_invoices: number;
  total_billed: number;
  outstanding_total: number;
  attention_count: number;
  uninvoiced_count: number;
}

export interface IndividualFinanceInvoiceInput {
  client_id?: string | null;
  total_amount?: number | null;
  currency?: string;
  due_date?: string | null;
  status?: IndividualFinanceInvoiceStatus;
  metadata_json?: string;
}

export interface IndividualFinanceInvoicePatch {
  client_id?: string | null;
  status?: IndividualFinanceInvoiceStatus;
  currency?: string;
  due_date?: string | null;
  metadata_json?: string;
}

export interface IndividualFinanceInvoiceListParams {
  search?: string;
  status?: IndividualFinanceInvoiceListStatus;
  client_id?: string;
  page?: number;
  limit?: number;
  sortBy?: IndividualFinanceInvoiceSortBy;
  sortDir?: "asc" | "desc";
}

export interface IndividualFinanceInvoiceListSummary {
  total: number;
  draft: number;
  sent: number;
  paid: number;
  cancelled: number;
  overdue: number;
  outstanding_total: number;
  collected_total: number;
}

export interface IndividualFinanceLineItemInput {
  description: string;
  quantity?: number;
  unit_amount?: number;
  tax_amount?: number;
}

export interface IndividualFinanceTemplateInput {
  name: string;
  subject?: string | null;
  body_html?: string | null;
  template_json?: string | null;
  config?: IndividualFinanceTemplateConfig;
}

export type IndividualFinanceImportMode = "skip_existing" | "upsert";

export interface IndividualFinanceImportPreviewRow {
  index: number;
  raw: Record<string, string>;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address_json: string;
  errors: string[];
  action: "create" | "update" | "skip";
}

export interface IndividualFinanceImportPreview {
  headers: string[];
  rows: IndividualFinanceImportPreviewRow[];
  summary: {
    total_rows: number;
    valid_rows: number;
    invalid_rows: number;
    create_rows: number;
    update_rows: number;
    skip_rows: number;
  };
}

export interface IndividualFinanceImportCommitResult {
  total_rows: number;
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
  run: IndividualFinanceImportRun;
}

export interface IndividualFinanceSendInvoiceResult {
  invoice: IndividualFinanceInvoiceDetail;
  delivery: IndividualFinanceInvoiceDelivery;
  message: string;
}

export interface IndividualFinanceSendInvoicePayload {
  id: string;
  template_id?: string | null;
}

export interface IndividualFinanceRecordPaymentResult {
  invoice: IndividualFinanceInvoiceDetail;
  payment: IndividualFinancePayment;
  message: string;
}

export interface IndividualFinanceDeletePaymentResult {
  invoice: IndividualFinanceInvoiceDetail;
  message: string;
}

export interface IndividualFinanceMonthlyTrendPoint {
  month: string;
  month_label: string;
  invoiced_total: number;
  collected_total: number;
  invoice_count: number;
}

export interface IndividualFinanceStatusBreakdown {
  status: string;
  count: number;
  total_amount: number;
}

export interface IndividualFinanceTopClient {
  client_id: string;
  client_name: string;
  invoice_count: number;
  total_billed: number;
  outstanding_total: number;
  last_invoice_at: string | null;
}

export interface IndividualFinanceReportSummary {
  client_count: number;
  invoice_count: number;
  template_count: number;
  total_invoiced: number;
  total_collected: number;
  outstanding_total: number;
  overdue_total: number;
  average_invoice_value: number;
  paid_invoice_count: number;
  sent_invoice_count: number;
  draft_invoice_count: number;
}

export interface IndividualFinanceReportData {
  summary: IndividualFinanceReportSummary;
  status_breakdown: IndividualFinanceStatusBreakdown[];
  monthly_trend: IndividualFinanceMonthlyTrendPoint[];
  top_clients: IndividualFinanceTopClient[];
  recent_invoices: IndividualFinanceInvoice[];
}

export interface IndividualFinanceReportFilters {
  start_date?: string;
  end_date?: string;
  client_id?: string;
  status?: IndividualFinanceInvoiceListStatus;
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

export interface IndividualHelpArticleFilters {
  q?: string;
  category?: string;
}

export interface IndividualNotification extends NotificationItem {}

export interface IndividualSecuritySession extends SessionRegistryEntry {}

export const individualQueryKeys = {
  root: ["individual"] as const,
  overview: () => ["individual", "overview"] as const,
  digitalTwin: () => ["individual", "digital-twin"] as const,
  billing: () => ["individual", "billing", "summary"] as const,
  billingPlans: () => ["individual", "billing", "plans"] as const,
  subscription: () => ["individual", "billing", "subscription"] as const,
  helpArticles: (filters?: IndividualHelpArticleFilters) =>
    ["individual", "help", "articles", filters ?? {}] as const,
  helpArticle: (slug: string | null) =>
    ["individual", "help", "articles", "detail", slug] as const,
  helpCategories: () => ["individual", "help", "categories"] as const,
  accountProfile: () => ["individual", "account", "profile"] as const,
  accountStats: () => ["individual", "account", "stats"] as const,
  assistantConversations: () => ["individual", "assistant", "conversations"] as const,
  assistantMessages: (conversationId: string | null) =>
    ["individual", "assistant", "messages", conversationId] as const,
  assistantFeedbackSummary: () =>
    ["individual", "assistant", "feedback", "summary"] as const,
  assistantEntities: () => ["individual", "assistant", "entities"] as const,
  assistantGraph: () => ["individual", "assistant", "graph"] as const,
  assistantAnalytics: () =>
    ["individual", "assistant", "analytics"] as const,
  trainingSources: () => ["individual", "assistant", "training", "sources"] as const,
  trainingJobs: () => ["individual", "assistant", "training", "jobs"] as const,
  trainingJob: (jobId: string | null) =>
    ["individual", "assistant", "training", "jobs", jobId] as const,
  knowledgeStats: () => ["individual", "assistant", "knowledge", "stats"] as const,
  documentsRoot: () => ["individual", "documents"] as const,
  libraryDocuments: () => ["individual", "documents", "library"] as const,
  knowledgeDocuments: () => ["individual", "documents", "knowledge"] as const,
  knowledgeVault: () => ["individual", "documents", "knowledge-vault"] as const,
  supportTickets: (filters?: IndividualSupportTicketListFilters) =>
    ["individual", "support", "tickets", filters ?? {}] as const,
  supportTicket: (ticketId: string | null) =>
    ["individual", "support", "tickets", "detail", ticketId] as const,
  notifications: () => ["individual", "notifications"] as const,
  securitySessions: () => ["individual", "security", "sessions"] as const,
  searchRoot: () => ["individual", "search"] as const,
  search: (query: string) => ["individual", "search", query] as const,
  financeClientsRoot: () => ["individual", "finance", "clients"] as const,
  financeClients: (filters?: IndividualFinanceClientListParams) =>
    ["individual", "finance", "clients", filters ?? {}] as const,
  financeClient: (clientId: string | null) =>
    ["individual", "finance", "clients", clientId] as const,
  financeInvoicesRoot: () => ["individual", "finance", "invoices"] as const,
  financeInvoices: (filters?: IndividualFinanceInvoiceListParams) =>
    ["individual", "finance", "invoices", filters ?? {}] as const,
  financeInvoice: (invoiceId: string | null) =>
    ["individual", "finance", "invoices", invoiceId] as const,
  financeTemplates: () => ["individual", "finance", "templates"] as const,
  financeTemplatePreview: (
    payload: IndividualFinanceTemplatePreviewRequest,
  ) => ["individual", "finance", "templates", "preview", payload] as const,
  financeImportHistory: () => ["individual", "finance", "import-history"] as const,
  financeReportsRoot: () => ["individual", "finance", "reports"] as const,
  financeReports: (filters?: IndividualFinanceReportFilters) =>
    ["individual", "finance", "reports", filters ?? {}] as const,
  footerApp: (appId: import("../../shared/individual-footer-apps").IndividualFooterAppId) =>
    ["individual", "footer-apps", appId] as const,
  footerAppPreference: (
    appId: import("../../shared/individual-footer-apps").IndividualFooterAppId,
  ) => ["individual", "footer-apps", appId, "preference"] as const,
};
