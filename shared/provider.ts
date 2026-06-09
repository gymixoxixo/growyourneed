export const providerBillingPlans = ["starter", "professional", "enterprise"] as const;
export type ProviderBillingPlan = (typeof providerBillingPlans)[number];
export const providerLifecycleStatuses = ["trial", "active", "suspended", "cancelled"] as const;
export type ProviderLifecycleStatus = (typeof providerLifecycleStatuses)[number];
export type ProviderBroadcastAudience = "schools" | "individuals" | "all";
export type ProviderBroadcastType = "info" | "warning" | "success" | "error";
export const providerTicketStatuses = ["open", "in-progress", "resolved", "closed"] as const;
export type ProviderTicketStatus = (typeof providerTicketStatuses)[number];
export const providerTicketPriorities = ["Low", "Medium", "High", "Urgent"] as const;
export type ProviderTicketPriority = (typeof providerTicketPriorities)[number];
export type ProviderIntegrationKey =
  | "jwt"
  | "database"
  | "redis"
  | "storage"
  | "smtp"
  | "stripe"
  | "livekit"
  | "analytics"
  | "google_oauth"
  | "microsoft_oauth"
  | "gemini"
  | "ollama"
  | "sentry"
  | "webhooks";
export type ProviderIntegrationState = "healthy" | "degraded" | "missing" | "error" | "unsupported";
export type ProviderIntegrationCheckMode = "live" | "configuration";
export const providerAlertSeverities = ["info", "warning", "danger"] as const;
export type ProviderAlertSeverity = (typeof providerAlertSeverities)[number];
export const PROVIDER_ACTIVITY_ENTITY_FILTERS = [
  "SCHOOL",
  "INDIVIDUAL_ACCOUNT",
  "USER",
  "SUPPORT_TICKET",
  "PROVIDER_BROADCAST",
  "PROVIDER_MARKETPLACE_MODULE",
  "PROVIDER_SETTINGS",
  "TRANSPORTATION",
] as const;
export type ProviderActivityEntityFilter = (typeof PROVIDER_ACTIVITY_ENTITY_FILTERS)[number];

export function isProviderActivityEntityFilter(
  value: string,
): value is ProviderActivityEntityFilter {
  return PROVIDER_ACTIVITY_ENTITY_FILTERS.some((item) => item === value);
}

export interface ProviderTheme {
  primary: string;
  primaryGlow: string;
  pageBg: string;
  headerBg: string;
  sidebarBg: string;
  sidebarAccent: string;
  text: string;
  textMuted: string;
  border: string;
  glassBorder: string;
  glassShadow: string;
  subnavBg: string;
  subnavText: string;
  footerBg: string;
  footerText: string;
  radius: number;
  accent: string;
  chrome: string;
}

export interface ProviderOverviewStats {
  totalSchools: number;
  activeSchools: number;
  trialSchools: number;
  totalIndividuals: number;
  activeIndividuals: number;
  totalUsers: number;
  totalProviders: number;
  totalStudents: number;
  schoolRevenue: number;
  individualRevenue: number;
  monthlyRevenue: number;
  newSchoolsThisMonth: number;
  newIndividualsThisMonth: number;
  inquiriesThisMonth: number;
  applicationsThisMonth: number;
  unresolvedTickets: number;
  overdueInvoices: number;
  totalRevenue: number;
  alerts: ProviderAlert[];
}

export const providerOwnerActionTones = ["info", "warning", "danger"] as const;
export type ProviderOwnerActionTone = (typeof providerOwnerActionTones)[number];
export const providerOwnerActionKeys = [
  "readiness_blockers",
  "integration_gaps",
  "support_sla",
  "overdue_invoices",
  "compliance_missing",
  "trial_pressure",
  "clinic_visibility_gap",
  "transport_gps_gap",
  "security_failed_logins",
] as const;
export type ProviderOwnerActionKey = (typeof providerOwnerActionKeys)[number];
export const providerReadinessStatuses = ["ready", "degraded"] as const;
export type ProviderReadinessStatus = (typeof providerReadinessStatuses)[number];

export interface ProviderOwnerActionItem {
  key: ProviderOwnerActionKey;
  tone: ProviderOwnerActionTone;
  value: number;
  amount?: number;
  href: string;
}

export interface ProviderOwnerCommandCenter {
  generated_at: string;
  portfolio: {
    total_schools: number;
    active_schools: number;
    trial_schools: number;
    total_individuals: number;
    active_individuals: number;
    total_users: number;
    total_students: number;
  };
  revenue: {
    lifetime: number;
    this_month: number;
    pending: number;
    overdue_count: number;
    school_revenue: number;
    individual_revenue: number;
  };
  growth: {
    inquiries: number;
    applications: number;
    accepted_applications: number;
    active_enrollments: number;
    schools_created: number;
    individual_registrations: number;
  };
  support: {
    open: number;
    in_progress: number;
    unassigned: number;
    sla_breached: number;
    due_within_24_hours: number;
    average_first_response_hours: number;
    average_resolution_hours: number;
  };
  compliance: {
    current_year: string;
    expected_reports_this_year: number;
    submitted_reports: number;
    pending_reports: number;
    error_reports: number;
    missing_reports: number;
  };
  presence: {
    total_countries: number;
    top_country: string | null;
    countries: Array<{
      country: string;
      school_count: number;
      individual_count: number;
      total_accounts: number;
    }>;
  };
  operations: {
    medical_records: number;
    clinic_visit_records: number;
    recent_clinic_visits: number;
    transport_routes: number;
    active_transport_routes: number;
    live_transport_routes: number;
    transport_assignments: number;
    transport_live_coverage_rate: number;
  };
  security: {
    active_sessions: number;
    revoked_sessions: number;
    expired_sessions: number;
    logins_24h: number;
    failed_logins_24h: number;
  };
  readiness: {
    status: ProviderReadinessStatus;
    blockers: number;
    warnings: number;
    configured_integrations: number;
    healthy_integrations: number;
    degraded_integrations: number;
    missing_integrations: number;
    webhook_success_rate: number;
  };
  adoption: {
    enabled_modules: number;
    average_module_adoption_rate: number;
    top_modules: Array<{
      key: string;
      label: string;
      enabled_count: number;
      adoption_rate: number;
    }>;
  };
  top_schools: ProviderAnalyticsOverview["topSchools"];
  action_items: ProviderOwnerActionItem[];
}

export interface ProviderAlert {
  severity: ProviderAlertSeverity;
  title: string;
  value: number;
  amount?: number;
  href: string;
  description: string;
}

export interface ProviderActivityFilters {
  q?: string;
  entity_type?: ProviderActivityEntityFilter;
  limit?: number;
  page?: number;
}

export interface ProviderActivityItem {
  id: string;
  action: string;
  entity_type?: string | null;
  entity_id?: string | null;
  details?: string | null;
  created_at: string;
  user_name?: string | null;
  user_email?: string | null;
  school_name?: string | null;
  individual_account_name?: string | null;
}

export interface ProviderActivityPage {
  items: ProviderActivityItem[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  filters: {
    q?: string;
    entity_type?: ProviderActivityEntityFilter;
  };
}

export interface ProviderSchoolRow {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  admin_email: string;
  plan: ProviderBillingPlan;
  status: ProviderLifecycleStatus;
  is_active: number;
  timezone: string;
  country: string | null;
  student_count: number;
  user_count: number;
  revenue_total: number;
  outstanding_amount: number;
  created_at: string;
}

export interface ProviderSchoolUsageSnapshot {
  student_count: number;
  teacher_count: number;
  course_count: number;
  assignment_count: number;
  medical_record_count: number;
  recent_clinic_visit_count: number;
  transport_route_count: number;
  transport_assignment_count: number;
  live_transport_route_count: number;
}

export interface ProviderSchoolClinicVisit {
  record_id: string;
  student_id: string;
  student_name: string | null;
  grade: string | null;
  blood_type: string | null;
  allergies: string | null;
  conditions: string | null;
  medications: string | null;
  last_clinic_visit: string;
  updated_at: string;
}

export interface ProviderSchoolTransportRoute {
  id: string;
  route_name: string;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  status: string;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  assigned_student_count: number;
  active_assignment_count: number;
  updated_at: string;
}

export interface ProviderSchoolOperations {
  recent_clinic_visits: ProviderSchoolClinicVisit[];
  transport_routes: ProviderSchoolTransportRoute[];
  live_transport_routes: ProviderSchoolTransportRoute[];
}

export interface ProviderAuditTimelineItem {
  id: string;
  action: string;
  details?: string | null;
  created_at: string;
}

export interface ProviderSchoolDetail extends ProviderSchoolRow {
  max_students: number;
  max_teachers: number;
  trial_ends_at?: string | null;
  usage: ProviderSchoolUsageSnapshot;
  operations: ProviderSchoolOperations;
  student_utilization: number;
  teacher_utilization: number;
  recent_activity: ProviderAuditTimelineItem[];
  admin_user_id?: string | null;
  admin_name?: string | null;
}

export interface ProviderCreatedSchool extends ProviderSchoolDetail {
  temporary_admin_password?: string | null;
}

export interface ProviderBillingTimelineEvent {
  id: string;
  event_type: string;
  amount?: number | null;
  currency?: string | null;
  notes?: string | null;
  old_value?: string | null;
  new_value?: string | null;
  created_at: string;
}

export interface ProviderBillingInvoice {
  id: string;
  status: string;
  amount_due: number;
  amount_paid: number;
  amount_remaining: number;
  created_at: string;
}

export interface ProviderSchoolBillingSummary {
  invoice_count: number;
  amount_due: number;
  amount_paid: number;
  amount_remaining: number;
  overdue_count: number;
}

export interface ProviderSchoolBilling {
  school?: ProviderSchoolDetail;
  summary: ProviderSchoolBillingSummary;
  events: ProviderBillingTimelineEvent[];
  invoices: ProviderBillingInvoice[];
  subscription?: Record<string, string | number | boolean | null> | null;
  payment_method?: Record<string, string | number | boolean | null> | null;
}

export interface ProviderCreateSchoolRequest {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  plan?: ProviderBillingPlan;
  admin_name?: string;
  admin_email: string;
  admin_password?: string;
  timezone?: string;
  country?: string;
  trial_ends_at?: string | null;
}

export interface ProviderUpdateTransportLocationRequest {
  current_latitude: number;
  current_longitude: number;
  location_accuracy_meters?: number;
  location_source?: string;
  location_updated_at?: string;
}

export interface ProviderUpdateSchoolRequest {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  admin_email?: string;
  timezone?: string;
  country?: string;
  max_students?: number;
  max_teachers?: number;
  trial_ends_at?: string | null;
}

export interface ProviderLifecycleActionRequest {
  notes?: string;
}

export interface ProviderChangePlanRequest {
  plan: ProviderBillingPlan;
  max_students?: number;
  max_teachers?: number;
  notes?: string;
}

export interface ProviderExtendTrialRequest {
  trial_ends_at: string;
  notes?: string;
}

export interface ProviderRecordBillingEventRequest {
  event_type:
    | "payment"
    | "refund"
    | "note"
    | "plan_change"
    | "trial_extension"
    | "suspension"
    | "reactivation"
    | "cancellation";
  amount?: number;
  currency?: string;
  notes?: string;
  old_value?: string;
  new_value?: string;
}

export interface ProviderClientSummary {
  total: number;
  providers: number;
  admins: number;
  teachers: number;
  parents: number;
  students: number;
  staff: number;
  individuals: number;
  activeThisMonth: number;
  audienceBreakdown: {
    provider: number;
    school: number;
    individual: number;
  };
  identityBreakdown: Array<{
    key: string;
    label: string;
    count: number;
  }>;
  activationBreakdown: {
    active: number;
    inactive: number;
    trialSchools: number;
    suspendedSchools: number;
    trialIndividuals: number;
    suspendedIndividuals: number;
  };
}

export interface ProviderDirectoryUser {
  id: string;
  name?: string | null;
  email: string;
  role: string;
  audience: string;
  school_name?: string | null;
  account_name?: string | null;
  individual_account_id?: string | null;
  is_active: number;
  created_at: string;
  last_activity_at?: string | null;
}

export interface ProviderIndividualSummary {
  id: string;
  display_name: string;
  user_name?: string | null;
  user_email: string;
  status: ProviderLifecycleStatus;
  plan: ProviderBillingPlan;
  revenue_total: number;
  open_ticket_count: number;
  created_at: string;
}

export interface ProviderIndividualDetail extends ProviderIndividualSummary {
  user_id: string;
  billing_email: string;
  timezone: string;
  country?: string | null;
  is_active: number;
  user_phone?: string | null;
  recent_activity: ProviderAuditTimelineItem[];
}

export interface ProviderCreatedIndividual extends ProviderIndividualDetail {
  onboarding_mode: "invite" | "temp_password";
  temporary_password?: string | null;
  activation_sent?: boolean;
  activation_expires_at?: string | null;
  activation_preview_url?: string | null;
}

export interface ProviderIndividualBillingUsage {
  documents: number;
  conversations: number;
  tickets: number;
  training_sources: number;
  notifications: number;
}

export interface ProviderIndividualBillingEvent {
  id: string;
  event_type: string;
  notes?: string | null;
  old_value?: string | null;
  new_value?: string | null;
  amount?: number | null;
  currency?: string | null;
  created_at: string;
}

export interface ProviderIndividualBilling {
  account: ProviderIndividualDetail;
  usage: ProviderIndividualBillingUsage;
  history: ProviderIndividualBillingEvent[];
  invoices: ProviderBillingInvoice[];
  subscription: Record<string, string | number | boolean | null> | null;
  payment_method: Record<string, string | number | boolean | null> | null;
}

export interface ProviderSupportTicketRow {
  id: string;
  subject: string;
  message: string;
  status: ProviderTicketStatus;
  priority: ProviderTicketPriority;
  audience: string;
  school_name?: string | null;
  individual_account_name?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  assigned_provider_id?: string | null;
  assigned_provider_name?: string | null;
  created_at: string;
  resolved_at?: string | null;
  resolution_notes?: string | null;
}

export interface ProviderCreateIndividualRequest {
  name: string;
  email: string;
  plan?: ProviderBillingPlan;
  onboarding_mode?: "invite" | "temp_password";
  billing_email?: string;
  timezone?: string;
  country?: string;
  temporary_password?: string;
}

export interface ProviderUpdateIndividualRequest {
  name?: string;
  email?: string;
  phone?: string;
  display_name?: string;
  billing_email?: string;
  timezone?: string;
  country?: string;
  marketing_opt_in?: boolean;
}

export interface ProviderBillingSummary {
  total: number;
  thisMonth: number;
  pending: number;
  overdue: number;
  schoolRevenue: number;
  individualRevenue: number;
  schoolPlanMix: Array<{ plan: string; count: number }>;
  individualPlanMix: Array<{ plan: string; count: number }>;
}

export interface ProviderCatalogPlanPrice {
  interval: string;
  amount: number;
  currency: string;
}

export interface ProviderBillingPlanSummary {
  id: string;
  name: string;
  prices: ProviderCatalogPlanPrice[];
  school_count: number;
  individual_count: number;
}

export interface ProviderBillingInvoiceRow {
  id: string;
  owner_name: string;
  owner_type: string;
  owner_plan: string;
  status: string;
  amount_due: number;
  amount_remaining: number;
  created_at: string;
}

export interface ProviderAnalyticsOverview {
  monthlySchools: Array<{ month: string; count: number }>;
  monthlyIndividuals: Array<{ month: string; count: number }>;
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  engagement: import("./platform").ProviderEngagementMetrics;
  moduleAdoption: Array<{
    key: string;
    label: string;
    enabled_count: number;
    adoption_rate: number;
  }>;
  topSchools: Array<{
    id: string;
    name: string;
    plan: string;
    student_count: number;
    user_count: number;
    revenue: number;
  }>;
}

export interface ProviderGrowthOverview {
  funnel: {
    inquiries: number;
    applications: number;
    acceptedApplications: number;
    activeEnrollments: number;
    schoolsCreated: number;
    individualRegistrations: number;
  };
  sourceMix: Array<{ source: string; count: number }>;
  trends: Array<{
    month: string;
    inquiries: number;
    applications: number;
    enrollments: number;
    schools: number;
    individuals: number;
  }>;
  recentPipeline: Array<{
    id: string;
    type: string;
    label: string;
    plan: string;
    created_at: string;
  }>;
}

export interface ProviderComplianceOverview {
  summary: {
    total_reports: number;
    submitted_reports: number;
    generated_reports: number;
    pending_reports: number;
    error_reports: number;
  };
  missing_reports: number;
  expected_reports_this_year?: number;
  recentActivity: Array<{
    id: string;
    report_type: string;
    report_year: string;
    status: string;
    school_name?: string | null;
    submitted_at?: string | null;
    generated_at: string;
  }>;
  reportTypeBreakdown: Array<{
    report_type: string;
    submitted: number;
    generated: number;
    pending: number;
    errors: number;
  }>;
  currentYear: string;
  reportTypes: string[];
  reportYears: string[];
}

export interface ProviderComplianceReport {
  id: string;
  report_type: string;
  report_year: string;
  status: string;
  file_url?: string | null;
  generated_by?: string | null;
  generated_by_name?: string | null;
  notes?: string | null;
  school_id?: string | null;
  school_name?: string | null;
  submitted_at?: string | null;
  generated_at: string;
}

export interface ProviderMarketplaceModule {
  key: string;
  label: string;
  description: string;
  category: string;
  featured: boolean;
  badge?: string | null;
  tagline?: string | null;
  marketing_copy?: string | null;
  accent?: string | null;
  plan_availability: string[];
  enabled_count: number;
  adoption_rate: number;
  sort_order?: number;
  updated_at?: string;
}

export interface ProviderMarketplaceOverview {
  totalSchools: number;
  modules: ProviderMarketplaceModule[];
  featured: ProviderMarketplaceModule[];
}

export interface ProviderUpdateMarketplaceModuleRequest {
  featured?: boolean;
  badge?: string | null;
  tagline?: string | null;
  marketing_copy?: string | null;
  accent?: string | null;
  plan_availability?: ProviderBillingPlan[];
  sort_order?: number;
}

export interface ProviderBroadcastRow {
  id: string;
  title: string;
  message: string;
  type: ProviderBroadcastType;
  audience: ProviderBroadcastAudience;
  filters?: {
    school_ids?: string[];
    individual_account_ids?: string[];
  };
  target_count: number;
  delivered_count: number;
  failed_count: number;
  created_at?: string;
  created_by_name?: string | null;
}

export type ProviderBroadcastTargetMode = "all" | "selected";
export type ProviderBroadcastTargetAudience = "school" | "individual";

export interface ProviderBroadcastTargetOption {
  id: string;
  audience: ProviderBroadcastTargetAudience;
  label: string;
  secondary?: string | null;
  plan: ProviderBillingPlan;
  status: ProviderLifecycleStatus;
}

export interface ProviderBroadcastTargetsResponse {
  schools: ProviderBroadcastTargetOption[];
  individuals: ProviderBroadcastTargetOption[];
  school_count: number;
  individual_count: number;
  generated_at: string;
}

export interface ProviderBroadcastPreviewRequest {
  audience?: ProviderBroadcastAudience;
  target_mode?: ProviderBroadcastTargetMode;
  school_ids?: string[];
  individual_account_ids?: string[];
}

export interface ProviderBroadcastPreview {
  audience: ProviderBroadcastAudience;
  target_mode: ProviderBroadcastTargetMode;
  filters: {
    school_ids: string[];
    individual_account_ids: string[];
  };
  school_count: number;
  individual_count: number;
  target_count: number;
}

export interface ProviderCreateBroadcastRequest {
  title: string;
  message: string;
  type?: ProviderBroadcastType;
  audience?: ProviderBroadcastAudience;
  target_mode?: ProviderBroadcastTargetMode;
  school_ids?: string[];
  individual_account_ids?: string[];
}

export interface ProviderSupportSummary {
  open: number;
  inProgress: number;
  resolved: number;
  total: number;
  schoolTickets: number;
  individualTickets: number;
  unassigned: number;
  slaBreached: number;
  dueWithin24Hours: number;
  averageFirstResponseHours: number;
  averageResolutionHours: number;
}

export interface ProviderSupportAssigneeOption {
  id: string;
  name: string;
  email: string;
}

export interface ProviderUpdateSupportTicketRequest {
  status?: ProviderTicketStatus;
  priority?: ProviderTicketPriority;
  assigned_provider_id?: string | null;
  resolution_notes?: string | null;
}

export interface ProviderSettingsProfile {
  display_name: string;
  company_name: string;
  support_email: string;
  login_email: string;
}

export interface ProviderSettingsThemeInput {
  primary: string;
  pageBg: string;
  accent: string;
}

export interface ProviderIntegrationSummary {
  key: ProviderIntegrationKey;
  label: string;
  configured: boolean;
  masked_value: string;
  state: ProviderIntegrationState;
  check_mode: ProviderIntegrationCheckMode;
  summary: string;
  action_label?: string;
}

export interface ProviderIntegrationHealthResult extends ProviderIntegrationSummary {
  tested_at: string;
  details: Record<string, string | number | boolean | null>;
}

export interface ProviderWebhookDelivery {
  id: string;
  event: string;
  status: string;
  webhook_name?: string | null;
  created_at: string;
}

export interface ProviderWebhookObservability {
  total_webhooks: number;
  active_webhooks: number;
  total_deliveries: number;
  successful_deliveries: number;
  failed_deliveries: number;
  success_rate: number;
  recent_deliveries: ProviderWebhookDelivery[];
}

export interface ProviderReadinessService {
  key: ProviderIntegrationKey | "workers";
  label: string;
  required_in_production: boolean;
  state: ProviderIntegrationState;
  summary: string;
}

export interface ProviderReadinessReport {
  status: "ready" | "degraded";
  environment: string;
  generated_at: string;
  services: ProviderReadinessService[];
  blockers: string[];
  warnings: string[];
}

export interface ProviderSettingsOverview {
  profile: ProviderSettingsProfile;
  theme: ProviderTheme;
  integrations: ProviderIntegrationSummary[];
  integration_posture: {
    configured: number;
    healthy: number;
    degraded: number;
    missing: number;
  };
  webhook_observability: ProviderWebhookObservability;
  readiness: ProviderReadinessReport;
}

export interface ProviderSettingsProfileRequest {
  display_name?: string;
  company_name?: string;
  support_email?: string;
}

export interface ProviderSettingsThemeRequest {
  primary?: string;
  primaryGlow?: string;
  pageBg?: string;
  headerBg?: string;
  sidebarBg?: string;
  sidebarAccent?: string;
  text?: string;
  textMuted?: string;
  border?: string;
  glassBorder?: string;
  glassShadow?: string;
  subnavBg?: string;
  subnavText?: string;
  footerBg?: string;
  footerText?: string;
  radius?: number;
  accent?: string;
  chrome?: string;
}
