import bcrypt from "bcryptjs";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import type {
  ProviderActivityFilters,
  ProviderActivityItem,
  ProviderActivityPage,
  ProviderAlert,
  ProviderAnalyticsOverview,
  ProviderBillingInvoiceRow,
  ProviderBillingPlan,
  ProviderBillingPlanSummary,
  ProviderBillingSummary,
  ProviderBroadcastPreview,
  ProviderBroadcastPreviewRequest,
  ProviderBroadcastRow,
  ProviderBroadcastTargetMode,
  ProviderBroadcastTargetsResponse,
  ProviderClientSummary,
  ProviderComplianceOverview,
  ProviderComplianceReport,
  ProviderCreateBroadcastRequest,
  ProviderCreatedIndividual,
  ProviderCreatedSchool,
  ProviderDirectoryUser,
  ProviderGrowthOverview,
  ProviderIndividualBilling,
  ProviderIndividualDetail,
  ProviderIndividualSummary,
  ProviderLifecycleStatus,
  ProviderMarketplaceOverview,
  ProviderOverviewStats,
  ProviderOwnerActionItem,
  ProviderOwnerCommandCenter,
  ProviderSchoolBilling,
  ProviderSchoolClinicVisit,
  ProviderSchoolDetail,
  ProviderSchoolOperations,
  ProviderSchoolRow,
  ProviderSchoolTransportRoute,
  ProviderSettingsOverview,
  ProviderSupportAssigneeOption,
  ProviderSupportSummary,
  ProviderSupportTicketRow,
  ProviderUpdateTransportLocationRequest,
} from "../../shared/provider";
import config from "../config";
import { knex, qAll, qGet, qRun } from "../db-query";
import {
  emitBroadcastProgress,
  emitProviderActivityUpdated,
  emitTransportLocationUpdated,
} from "../socket";
import type { BillingPlan } from "../types/billing";
import { announcementEmail, passwordResetEmail, sendEmail } from "../utils/email";
import { AppError } from "../utils/error-handler";
import { provisionIndividualWorkspace } from "../utils/individual-workspace";
import logger from "../utils/logger";
import { parseDatabaseTimestampMs } from "../utils/timestamps";
import { getProviderEngagementMetrics, trackAnalyticsEvent } from "./analytics";
import { listBillingPlans } from "./billing/catalog";
import {
  appendAccountBillingEvent,
  appendSchoolBillingEvent,
  getBillingInvoicesForIndividual,
  getBillingInvoicesForSchool,
  getCurrentBillingSubscription,
  getCurrentBillingSubscriptionForIndividual,
  getDefaultPaymentMethodForIndividual,
  getDefaultPaymentMethodForSchool,
} from "./billing/projection";
import { PLATFORM_MODULE_CATALOG } from "./module-catalog";
import {
  getProviderIntegrationSummaries,
  getProviderReadinessSnapshot,
} from "./provider/infrastructure";
import {
  assertPasswordMeetsPolicy,
  generatePolicyCompliantTemporaryPassword,
} from "./security-policy";

const VALID_PLANS = ["starter", "professional", "enterprise"] as const;
const VALID_SCHOOL_STATUSES = ["trial", "active", "suspended", "cancelled"] as const;
const VALID_ACCOUNT_STATUSES = ["trial", "active", "suspended", "cancelled"] as const;
const VALID_BILLING_EVENTS = [
  "plan_change",
  "trial_extension",
  "payment",
  "refund",
  "suspension",
  "reactivation",
  "cancellation",
  "note",
] as const;
const VALID_BROADCAST_TYPES = ["info", "warning", "success", "error"] as const;
const VALID_BROADCAST_AUDIENCES = ["schools", "individuals", "all"] as const;
const VALID_TICKET_STATUSES = ["open", "in-progress", "resolved", "closed"] as const;
const VALID_TICKET_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
const COMPLIANCE_REPORT_TYPES = [
  "enrollment_census",
  "attendance_summary",
  "special_education",
  "ell_report",
  "staff_roster",
  "financial_audit",
  "title1_report",
  "graduation_rate",
  "discipline_summary",
] as const;

const PLAN_DEFAULTS: Record<BillingPlan, { max_students: number; max_teachers: number }> = {
  starter: { max_students: 500, max_teachers: 50 },
  professional: { max_students: 2000, max_teachers: 200 },
  enterprise: { max_students: 10000, max_teachers: 500 },
};

export const PROVIDER_THEME_FALLBACK = {
  primary: "#2f9fb4",
  primaryGlow: "rgba(47, 159, 180, 0.22)",
  pageBg: "#eef4fa",
  headerBg: "rgba(255, 255, 255, 0.55)",
  sidebarBg: "rgba(255, 255, 255, 0.5)",
  sidebarAccent: "rgba(22, 45, 74, 0.85)",
  text: "#0f172a",
  textMuted: "#64748b",
  border: "rgba(148, 163, 184, 0.22)",
  glassBorder: "rgba(255, 255, 255, 0.6)",
  glassShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.05)",
  subnavBg: "#1e3a5f",
  subnavText: "#ffffff",
  footerBg: "#ffffff",
  footerText: "#6b7280",
  radius: 28,
  accent: "#c7a96f",
  chrome: "#e7edf5",
};

type ProviderThemeSettingKey = keyof typeof PROVIDER_THEME_FALLBACK;

const PROVIDER_ADMIN_CHROME = {
  headerBg: "rgba(255, 255, 255, 0.55)",
  sidebarBg: "rgba(255, 255, 255, 0.5)",
  sidebarAccent: "rgba(22, 45, 74, 0.85)",
  glassBorder: "rgba(255, 255, 255, 0.6)",
  glassShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.05)",
  subnavBg: "#1e3a5f",
  subnavText: "#ffffff",
  footerBg: "#ffffff",
  footerText: "#6b7280",
} as const;

const sanitizeProviderThemeColor = (value: string | null | undefined, fallback: string) => {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
};

const toProviderThemeGlow = (hex: string) => {
  const normalized = hex.trim();
  const compactHex = normalized.startsWith("#") ? normalized.slice(1) : normalized;
  const expanded =
    compactHex.length === 3
      ? compactHex
          .split("")
          .map((segment) => `${segment}${segment}`)
          .join("")
      : compactHex;

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return PROVIDER_THEME_FALLBACK.primaryGlow;
  }

  const red = Number.parseInt(expanded.slice(0, 2), 16);
  const green = Number.parseInt(expanded.slice(2, 4), 16);
  const blue = Number.parseInt(expanded.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, 0.22)`;
};

const buildProviderTheme = (input: Partial<typeof PROVIDER_THEME_FALLBACK> | null | undefined) => {
  const primary = sanitizeProviderThemeColor(input?.primary, PROVIDER_THEME_FALLBACK.primary);
  const pageBg = sanitizeProviderThemeColor(input?.pageBg, PROVIDER_THEME_FALLBACK.pageBg);
  const accent = sanitizeProviderThemeColor(input?.accent, PROVIDER_THEME_FALLBACK.accent);
  const chrome = sanitizeProviderThemeColor(input?.chrome, PROVIDER_THEME_FALLBACK.chrome);

  return {
    ...PROVIDER_THEME_FALLBACK,
    primary,
    primaryGlow: sanitizeProviderThemeColor(input?.primaryGlow, toProviderThemeGlow(primary)),
    pageBg,
    accent,
    chrome,
    radius:
      typeof input?.radius === "number" && Number.isFinite(input.radius)
        ? input.radius
        : PROVIDER_THEME_FALLBACK.radius,
    ...PROVIDER_ADMIN_CHROME,
  };
};

interface BillingStateRecord {
  [key: string]: string | number | boolean | null;
}

interface ProviderActivityRow extends ProviderActivityItem {
  entity_id?: string | null;
}

interface ProviderSchoolBillingEventRow {
  id: string;
  event_type: string;
  old_value?: string | null;
  new_value?: string | null;
  amount?: number | null;
  currency?: string | null;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
}

interface ProviderIndividualBillingEventRow extends ProviderSchoolBillingEventRow {}

interface ProviderSupportTicketDetailRow extends ProviderSupportTicketRow {
  category?: string | null;
  user_id?: string | null;
  updated_at?: string;
  user_role?: string | null;
}

interface ProviderIdRow {
  id: string;
}

interface ProviderSupportSummaryRow {
  open: number | null;
  inProgress: number | null;
  resolved: number | null;
  total: number | null;
  schoolTickets: number | null;
  individualTickets: number | null;
  unassigned: number | null;
  slaBreached: number | null;
  dueWithin24Hours: number | null;
  averageResolutionHours: number | null;
  averageFirstResponseHours: number | null;
}

interface ProviderSupportTicketIdentityRow {
  id: string;
  status: string;
  school_id: string | null;
  individual_account_id: string | null;
}

interface ProviderWebhookDeliveryRow {
  id: string;
  event: string;
  status: string;
  response_status?: number | null;
  error_message?: string | null;
  created_at: string;
  webhook_name?: string | null;
}

interface ProviderBroadcastFilters {
  school_ids: string[];
  individual_account_ids: string[];
}

interface SchoolBroadcastTargetRow {
  id: string;
  name: string;
  admin_email: string | null;
  plan: ProviderBillingPlan;
  status: ProviderLifecycleStatus;
}

interface IndividualBroadcastTargetRow {
  id: string;
  user_id: string;
  display_name: string;
  email: string | null;
  plan: ProviderBillingPlan;
  status: ProviderLifecycleStatus;
}

interface ResolvedBroadcastTargeting {
  preview: ProviderBroadcastPreview;
  schoolTargets: SchoolBroadcastTargetRow[];
  individualTargets: IndividualBroadcastTargetRow[];
}

const parseJson = <T>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);

const isOneOf = <Value extends string>(
  values: readonly Value[],
  value: string | null | undefined,
): value is Value => {
  return typeof value === "string" && values.some((item) => item === value);
};

const ensureUniqueSchoolSlug = async (baseLabel: string) => {
  const baseSlug = slugify(baseLabel) || "school";
  let slug = baseSlug;
  let attempt = 1;

  while (await qGet<{ id: string }>("SELECT id FROM schools WHERE slug = ?", [slug])) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  return slug;
};

const normalizePlan = (value: string | null | undefined): BillingPlan => {
  return isOneOf(VALID_PLANS, value) ? value : "starter";
};

const normalizeTicketStatus = (value: string | null | undefined) => {
  return isOneOf(VALID_TICKET_STATUSES, value) ? value : undefined;
};

const normalizeTicketPriority = (value: string | null | undefined) => {
  return isOneOf(VALID_TICKET_PRIORITIES, value) ? value : undefined;
};

const normalizeAssignableProviderOwnerId = async (value: string | null | undefined) => {
  if (value === undefined || value === null) {
    return value;
  }

  const providerId = value.trim();
  if (!providerId) {
    throw new AppError("Assigned provider is required.", 400);
  }

  const provider = await qGet<ProviderIdRow>(
    `SELECT id
     FROM users
     WHERE id = ?
       AND role = 'provider'
       AND COALESCE(is_super_admin, 0) = 1
       AND COALESCE(is_active, 1) = 1`,
    [providerId],
  );

  if (!provider) {
    throw new AppError("Assigned provider must be an active provider owner.", 400);
  }

  return provider.id;
};

const normalizeBroadcastType = (
  value: string | null | undefined,
): (typeof VALID_BROADCAST_TYPES)[number] => {
  return isOneOf(VALID_BROADCAST_TYPES, value) ? value : "info";
};

const normalizeBroadcastAudience = (
  value: string | null | undefined,
): (typeof VALID_BROADCAST_AUDIENCES)[number] => {
  return isOneOf(VALID_BROADCAST_AUDIENCES, value) ? value : "all";
};

const normalizeBroadcastTargetIds = (values: string[] | undefined): string[] => {
  if (!Array.isArray(values)) {
    return [];
  }

  const seen = new Set<string>();
  const ids: string[] = [];
  for (const value of values) {
    const id = value.trim();
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
  }

  return ids.slice(0, 500);
};

const normalizeBroadcastFilters = (input: {
  school_ids?: string[];
  individual_account_ids?: string[];
}): ProviderBroadcastFilters => ({
  school_ids: normalizeBroadcastTargetIds(input.school_ids),
  individual_account_ids: normalizeBroadcastTargetIds(input.individual_account_ids),
});

const filterBroadcastTargetsForAudience = (
  audience: (typeof VALID_BROADCAST_AUDIENCES)[number],
  filters: ProviderBroadcastFilters,
): ProviderBroadcastFilters => ({
  school_ids: audience === "schools" || audience === "all" ? filters.school_ids : [],
  individual_account_ids:
    audience === "individuals" || audience === "all" ? filters.individual_account_ids : [],
});

const hasSelectedBroadcastTargets = (filters: ProviderBroadcastFilters) =>
  filters.school_ids.length + filters.individual_account_ids.length > 0;

const normalizeBroadcastTargetMode = (
  value: string | null | undefined,
  filters: ProviderBroadcastFilters,
): ProviderBroadcastTargetMode => {
  if (value === "all") {
    return "all";
  }
  if (value === "selected") {
    return "selected";
  }
  return hasSelectedBroadcastTargets(filters) ? "selected" : "all";
};

const schoolBroadcastTargetSelect = `
  SELECT id, name, admin_email, plan, status
  FROM schools
  WHERE tenant_type = 'school'
    AND status IN ('trial','active')`;

const individualBroadcastTargetSelect = `
  SELECT
    ia.id,
    ia.user_id,
    ia.display_name,
    u.email,
    ia.plan,
    ia.status
  FROM individual_accounts ia
  LEFT JOIN users u ON u.id = ia.user_id
  WHERE ia.status IN ('trial','active')`;

const listSchoolBroadcastTargets = async (ids?: string[]): Promise<SchoolBroadcastTargetRow[]> => {
  const hasIdFilter = Array.isArray(ids) && ids.length > 0;
  const idClause = hasIdFilter ? ` AND id IN (${ids.map(() => "?").join(", ")})` : "";

  return qAll<SchoolBroadcastTargetRow>(
    `${schoolBroadcastTargetSelect}${idClause} ORDER BY LOWER(name) ASC`,
    ids ?? [],
  );
};

const listIndividualBroadcastTargets = async (
  ids?: string[],
): Promise<IndividualBroadcastTargetRow[]> => {
  const hasIdFilter = Array.isArray(ids) && ids.length > 0;
  const idClause = hasIdFilter ? ` AND ia.id IN (${ids.map(() => "?").join(", ")})` : "";

  return qAll<IndividualBroadcastTargetRow>(
    `${individualBroadcastTargetSelect}${idClause} ORDER BY LOWER(ia.display_name) ASC`,
    ids ?? [],
  );
};

const resolveProviderBroadcastTargeting = async (
  input: ProviderBroadcastPreviewRequest,
): Promise<ResolvedBroadcastTargeting> => {
  const audience = normalizeBroadcastAudience(input.audience);
  const audienceFilters = filterBroadcastTargetsForAudience(
    audience,
    normalizeBroadcastFilters(input),
  );
  const targetMode = normalizeBroadcastTargetMode(input.target_mode, audienceFilters);
  const filters =
    targetMode === "selected" ? audienceFilters : { school_ids: [], individual_account_ids: [] };

  if (targetMode === "selected" && !hasSelectedBroadcastTargets(filters)) {
    throw new AppError("Select at least one broadcast target.", 400);
  }

  const [schoolTargets, individualTargets] = await Promise.all([
    audience === "all" || audience === "schools"
      ? listSchoolBroadcastTargets(targetMode === "selected" ? filters.school_ids : undefined)
      : Promise.resolve([]),
    audience === "all" || audience === "individuals"
      ? listIndividualBroadcastTargets(
          targetMode === "selected" ? filters.individual_account_ids : undefined,
        )
      : Promise.resolve([]),
  ]);
  const schoolCount = schoolTargets.length;
  const individualCount = individualTargets.length;

  return {
    preview: {
      audience,
      target_mode: targetMode,
      filters,
      school_count: schoolCount,
      individual_count: individualCount,
      target_count: schoolCount + individualCount,
    },
    schoolTargets,
    individualTargets,
  };
};

const normalizeBillingEventType = (
  value: string | null | undefined,
): (typeof VALID_BILLING_EVENTS)[number] => {
  if (!isOneOf(VALID_BILLING_EVENTS, value)) {
    throw new AppError("Invalid billing event type.", 400);
  }
  return value;
};

const getMonthKeys = (count = 12) => {
  const months: string[] = [];
  const now = new Date();
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
    months.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return months;
};

const fillMonthSeries = <T extends { month: string } & Record<string, string | number | null>>(
  rows: T[],
  fields: string[],
) => {
  const lookup = new Map(rows.map((row) => [row.month, row]));
  return getMonthKeys().map((month) => {
    const row = lookup.get(month);
    const item: Record<string, string | number> = { month };
    for (const field of fields) {
      item[field] = Number(row?.[field] ?? 0);
    }
    return item;
  });
};

type ProviderAnalyticsNumberValue = string | number | null;

interface ProviderAnalyticsCreatedAtRow {
  created_at: string | null;
}

interface ProviderAnalyticsRevenueCreatedAtRow extends ProviderAnalyticsCreatedAtRow {
  revenue: ProviderAnalyticsNumberValue;
}

interface ProviderPlanDistributionRow {
  plan: string;
  count: ProviderAnalyticsNumberValue;
}

interface ProviderAnalyticsCountRow {
  count: ProviderAnalyticsNumberValue;
}

interface ProviderModuleAdoptionRow {
  module_key: string;
  enabled_count: ProviderAnalyticsNumberValue;
}

interface ProviderTopSchoolAnalyticsRow {
  id: string;
  name: string;
  plan: string;
  student_count: ProviderAnalyticsNumberValue;
  user_count: ProviderAnalyticsNumberValue;
  revenue: ProviderAnalyticsNumberValue;
}

const toProviderAnalyticsNumber = (value: ProviderAnalyticsNumberValue | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getMonthKeyFromDatabaseTimestamp = (value: string | null): string | null => {
  const timestampMs = parseDatabaseTimestampMs(value);
  if (timestampMs === null) {
    return null;
  }

  const date = new Date(timestampMs);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
};

const buildMonthlyCountRows = (
  rows: ProviderAnalyticsCreatedAtRow[],
): Array<{ month: string; count: number }> => {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const month = getMonthKeyFromDatabaseTimestamp(row.created_at);
    if (month) {
      counts.set(month, (counts.get(month) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([month, count]) => ({ month, count }))
    .sort((left, right) => left.month.localeCompare(right.month));
};

const buildMonthlyRevenueRows = (
  rows: ProviderAnalyticsRevenueCreatedAtRow[],
): Array<{ month: string; revenue: number }> => {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const month = getMonthKeyFromDatabaseTimestamp(row.created_at);
    if (month) {
      totals.set(month, (totals.get(month) ?? 0) + toProviderAnalyticsNumber(row.revenue));
    }
  }

  return Array.from(totals.entries())
    .map(([month, revenue]) => ({ month, revenue }))
    .sort((left, right) => left.month.localeCompare(right.month));
};

const formatUtcSqlTimestamp = (date: Date): string =>
  date.toISOString().replace("T", " ").slice(0, 19);

const getUtcMonthWindow = (date = new Date()) => {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  return {
    start: formatUtcSqlTimestamp(start),
    end: formatUtcSqlTimestamp(end),
  };
};

const getUtcRelativeTimestamp = (daysDelta: number) =>
  formatUtcSqlTimestamp(new Date(Date.now() + daysDelta * 24 * 60 * 60 * 1000));

type ProviderSchoolUsageAggregate = ProviderSchoolDetail["usage"] & {
  active_enrollment_count: number;
  invoice_count: number;
  revenue_total: number;
  attendance_records: number;
  storage_doc_count: number;
};

type ProviderSchoolRecord = ProviderSchoolRow & {
  admin_user_id: string | null;
  admin_name: string | null;
  admin_user_email: string | null;
  admin_is_active: number | null;
};

type ProviderIndividualRecord = ProviderIndividualSummary & {
  document_count: number;
  conversation_count: number;
};

const readPlatformSetting = async <T>(key: string, fallback: T) => {
  const row = await qGet<{ value: string }>("SELECT value FROM platform_settings WHERE key = ?", [
    key,
  ]);
  return parseJson(row?.value, fallback);
};

const writePlatformSetting = async <T>(key: string, value: T, updatedBy: string) => {
  await qRun(
    `INSERT INTO platform_settings (key, value, updated_by, updated_at)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_by = excluded.updated_by,
       updated_at = CURRENT_TIMESTAMP`,
    [key, JSON.stringify(value), updatedBy],
  );
};

const ensureProviderModuleCatalogSeeded = async () => {
  for (const [index, module] of PLATFORM_MODULE_CATALOG.entries()) {
    await qRun(
      `INSERT INTO provider_module_catalog (
       module_key,
       featured,
       badge,
       tagline,
       marketing_copy,
       accent,
       plan_availability_json,
       sort_order
     ) VALUES (?, 0, ?, ?, ?, ?, '["starter","professional","enterprise"]', ?)
     ON CONFLICT(module_key) DO NOTHING`,
      [
        module.key,
        module.category,
        module.label,
        module.description,
        index % 3 === 0 ? "#72d5db" : index % 3 === 1 ? "#d6b780" : "#90a7bc",
        index,
      ],
    );
  }
};

const issueActivationReset = async (userId: string, email: string) => {
  const resetToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const resetUrl = `${config.frontendUrl}/reset-password?token=${resetToken}`;

  await qRun("UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE id = ?", [
    hashedToken,
    expires,
    userId,
  ]);

  await sendEmail({
    to: email,
    subject: "Activate your EduFlow account",
    html: passwordResetEmail(resetUrl),
  });

  return {
    activation_sent: true,
    activation_expires_at: expires,
    activation_preview_url: config.smtpHost ? null : resetUrl,
  };
};

const enqueueBroadcastEmail = (email: Parameters<typeof sendEmail>[0]) => {
  sendEmail(email).catch((error: unknown) => {
    logger.warn("Provider broadcast email delivery failed.", {
      error: error instanceof Error ? error.message : String(error),
      recipient: email.to,
      subject: email.subject,
    });
  });
};

export const listProviderActivity = async (
  filters: ProviderActivityFilters = {},
): Promise<ProviderActivityPage> => {
  const params: Array<string | number> = [];
  let whereClause = "WHERE 1 = 1";

  if (filters.q?.trim()) {
    whereClause +=
      " AND (al.action LIKE ? OR al.details LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR s.name LIKE ? OR ia.display_name LIKE ?)";
    const term = `%${filters.q.trim()}%`;
    params.push(term, term, term, term, term, term);
  }

  if (filters.entity_type?.trim()) {
    whereClause += " AND al.entity_type = ?";
    params.push(filters.entity_type.trim());
  }

  const page = Math.max(filters.page ?? 1, 1);
  const limit = Math.min(Math.max(filters.limit ?? 25, 1), 100);
  const offset = (page - 1) * limit;

  const [totalRow, items] = await Promise.all([
    qGet<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       LEFT JOIN schools s ON al.school_id = s.id AND s.tenant_type = 'school'
       LEFT JOIN individual_accounts ia ON al.individual_account_id = ia.id
       ${whereClause}`,
      params,
    ),
    qAll<ProviderActivityRow>(
      `SELECT
         al.id,
         al.action,
         al.entity_type,
         al.entity_id,
         al.details,
         al.created_at,
         u.name AS user_name,
         u.email AS user_email,
         s.name AS school_name,
         ia.display_name AS individual_account_name
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       LEFT JOIN schools s ON al.school_id = s.id AND s.tenant_type = 'school'
       LEFT JOIN individual_accounts ia ON al.individual_account_id = ia.id
       ${whereClause}
       ORDER BY al.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    ),
  ]);

  const total = totalRow?.count ?? 0;

  return {
    items,
    page,
    limit,
    total,
    total_pages: Math.max(Math.ceil(total / limit), 1),
    filters: {
      q: filters.q?.trim() || undefined,
      entity_type: filters.entity_type?.trim() || undefined,
    },
  };
};

export const getProviderAlerts = async (): Promise<ProviderAlert[]> => {
  const now = formatUtcSqlTimestamp(new Date());
  const sevenDaysFromNow = getUtcRelativeTimestamp(7);
  const staleTicketCutoff = getUtcRelativeTimestamp(-2);
  const [expiringTrials, overdueInvoices, staleTickets, suspendedSchools] = await Promise.all([
    qGet<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM schools
       WHERE tenant_type = 'school'
         AND status = 'trial'
         AND trial_ends_at IS NOT NULL
         AND trial_ends_at <= ?`,
      [sevenDaysFromNow],
    ),
    qGet<{ count: number; amount: number }>(
      `SELECT
         COUNT(*) as count,
         COALESCE(SUM(amount_remaining), 0) as amount
       FROM billing_invoices
       WHERE status IN ('open', 'past_due', 'unpaid', 'overdue', 'uncollectible')
          OR (due_date IS NOT NULL AND due_date < ? AND status != 'paid')`,
      [now],
    ),
    qGet<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM support_tickets
       WHERE status IN ('open', 'in-progress')
         AND created_at <= ?`,
      [staleTicketCutoff],
    ),
    qGet<{ count: number }>(
      "SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school' AND status = 'suspended'",
    ),
  ]);

  const alerts = [
    {
      severity: "warning",
      title: "Trials nearing expiry",
      value: expiringTrials?.count ?? 0,
      href: "/pv/schools/all",
      description: "School trials ending within the next 7 days.",
    },
    {
      severity: "danger",
      title: "Past-due receivables",
      value: overdueInvoices?.count ?? 0,
      amount: overdueInvoices?.amount ?? 0,
      href: "/pv/billing/invoices",
      description: "Invoices that need collections follow-up.",
    },
    {
      severity: "warning",
      title: "Support backlog",
      value: staleTickets?.count ?? 0,
      href: "/pv/support/tickets",
      description: "Tickets waiting longer than 48 hours.",
    },
    {
      severity: "info",
      title: "Suspended schools",
      value: suspendedSchools?.count ?? 0,
      href: "/pv/schools/all",
      description: "School tenants currently not in service.",
    },
  ];

  return alerts.filter((alert) => Number(alert.value ?? 0) > 0);
};

export const getProviderOverviewStats = async (): Promise<ProviderOverviewStats> => {
  const monthWindow = getUtcMonthWindow();
  const [row, alerts] = await Promise.all([
    qGet<{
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
    }>(
      `SELECT
         (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school') AS totalSchools,
         (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school' AND status IN ('trial', 'active')) AS activeSchools,
         (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school' AND status = 'trial') AS trialSchools,
         (SELECT COUNT(*) FROM individual_accounts) AS totalIndividuals,
         (SELECT COUNT(*) FROM individual_accounts WHERE status IN ('trial', 'active')) AS activeIndividuals,
         (SELECT COUNT(*) FROM users) AS totalUsers,
         (SELECT COUNT(*) FROM users WHERE role = 'provider') AS totalProviders,
         (SELECT COUNT(*) FROM students) AS totalStudents,
         (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices WHERE school_id IS NOT NULL AND status = 'paid') AS schoolRevenue,
         (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices WHERE individual_account_id IS NOT NULL AND status = 'paid') AS individualRevenue,
         (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices
           WHERE status = 'paid'
             AND created_at >= ? AND created_at < ?) AS monthlyRevenue,
         (SELECT COUNT(*) FROM schools
           WHERE tenant_type = 'school'
             AND created_at >= ? AND created_at < ?) AS newSchoolsThisMonth,
         (SELECT COUNT(*) FROM individual_accounts
           WHERE created_at >= ? AND created_at < ?) AS newIndividualsThisMonth,
         (SELECT COUNT(*) FROM inquiries
           WHERE created_at >= ? AND created_at < ?) AS inquiriesThisMonth,
         (SELECT COUNT(*) FROM applications
           WHERE created_at >= ? AND created_at < ?) AS applicationsThisMonth,
         (SELECT COUNT(*) FROM support_tickets WHERE status IN ('open', 'in-progress')) AS unresolvedTickets,
         (SELECT COUNT(*) FROM billing_invoices
           WHERE status IN ('open', 'past_due', 'unpaid', 'overdue', 'uncollectible')) AS overdueInvoices`,
      [
        monthWindow.start,
        monthWindow.end,
        monthWindow.start,
        monthWindow.end,
        monthWindow.start,
        monthWindow.end,
        monthWindow.start,
        monthWindow.end,
        monthWindow.start,
        monthWindow.end,
      ],
    ),
    getProviderAlerts(),
  ]);

  return {
    totalSchools: row?.totalSchools ?? 0,
    activeSchools: row?.activeSchools ?? 0,
    trialSchools: row?.trialSchools ?? 0,
    totalIndividuals: row?.totalIndividuals ?? 0,
    activeIndividuals: row?.activeIndividuals ?? 0,
    totalUsers: row?.totalUsers ?? 0,
    totalProviders: row?.totalProviders ?? 0,
    totalStudents: row?.totalStudents ?? 0,
    schoolRevenue: row?.schoolRevenue ?? 0,
    individualRevenue: row?.individualRevenue ?? 0,
    monthlyRevenue: row?.monthlyRevenue ?? 0,
    newSchoolsThisMonth: row?.newSchoolsThisMonth ?? 0,
    newIndividualsThisMonth: row?.newIndividualsThisMonth ?? 0,
    inquiriesThisMonth: row?.inquiriesThisMonth ?? 0,
    applicationsThisMonth: row?.applicationsThisMonth ?? 0,
    unresolvedTickets: row?.unresolvedTickets ?? 0,
    overdueInvoices: row?.overdueInvoices ?? 0,
    totalRevenue: Number(row?.schoolRevenue ?? 0) + Number(row?.individualRevenue ?? 0),
    alerts,
  };
};

type ProviderOwnerOperationsAggregate = ProviderOwnerCommandCenter["operations"];
type ProviderOwnerPresenceAggregate = ProviderOwnerCommandCenter["presence"];
type ProviderOwnerSecurityAggregate = ProviderOwnerCommandCenter["security"];

interface ProviderOwnerOperationsAggregateRow {
  medical_records: number;
  clinic_visit_records: number;
  recent_clinic_visits: number;
  transport_routes: number;
  active_transport_routes: number;
  live_transport_routes: number;
  transport_assignments: number;
}

interface ProviderOwnerSecurityAggregateRow {
  active_sessions: number;
  revoked_sessions: number;
  expired_sessions: number;
  logins_24h: number;
  failed_logins_24h: number;
}

interface ProviderCountryAggregateRow {
  country: string | null;
  count: number;
}

const normalizeProviderCountry = (country: string | null | undefined) => {
  const trimmed = country?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "Unspecified";
};

const getProviderOwnerPresenceAggregate = async (): Promise<ProviderOwnerPresenceAggregate> => {
  const [schoolRows, individualRows] = await Promise.all([
    qAll<ProviderCountryAggregateRow>(
      `SELECT country, COUNT(*) AS count
       FROM schools
       WHERE tenant_type = 'school'
       GROUP BY country`,
    ),
    qAll<ProviderCountryAggregateRow>(
      `SELECT country, COUNT(*) AS count
       FROM individual_accounts
       GROUP BY country`,
    ),
  ]);

  const countryMap = new Map<
    string,
    {
      country: string;
      school_count: number;
      individual_count: number;
      total_accounts: number;
    }
  >();
  const ensureCountry = (country: string) => {
    const existing = countryMap.get(country);
    if (existing) {
      return existing;
    }

    const created = {
      country,
      school_count: 0,
      individual_count: 0,
      total_accounts: 0,
    };
    countryMap.set(country, created);
    return created;
  };

  for (const row of schoolRows) {
    const country = ensureCountry(normalizeProviderCountry(row.country));
    country.school_count += Number(row.count ?? 0);
  }

  for (const row of individualRows) {
    const country = ensureCountry(normalizeProviderCountry(row.country));
    country.individual_count += Number(row.count ?? 0);
  }

  const countries = Array.from(countryMap.values())
    .map((country) => ({
      ...country,
      total_accounts: country.school_count + country.individual_count,
    }))
    .sort((left, right) => {
      if (right.total_accounts !== left.total_accounts) {
        return right.total_accounts - left.total_accounts;
      }
      return left.country.localeCompare(right.country);
    });

  return {
    total_countries: countries.filter((country) => country.country !== "Unspecified").length,
    top_country: countries[0]?.country ?? null,
    countries: countries.slice(0, 6),
  };
};

const getProviderOwnerOperationsAggregate = async (): Promise<ProviderOwnerOperationsAggregate> => {
  const recentClinicCutoff = getUtcRelativeTimestamp(-30);
  const row = await qGet<ProviderOwnerOperationsAggregateRow>(
    `SELECT
           (SELECT COUNT(*) FROM medical_records) AS medical_records,
           (SELECT COUNT(*) FROM medical_records
             WHERE last_clinic_visit IS NOT NULL
               AND TRIM(last_clinic_visit) != '') AS clinic_visit_records,
           (SELECT COUNT(*) FROM medical_records
             WHERE last_clinic_visit IS NOT NULL
               AND TRIM(last_clinic_visit) != ''
               AND last_clinic_visit >= ?) AS recent_clinic_visits,
           (SELECT COUNT(*) FROM transportation) AS transport_routes,
           (SELECT COUNT(*) FROM transportation WHERE status = 'active') AS active_transport_routes,
           (SELECT COUNT(*) FROM transportation
             WHERE status = 'active'
               AND current_latitude IS NOT NULL
               AND current_longitude IS NOT NULL) AS live_transport_routes,
           (SELECT COUNT(*) FROM student_transport_assignments
             WHERE status = 'active') AS transport_assignments`,
    [recentClinicCutoff],
  );

  const activeTransportRoutes = Number(row?.active_transport_routes ?? 0);
  const liveTransportRoutes = Number(row?.live_transport_routes ?? 0);

  return {
    medical_records: Number(row?.medical_records ?? 0),
    clinic_visit_records: Number(row?.clinic_visit_records ?? 0),
    recent_clinic_visits: Number(row?.recent_clinic_visits ?? 0),
    transport_routes: Number(row?.transport_routes ?? 0),
    active_transport_routes: activeTransportRoutes,
    live_transport_routes: liveTransportRoutes,
    transport_assignments: Number(row?.transport_assignments ?? 0),
    transport_live_coverage_rate:
      activeTransportRoutes > 0
        ? Math.round((liveTransportRoutes / activeTransportRoutes) * 100)
        : 0,
  };
};

const getProviderOwnerSecurityAggregate = async (): Promise<ProviderOwnerSecurityAggregate> => {
  const now = formatUtcSqlTimestamp(new Date());
  const last24Hours = getUtcRelativeTimestamp(-1);
  const row = await qGet<ProviderOwnerSecurityAggregateRow>(
    `SELECT
         (SELECT COUNT(*) FROM session_registry
           WHERE revoked_at IS NULL
             AND (expires_at IS NULL OR expires_at > ?)) AS active_sessions,
         (SELECT COUNT(*) FROM session_registry
           WHERE revoked_at IS NOT NULL) AS revoked_sessions,
         (SELECT COUNT(*) FROM session_registry
           WHERE revoked_at IS NULL
             AND expires_at IS NOT NULL
             AND expires_at <= ?) AS expired_sessions,
         (SELECT COUNT(*) FROM audit_logs
           WHERE action = 'LOGIN'
             AND created_at >= ?) AS logins_24h,
         (SELECT COUNT(*) FROM audit_logs
           WHERE action = 'LOGIN_FAILED'
             AND created_at >= ?) AS failed_logins_24h`,
    [now, now, last24Hours, last24Hours],
  );

  return {
    active_sessions: Number(row?.active_sessions ?? 0),
    revoked_sessions: Number(row?.revoked_sessions ?? 0),
    expired_sessions: Number(row?.expired_sessions ?? 0),
    logins_24h: Number(row?.logins_24h ?? 0),
    failed_logins_24h: Number(row?.failed_logins_24h ?? 0),
  };
};

export const getProviderOwnerCommandCenter = async (
  userId: string,
): Promise<ProviderOwnerCommandCenter> => {
  const [
    stats,
    billing,
    growth,
    support,
    compliance,
    analytics,
    settings,
    presence,
    operations,
    security,
  ] = await Promise.all([
    getProviderOverviewStats(),
    getProviderBillingSummary(),
    getProviderGrowthOverview(),
    getProviderSupportSummary(),
    getProviderComplianceOverview(),
    getProviderAnalyticsOverview(),
    getProviderSettingsOverview(userId),
    getProviderOwnerPresenceAggregate(),
    getProviderOwnerOperationsAggregate(),
    getProviderOwnerSecurityAggregate(),
  ]);

  const topModules = analytics.moduleAdoption
    .filter((module) => Number(module.enabled_count ?? 0) > 0)
    .slice(0, 5)
    .map((module) => ({
      key: module.key,
      label: module.label,
      enabled_count: Number(module.enabled_count ?? 0),
      adoption_rate: Number(module.adoption_rate ?? 0),
    }));

  const averageAdoptionRate =
    analytics.moduleAdoption.length > 0
      ? Math.round(
          analytics.moduleAdoption.reduce(
            (total, module) => total + Number(module.adoption_rate ?? 0),
            0,
          ) / analytics.moduleAdoption.length,
        )
      : 0;

  const actionItems: ProviderOwnerActionItem[] = [];
  const appendActionItem = (item: ProviderOwnerActionItem) => {
    if (item.value > 0 || Number(item.amount ?? 0) > 0) {
      actionItems.push(item);
    }
  };

  appendActionItem({
    key: "readiness_blockers",
    tone: "danger",
    value: settings.readiness.blockers.length,
    href: "/pv/settings/integrations",
  });
  appendActionItem({
    key: "integration_gaps",
    tone: "warning",
    value: settings.integration_posture.missing + settings.integration_posture.degraded,
    href: "/pv/settings/integrations",
  });
  appendActionItem({
    key: "support_sla",
    tone: "danger",
    value: support.slaBreached,
    href: "/pv/support/tickets",
  });
  appendActionItem({
    key: "overdue_invoices",
    tone: "warning",
    value: billing.overdue,
    amount: billing.pending,
    href: "/pv/billing/invoices",
  });
  appendActionItem({
    key: "compliance_missing",
    tone: "warning",
    value: compliance.missing_reports,
    href: "/pv/compliance/reports",
  });
  appendActionItem({
    key: "trial_pressure",
    tone: "info",
    value: stats.trialSchools,
    href: "/pv/schools/lifecycle",
  });
  appendActionItem({
    key: "clinic_visibility_gap",
    tone: "warning",
    value: Math.max(operations.medical_records - operations.clinic_visit_records, 0),
    href: "/pv/schools/usage",
  });
  appendActionItem({
    key: "transport_gps_gap",
    tone: "warning",
    value: Math.max(operations.active_transport_routes - operations.live_transport_routes, 0),
    href: "/pv/schools/usage",
  });
  appendActionItem({
    key: "security_failed_logins",
    tone: security.failed_logins_24h >= 10 ? "danger" : "warning",
    value: security.failed_logins_24h,
    href: "/pv/overview/activity",
  });

  return {
    generated_at: new Date().toISOString(),
    portfolio: {
      total_schools: stats.totalSchools,
      active_schools: stats.activeSchools,
      trial_schools: stats.trialSchools,
      total_individuals: stats.totalIndividuals,
      active_individuals: stats.activeIndividuals,
      total_users: stats.totalUsers,
      total_students: stats.totalStudents,
    },
    revenue: {
      lifetime: billing.total,
      this_month: billing.thisMonth,
      pending: billing.pending,
      overdue_count: billing.overdue,
      school_revenue: billing.schoolRevenue,
      individual_revenue: billing.individualRevenue,
    },
    growth: {
      inquiries: growth.funnel.inquiries,
      applications: growth.funnel.applications,
      accepted_applications: growth.funnel.acceptedApplications,
      active_enrollments: growth.funnel.activeEnrollments,
      schools_created: growth.funnel.schoolsCreated,
      individual_registrations: growth.funnel.individualRegistrations,
    },
    support: {
      open: support.open,
      in_progress: support.inProgress,
      unassigned: support.unassigned,
      sla_breached: support.slaBreached,
      due_within_24_hours: support.dueWithin24Hours,
      average_first_response_hours: support.averageFirstResponseHours,
      average_resolution_hours: support.averageResolutionHours,
    },
    compliance: {
      current_year: compliance.currentYear,
      expected_reports_this_year: compliance.expected_reports_this_year ?? 0,
      submitted_reports: compliance.summary.submitted_reports,
      pending_reports: compliance.summary.pending_reports,
      error_reports: compliance.summary.error_reports,
      missing_reports: compliance.missing_reports,
    },
    presence,
    operations,
    security,
    readiness: {
      status: settings.readiness.status,
      blockers: settings.readiness.blockers.length,
      warnings: settings.readiness.warnings.length,
      configured_integrations: settings.integration_posture.configured,
      healthy_integrations: settings.integration_posture.healthy,
      degraded_integrations: settings.integration_posture.degraded,
      missing_integrations: settings.integration_posture.missing,
      webhook_success_rate: settings.webhook_observability.success_rate,
    },
    adoption: {
      enabled_modules: topModules.length,
      average_module_adoption_rate: averageAdoptionRate,
      top_modules: topModules,
    },
    top_schools: analytics.topSchools.slice(0, 5),
    action_items: actionItems,
  };
};

const getEmptySchoolUsageSnapshot = (): ProviderSchoolUsageAggregate => ({
  student_count: 0,
  teacher_count: 0,
  course_count: 0,
  active_enrollment_count: 0,
  invoice_count: 0,
  revenue_total: 0,
  attendance_records: 0,
  assignment_count: 0,
  medical_record_count: 0,
  recent_clinic_visit_count: 0,
  transport_route_count: 0,
  transport_assignment_count: 0,
  live_transport_route_count: 0,
  storage_doc_count: 0,
});

const getSchoolUsageSnapshot = async (schoolId: string): Promise<ProviderSchoolUsageAggregate> => {
  const recentClinicCutoff = getUtcRelativeTimestamp(-30);
  const row = await qGet<ProviderSchoolUsageAggregate>(
    `SELECT
       (SELECT COUNT(*) FROM students WHERE school_id = ?) AS student_count,
       (SELECT COUNT(*) FROM users WHERE school_id = ?
         AND role IN ('teacher','staff','admin') AND COALESCE(is_super_admin, 0) = 0) AS teacher_count,
       (SELECT COUNT(*) FROM courses WHERE school_id = ?) AS course_count,
       (SELECT COUNT(*) FROM enrollments WHERE school_id = ? AND status = 'active') AS active_enrollment_count,
       (SELECT COUNT(*) FROM invoices WHERE school_id = ?) AS invoice_count,
       (SELECT COALESCE(SUM(amount), 0) FROM invoices WHERE school_id = ? AND status = 'paid') AS revenue_total,
       (SELECT COUNT(*) FROM attendance WHERE school_id = ?) AS attendance_records,
       (SELECT COUNT(*) FROM assignments WHERE school_id = ?) AS assignment_count,
       (SELECT COUNT(*) FROM medical_records WHERE school_id = ?) AS medical_record_count,
       (SELECT COUNT(*) FROM medical_records WHERE school_id = ?
         AND last_clinic_visit IS NOT NULL
         AND last_clinic_visit >= ?) AS recent_clinic_visit_count,
       (SELECT COUNT(*) FROM transportation WHERE school_id = ?) AS transport_route_count,
       (SELECT COUNT(*) FROM student_transport_assignments WHERE school_id = ?) AS transport_assignment_count,
       (SELECT COUNT(*) FROM transportation WHERE school_id = ?
         AND current_latitude IS NOT NULL
         AND current_longitude IS NOT NULL) AS live_transport_route_count,
       (SELECT COUNT(*) FROM documents WHERE school_id = ?) AS storage_doc_count`,
    [
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      recentClinicCutoff,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
    ],
  );

  return row ?? getEmptySchoolUsageSnapshot();
};

const SCHOOL_TRANSPORT_ROUTE_OPERATION_SELECT = `
  SELECT
    t.id,
    t.route_name,
    t.vehicle_number,
    t.driver_name,
    t.driver_phone,
    t.capacity,
    t.status,
    t.current_latitude,
    t.current_longitude,
    t.location_accuracy_meters,
    t.location_source,
    t.location_updated_at,
    COUNT(a.id) AS assigned_student_count,
    COALESCE(SUM(CASE WHEN a.status = 'active' THEN 1 ELSE 0 END), 0) AS active_assignment_count,
    t.updated_at
  FROM transportation t
  LEFT JOIN student_transport_assignments a
    ON a.transport_id = t.id
   AND a.school_id = t.school_id
`;

const mapSchoolTransportRouteOperation = (
  row: ProviderSchoolTransportRoute,
): ProviderSchoolTransportRoute => ({
  ...row,
  assigned_student_count: Number(row.assigned_student_count ?? 0),
  active_assignment_count: Number(row.active_assignment_count ?? 0),
});

const getSchoolTransportRouteOperation = async (
  schoolId: string,
  routeId: string,
): Promise<ProviderSchoolTransportRoute | null> => {
  const row = await qGet<ProviderSchoolTransportRoute>(
    `${SCHOOL_TRANSPORT_ROUTE_OPERATION_SELECT}
     WHERE t.school_id = ?
       AND t.id = ?
     GROUP BY t.id`,
    [schoolId, routeId],
  );

  return row ? mapSchoolTransportRouteOperation(row) : null;
};

const getSchoolOperationsSnapshot = async (schoolId: string): Promise<ProviderSchoolOperations> => {
  const [recentClinicVisits, liveTransportRows, transportRows] = await Promise.all([
    qAll<ProviderSchoolClinicVisit>(
      `SELECT
         m.id AS record_id,
         m.student_id,
         s.name AS student_name,
         s.grade,
         m.blood_type,
         m.allergies,
         m.conditions,
         m.medications,
         m.last_clinic_visit,
         m.updated_at
       FROM medical_records m
       INNER JOIN students s
         ON s.id = m.student_id
        AND s.school_id = m.school_id
       WHERE m.school_id = ?
         AND m.last_clinic_visit IS NOT NULL
       ORDER BY m.last_clinic_visit DESC, m.updated_at DESC
       LIMIT 8`,
      [schoolId],
    ),
    qAll<ProviderSchoolTransportRoute>(
      `${SCHOOL_TRANSPORT_ROUTE_OPERATION_SELECT}
       WHERE t.school_id = ?
         AND t.current_latitude IS NOT NULL
         AND t.current_longitude IS NOT NULL
       GROUP BY t.id
       ORDER BY t.location_updated_at DESC, t.route_name ASC
       LIMIT 8`,
      [schoolId],
    ),
    qAll<ProviderSchoolTransportRoute>(
      `${SCHOOL_TRANSPORT_ROUTE_OPERATION_SELECT}
       WHERE t.school_id = ?
       GROUP BY t.id
       ORDER BY t.route_name ASC, t.updated_at DESC`,
      [schoolId],
    ),
  ]);

  return {
    recent_clinic_visits: recentClinicVisits,
    transport_routes: transportRows.map(mapSchoolTransportRouteOperation),
    live_transport_routes: liveTransportRows.map(mapSchoolTransportRouteOperation),
  };
};

const getSchoolRow = async (schoolId: string): Promise<ProviderSchoolRecord | undefined> =>
  qGet<ProviderSchoolRecord>(
    `SELECT
       s.id,
       s.name,
       s.slug,
       s.email,
       s.phone,
       s.address,
       s.plan,
       s.status,
       COALESCE(s.is_active, CASE WHEN s.status IN ('trial', 'active') THEN 1 ELSE 0 END) AS is_active,
       s.admin_email,
       s.max_students,
       s.max_teachers,
       s.timezone,
       s.country,
       s.trial_ends_at,
       s.created_at,
       s.updated_at,
       u.id AS admin_user_id,
       u.name AS admin_name,
       u.email AS admin_user_email,
       u.is_active AS admin_is_active,
       (SELECT COUNT(*) FROM users su WHERE su.school_id = s.id AND su.role = 'admin') AS admin_count,
       (SELECT COUNT(*) FROM users su WHERE su.school_id = s.id AND su.role IN ('admin','teacher','parent','student','staff')) AS user_count,
       (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
       (SELECT COUNT(*) FROM support_tickets st WHERE st.school_id = s.id AND st.status IN ('open','in-progress')) AS open_ticket_count,
       (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices bi WHERE bi.school_id = s.id AND bi.status = 'paid') AS revenue_total,
       (SELECT COALESCE(SUM(amount_remaining), 0) FROM billing_invoices bi WHERE bi.school_id = s.id AND bi.status NOT IN ('paid','void')) AS outstanding_amount
     FROM schools s
     LEFT JOIN users u ON u.school_id = s.id AND u.role = 'admin'
     WHERE s.id = ? AND s.tenant_type = 'school'
     ORDER BY u.created_at ASC
     LIMIT 1`,
    [schoolId],
  );

const getIndividualRow = async (accountId: string): Promise<ProviderIndividualRecord | undefined> =>
  qGet<ProviderIndividualRecord>(
    `SELECT
       ia.id,
       ia.user_id,
       ia.slug,
       ia.display_name,
       ia.status,
       ia.plan,
       ia.billing_email,
       ia.timezone,
       ia.country,
       ia.created_at,
       ia.updated_at,
       u.name AS user_name,
       u.email AS user_email,
       u.phone AS user_phone,
       COALESCE(u.is_active, CASE WHEN ia.status IN ('trial', 'active') THEN 1 ELSE 0 END) AS is_active,
       ip.marketing_opt_in,
       (SELECT COUNT(*) FROM support_tickets st WHERE st.individual_account_id = ia.id AND st.status IN ('open','in-progress')) AS open_ticket_count,
       (SELECT COUNT(*) FROM documents d WHERE d.individual_account_id = ia.id) AS document_count,
       (SELECT COUNT(*) FROM conversations c WHERE c.individual_account_id = ia.id) AS conversation_count,
       (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices bi WHERE bi.individual_account_id = ia.id AND bi.status = 'paid') AS revenue_total,
       (SELECT COALESCE(SUM(amount_remaining), 0) FROM billing_invoices bi WHERE bi.individual_account_id = ia.id AND bi.status NOT IN ('paid','void')) AS outstanding_amount
     FROM individual_accounts ia
     JOIN users u ON u.id = ia.user_id
     LEFT JOIN individual_profiles ip ON ip.individual_account_id = ia.id
     WHERE ia.id = ?`,
    [accountId],
  );

export const listProviderSchools = async (filters?: {
  q?: string;
  plan?: string;
  status?: string;
}): Promise<ProviderSchoolRow[]> => {
  const params: Array<string> = [];
  let sql = `SELECT
      s.id,
      s.name,
      s.slug,
      s.email,
      s.phone,
      s.address,
      s.plan,
      s.status,
      COALESCE(s.is_active, CASE WHEN s.status IN ('trial', 'active') THEN 1 ELSE 0 END) AS is_active,
      s.admin_email,
      s.max_students,
      s.max_teachers,
      s.timezone,
      s.country,
      s.trial_ends_at,
      s.created_at,
      s.updated_at,
      (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id AND u.role = 'admin') AS admin_count,
      (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id AND u.role IN ('admin','teacher','parent','student','staff')) AS user_count,
      (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
      (SELECT COUNT(*) FROM support_tickets st WHERE st.school_id = s.id AND st.status IN ('open','in-progress')) AS open_ticket_count,
      (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices bi WHERE bi.school_id = s.id AND bi.status = 'paid') AS revenue_total,
      (SELECT COALESCE(SUM(amount_remaining), 0) FROM billing_invoices bi WHERE bi.school_id = s.id AND bi.status NOT IN ('paid','void')) AS outstanding_amount
    FROM schools s
    WHERE s.tenant_type = 'school'`;

  if (filters?.q?.trim()) {
    sql += " AND (s.name LIKE ? OR s.email LIKE ? OR s.admin_email LIKE ?)";
    const term = `%${filters.q.trim()}%`;
    params.push(term, term, term);
  }

  if (isOneOf(VALID_PLANS, filters?.plan)) {
    sql += " AND s.plan = ?";
    params.push(filters.plan);
  }

  if (isOneOf(VALID_SCHOOL_STATUSES, filters?.status)) {
    sql += " AND s.status = ?";
    params.push(filters.status);
  }

  sql += " ORDER BY s.created_at DESC";

  return qAll<ProviderSchoolRow>(sql, params);
};

export const getProviderSchoolDetail = async (schoolId: string): Promise<ProviderSchoolDetail> => {
  const school = await getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }

  const [usage, operations, recentActivity] = await Promise.all([
    getSchoolUsageSnapshot(schoolId),
    getSchoolOperationsSnapshot(schoolId),
    qAll<{
      id: string;
      action: string;
      entity_type?: string | null;
      entity_id?: string | null;
      details?: string | null;
      created_at: string;
    }>(
      `SELECT id, action, entity_type, entity_id, details, created_at
       FROM audit_logs
       WHERE school_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
      [schoolId],
    ),
  ]);

  return {
    ...school,
    usage,
    operations,
    student_utilization:
      school.max_students > 0 ? Math.round((usage.student_count / school.max_students) * 100) : 0,
    teacher_utilization:
      school.max_teachers > 0 ? Math.round((usage.teacher_count / school.max_teachers) * 100) : 0,
    recent_activity: recentActivity,
  };
};

export const getProviderSchoolUsage = async (schoolId: string) => {
  const school = await getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }
  const usage = await getSchoolUsageSnapshot(schoolId);
  return {
    ...usage,
    max_students: school.max_students,
    max_teachers: school.max_teachers,
    student_utilization:
      school.max_students > 0 ? Math.round((usage.student_count / school.max_students) * 100) : 0,
    teacher_utilization:
      school.max_teachers > 0 ? Math.round((usage.teacher_count / school.max_teachers) * 100) : 0,
  };
};

export const updateProviderSchoolTransportLocation = async (
  schoolId: string,
  routeId: string,
  input: ProviderUpdateTransportLocationRequest,
  actorId: string,
): Promise<ProviderSchoolTransportRoute> => {
  const school = await getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }

  const existing = await getSchoolTransportRouteOperation(schoolId, routeId);
  if (!existing) {
    throw new AppError("Transportation route not found.", 404);
  }

  const reportedAt =
    input.location_updated_at && !Number.isNaN(new Date(input.location_updated_at).getTime())
      ? input.location_updated_at
      : new Date().toISOString();
  const source = input.location_source?.trim() || "provider";

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE transportation
       SET current_latitude = ?,
           current_longitude = ?,
           location_accuracy_meters = ?,
           location_source = ?,
           location_updated_at = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND school_id = ?`,
      [
        input.current_latitude,
        input.current_longitude,
        input.location_accuracy_meters ?? null,
        source,
        reportedAt,
        routeId,
        schoolId,
      ],
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'TRANSPORT_LOCATION_UPDATED', 'TRANSPORTATION', ?, ?, ?)`,
      [
        uuidv4(),
        actorId,
        routeId,
        `Provider updated GPS location for ${existing.route_name} (${source}).`,
        schoolId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "TRANSPORTATION",
    entity_id: routeId,
    action: "TRANSPORT_LOCATION_UPDATED",
    created_at: new Date().toISOString(),
  });

  const updated = await getSchoolTransportRouteOperation(schoolId, routeId);
  if (!updated) {
    throw new AppError("Transportation route not found after update.", 404);
  }

  trackAnalyticsEvent({
    event_name: "school.transport_location_updated",
    event_source: "server",
    user_id: actorId,
    school_id: schoolId,
    route: "/provider/schools",
    entity_type: "transportation",
    entity_id: routeId,
    metadata: {
      route_name: updated.route_name,
      location_source: updated.location_source ?? source,
      accuracy_meters: updated.location_accuracy_meters ?? null,
      had_previous_location:
        existing.current_latitude !== null && existing.current_longitude !== null,
    },
  });

  emitTransportLocationUpdated(schoolId, {
    school_id: schoolId,
    route_id: updated.id,
    route_name: updated.route_name,
    current_latitude: updated.current_latitude ?? input.current_latitude,
    current_longitude: updated.current_longitude ?? input.current_longitude,
    location_accuracy_meters: updated.location_accuracy_meters,
    location_source: updated.location_source ?? source,
    location_updated_at: updated.location_updated_at ?? reportedAt,
    updated_at: updated.updated_at,
  });
  return updated;
};

export const getProviderSchoolBilling = async (
  schoolId: string,
): Promise<ProviderSchoolBilling> => {
  const school = await getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }

  const [summary, events, invoices, subscription, paymentMethod] = await Promise.all([
    qGet<{
      invoice_count: number;
      amount_due: number;
      amount_paid: number;
      amount_remaining: number;
      overdue_count: number;
    }>(
      `SELECT
         COUNT(*) as invoice_count,
         COALESCE(SUM(amount_due), 0) as amount_due,
         COALESCE(SUM(amount_paid), 0) as amount_paid,
         COALESCE(SUM(amount_remaining), 0) as amount_remaining,
         SUM(CASE WHEN status IN ('open','past_due','unpaid','overdue','uncollectible') THEN 1 ELSE 0 END) as overdue_count
       FROM billing_invoices
       WHERE school_id = ?`,
      [schoolId],
    ),
    qAll<ProviderSchoolBillingEventRow>(
      `SELECT
         id,
         event_type,
         old_value,
         new_value,
         amount,
         currency,
         notes,
         created_by,
         created_at
       FROM school_billing_events
       WHERE school_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [schoolId],
    ),
    getBillingInvoicesForSchool(schoolId, 24),
    getCurrentBillingSubscription(schoolId),
    getDefaultPaymentMethodForSchool(schoolId),
  ]);

  return {
    school,
    summary: summary ?? {
      invoice_count: 0,
      amount_due: 0,
      amount_paid: 0,
      amount_remaining: 0,
      overdue_count: 0,
    },
    events,
    invoices,
    subscription: (subscription as BillingStateRecord | null) ?? null,
    payment_method: (paymentMethod as BillingStateRecord | null) ?? null,
  };
};

export const createProviderSchool = async (
  input: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    plan?: string;
    admin_name?: string;
    admin_email?: string;
    admin_password?: string;
    timezone?: string;
    country?: string;
    trial_ends_at?: string | null;
  },
  providerUserId: string,
): Promise<ProviderCreatedSchool> => {
  const name = input.name?.trim();
  if (!name) {
    throw new AppError("School name is required.", 400);
  }

  const adminEmail = (input.admin_email || input.email || "").trim().toLowerCase();
  if (!adminEmail) {
    throw new AppError("School admin email is required.", 400);
  }

  const existingUser = await qGet<{ id: string }>("SELECT id FROM users WHERE email = ?", [
    adminEmail,
  ]);
  if (existingUser) {
    throw new AppError("That admin email is already in use.", 409);
  }

  const schoolId = uuidv4();
  const adminId = uuidv4();
  const plan = normalizePlan(input.plan);
  const defaults = PLAN_DEFAULTS[plan];
  const temporaryPassword =
    input.admin_password?.trim() || (await generatePolicyCompliantTemporaryPassword(null));
  await assertPasswordMeetsPolicy(temporaryPassword, null);
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);
  const trialEndsAt =
    input.trial_ends_at ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const slug = await ensureUniqueSchoolSlug(name);

  await knex.transaction(async (trx) => {
    await trx.raw(
      `INSERT INTO schools (
         id,
         name,
         slug,
         tenant_type,
         plan,
         status,
         max_students,
         max_teachers,
         admin_email,
         email,
         phone,
         address,
         is_active,
         timezone,
         country,
         trial_ends_at
       ) VALUES (?, ?, ?, 'school', ?, 'trial', ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [
        schoolId,
        name,
        slug,
        plan,
        defaults.max_students,
        defaults.max_teachers,
        adminEmail,
        (input.email || adminEmail).trim().toLowerCase(),
        input.phone?.trim() || null,
        input.address?.trim() || null,
        input.timezone?.trim() || "UTC",
        input.country?.trim() || null,
        trialEndsAt,
      ],
    );

    await trx.raw(
      `INSERT INTO users (
         id,
         email,
         password,
         role,
         name,
         phone,
         school_id,
         is_active
       ) VALUES (?, ?, ?, 'admin', ?, ?, ?, 1)`,
      [
        adminId,
        adminEmail,
        passwordHash,
        input.admin_name?.trim() || "School Admin",
        input.phone?.trim() || null,
        schoolId,
      ],
    );

    await appendSchoolBillingEvent(
      {
        schoolId,
        eventType: "note",
        newValue: plan,
        notes: `Provider created ${name} on the ${plan} plan with an initial school admin.`,
        createdBy: providerUserId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'CREATE_SCHOOL', 'SCHOOL', ?, ?, ?)`,
      [
        uuidv4(),
        providerUserId,
        schoolId,
        `Provider created school ${name} and initial admin ${adminEmail}.`,
        schoolId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "SCHOOL",
    entity_id: schoolId,
    action: "CREATE_SCHOOL",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "school.created",
    event_source: "server",
    user_id: providerUserId,
    school_id: schoolId,
    route: "/provider/schools",
    entity_type: "school",
    entity_id: schoolId,
    metadata: {
      plan,
      timezone: input.timezone?.trim() || "UTC",
      country: input.country?.trim() || null,
      custom_trial_supplied: input.trial_ends_at !== undefined,
      admin_password_supplied: Boolean(input.admin_password?.trim()),
    },
  });

  const detail = await getProviderSchoolDetail(schoolId);
  return {
    ...detail,
    temporary_admin_password: temporaryPassword,
  };
};

export const updateProviderSchool = async (
  schoolId: string,
  input: {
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
  },
  actorId: string,
): Promise<ProviderSchoolDetail> => {
  const existing = await getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  const updatedFields = [
    input.name?.trim() ? "name" : null,
    input.email?.trim() ? "email" : null,
    input.phone?.trim() ? "phone" : null,
    input.address?.trim() ? "address" : null,
    input.admin_email?.trim() ? "admin_email" : null,
    input.timezone?.trim() ? "timezone" : null,
    input.country?.trim() ? "country" : null,
    input.max_students !== undefined ? "max_students" : null,
    input.max_teachers !== undefined ? "max_teachers" : null,
    typeof input.trial_ends_at === "string" && input.trial_ends_at.trim() ? "trial_ends_at" : null,
  ].filter((field): field is string => field !== null);
  const details =
    updatedFields.length > 0
      ? `Provider school profile updated: ${updatedFields.join(", ")}.`
      : "Provider school profile saved.";

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE schools
       SET name = COALESCE(?, name),
           email = COALESCE(?, email),
           phone = COALESCE(?, phone),
           address = COALESCE(?, address),
           admin_email = COALESCE(?, admin_email),
           timezone = COALESCE(?, timezone),
           country = COALESCE(?, country),
           max_students = COALESCE(?, max_students),
           max_teachers = COALESCE(?, max_teachers),
           trial_ends_at = CASE WHEN ? IS NULL THEN trial_ends_at ELSE ? END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND tenant_type = 'school'`,
      [
        input.name?.trim() || null,
        input.email?.trim() || null,
        input.phone?.trim() || null,
        input.address?.trim() || null,
        input.admin_email?.trim().toLowerCase() || null,
        input.timezone?.trim() || null,
        input.country?.trim() || null,
        input.max_students ?? null,
        input.max_teachers ?? null,
        input.trial_ends_at === undefined ? null : input.trial_ends_at,
        input.trial_ends_at ?? null,
        schoolId,
      ],
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'PROVIDER_SCHOOL_PROFILE_UPDATED', 'SCHOOL', ?, ?, ?)`,
      [uuidv4(), actorId, schoolId, details, schoolId],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "SCHOOL",
    entity_id: schoolId,
    action: "PROVIDER_SCHOOL_PROFILE_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "school.profile_updated",
    event_source: "server",
    user_id: actorId,
    school_id: schoolId,
    route: "/provider/schools",
    entity_type: "school",
    entity_id: schoolId,
    metadata: {
      name_updated: updatedFields.includes("name"),
      email_updated: updatedFields.includes("email"),
      admin_email_updated: updatedFields.includes("admin_email"),
      capacity_updated:
        updatedFields.includes("max_students") || updatedFields.includes("max_teachers"),
      trial_updated: updatedFields.includes("trial_ends_at"),
      updated_field_count: updatedFields.length,
    },
  });

  return getProviderSchoolDetail(schoolId);
};

export const setProviderSchoolLifecycle = async (
  schoolId: string,
  nextStatus: "active" | "suspended" | "cancelled",
  actorId: string,
  notes?: string,
): Promise<ProviderSchoolDetail> => {
  const existing = await getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  const eventType =
    nextStatus === "active"
      ? "reactivation"
      : nextStatus === "suspended"
        ? "suspension"
        : "cancellation";

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE schools
       SET status = ?,
           is_active = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND tenant_type = 'school'`,
      [nextStatus, nextStatus === "active" ? 1 : 0, schoolId],
    );

    await trx.raw("UPDATE users SET is_active = ? WHERE school_id = ?", [
      nextStatus === "active" ? 1 : 0,
      schoolId,
    ]);

    await appendSchoolBillingEvent(
      {
        schoolId,
        eventType,
        oldValue: existing.status,
        newValue: nextStatus,
        notes: notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'PROVIDER_SCHOOL_LIFECYCLE_UPDATED', 'SCHOOL', ?, ?, ?)`,
      [
        uuidv4(),
        actorId,
        schoolId,
        `Provider school lifecycle changed from ${existing.status} to ${nextStatus}.`,
        schoolId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "SCHOOL",
    entity_id: schoolId,
    action: "PROVIDER_SCHOOL_LIFECYCLE_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "school.lifecycle_updated",
    event_source: "server",
    user_id: actorId,
    school_id: schoolId,
    route: "/provider/schools",
    entity_type: "school",
    entity_id: schoolId,
    metadata: {
      previous_status: existing.status,
      status: nextStatus,
      event_type: eventType,
      has_notes: Boolean(notes?.trim()),
    },
  });

  return getProviderSchoolDetail(schoolId);
};

export const changeProviderSchoolPlan = async (
  schoolId: string,
  input: {
    plan?: string;
    max_students?: number;
    max_teachers?: number;
    notes?: string;
  },
  actorId: string,
): Promise<ProviderSchoolDetail> => {
  const existing = await getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  const plan = normalizePlan(input.plan);
  const defaults = PLAN_DEFAULTS[plan];
  const maxStudents = input.max_students ?? defaults.max_students;
  const maxTeachers = input.max_teachers ?? defaults.max_teachers;

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE schools
       SET plan = ?,
           max_students = ?,
           max_teachers = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND tenant_type = 'school'`,
      [plan, maxStudents, maxTeachers, schoolId],
    );

    await appendSchoolBillingEvent(
      {
        schoolId,
        eventType: "plan_change",
        oldValue: existing.plan,
        newValue: plan,
        notes: input.notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'PROVIDER_SCHOOL_PLAN_CHANGED', 'SCHOOL', ?, ?, ?)`,
      [
        uuidv4(),
        actorId,
        schoolId,
        `Provider school plan changed from ${existing.plan} to ${plan}.`,
        schoolId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "SCHOOL",
    entity_id: schoolId,
    action: "PROVIDER_SCHOOL_PLAN_CHANGED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "school.plan_changed",
    event_source: "server",
    user_id: actorId,
    school_id: schoolId,
    route: "/provider/schools",
    entity_type: "school",
    entity_id: schoolId,
    metadata: {
      previous_plan: existing.plan,
      plan,
      max_students: maxStudents,
      max_teachers: maxTeachers,
      has_notes: Boolean(input.notes?.trim()),
    },
  });

  return getProviderSchoolDetail(schoolId);
};

export const extendProviderSchoolTrial = async (
  schoolId: string,
  input: { trial_ends_at?: string; notes?: string },
  actorId: string,
): Promise<ProviderSchoolDetail> => {
  const existing = await getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  if (!input.trial_ends_at) {
    throw new AppError("trial_ends_at is required.", 400);
  }

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE schools
       SET trial_ends_at = ?,
           status = 'trial',
           is_active = 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND tenant_type = 'school'`,
      [input.trial_ends_at, schoolId],
    );

    await trx.raw("UPDATE users SET is_active = 1 WHERE school_id = ?", [schoolId]);

    await appendSchoolBillingEvent(
      {
        schoolId,
        eventType: "trial_extension",
        oldValue: existing.trial_ends_at,
        newValue: input.trial_ends_at,
        notes: input.notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'PROVIDER_SCHOOL_TRIAL_EXTENDED', 'SCHOOL', ?, ?, ?)`,
      [
        uuidv4(),
        actorId,
        schoolId,
        `Provider school trial extended from ${existing.trial_ends_at ?? "unset"} to ${input.trial_ends_at}.`,
        schoolId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "SCHOOL",
    entity_id: schoolId,
    action: "PROVIDER_SCHOOL_TRIAL_EXTENDED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "school.trial_extended",
    event_source: "server",
    user_id: actorId,
    school_id: schoolId,
    route: "/provider/schools",
    entity_type: "school",
    entity_id: schoolId,
    metadata: {
      previous_trial_ends_at: existing.trial_ends_at ?? null,
      trial_ends_at: input.trial_ends_at,
      previous_status: existing.status,
      has_notes: Boolean(input.notes?.trim()),
    },
  });

  return getProviderSchoolDetail(schoolId);
};

export const recordProviderSchoolBillingEvent = async (
  schoolId: string,
  input: {
    event_type?: string;
    amount?: number;
    currency?: string;
    notes?: string;
    old_value?: string;
    new_value?: string;
  },
  actorId: string,
): Promise<ProviderSchoolBilling> => {
  if (!(await getSchoolRow(schoolId))) {
    throw new AppError("School not found.", 404);
  }

  const eventType = normalizeBillingEventType(input.event_type);
  const currency = input.currency ?? "USD";

  await knex.transaction(async (trx) => {
    await appendSchoolBillingEvent(
      {
        schoolId,
        eventType,
        oldValue: input.old_value ?? null,
        newValue: input.new_value ?? null,
        amount: input.amount ?? null,
        currency,
        notes: input.notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'PROVIDER_BILLING_EVENT_RECORDED', 'SCHOOL', ?, ?, ?)`,
      [
        uuidv4(),
        actorId,
        schoolId,
        `Provider billing event recorded for school: ${eventType}.`,
        schoolId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "SCHOOL",
    entity_id: schoolId,
    action: "PROVIDER_BILLING_EVENT_RECORDED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "billing.event_recorded",
    event_source: "server",
    user_id: actorId,
    school_id: schoolId,
    route: "/provider/billing/revenue",
    entity_type: "school",
    entity_id: schoolId,
    metadata: {
      owner_type: "school",
      event_type: eventType,
      amount: input.amount ?? null,
      currency,
      has_notes: Boolean(input.notes?.trim()),
    },
  });

  return getProviderSchoolBilling(schoolId);
};

export const listProviderClients = async (filters?: {
  q?: string;
  audience?: string;
  role?: string;
}): Promise<ProviderDirectoryUser[]> => {
  const params: Array<string> = [];
  let sql = `SELECT
      u.id,
      u.name,
      u.email,
      u.role,
      COALESCE(u.is_active, 1) AS is_active,
      u.created_at,
      u.updated_at,
      s.name AS school_name,
      s.id AS school_id,
      s.plan AS school_plan,
      s.status AS school_status,
      ia.id AS individual_account_id,
      ia.display_name AS account_name,
      ia.plan AS account_plan,
      ia.status AS account_status,
      CASE
        WHEN u.role = 'provider' THEN 'provider'
        WHEN u.role = 'individual' THEN 'individual'
        ELSE 'school'
      END AS audience,
      COALESCE(
        (SELECT MAX(al.created_at) FROM audit_logs al WHERE al.user_id = u.id),
        u.updated_at,
        u.created_at
      ) AS last_activity_at
    FROM users u
    LEFT JOIN schools s ON u.school_id = s.id AND s.tenant_type = 'school'
    LEFT JOIN individual_accounts ia ON u.individual_account_id = ia.id
    WHERE 1 = 1`;

  if (filters?.q?.trim()) {
    sql += " AND (u.name LIKE ? OR u.email LIKE ? OR s.name LIKE ? OR ia.display_name LIKE ?)";
    const term = `%${filters.q.trim()}%`;
    params.push(term, term, term, term);
  }

  if (filters?.audience && ["provider", "school", "individual"].includes(filters.audience)) {
    if (filters.audience === "provider") {
      sql += " AND u.role = 'provider'";
    } else if (filters.audience === "individual") {
      sql += " AND u.role = 'individual'";
    } else {
      sql += " AND u.role IN ('admin','teacher','parent','student','staff')";
    }
  }

  if (filters?.role?.trim()) {
    sql += " AND u.role = ?";
    params.push(filters.role.trim());
  }

  sql += " ORDER BY u.created_at DESC LIMIT 500";
  return qAll<ProviderDirectoryUser>(sql, params);
};

export const getProviderClientSummary = async (): Promise<ProviderClientSummary> => {
  const monthWindow = getUtcMonthWindow();
  const row = await qGet<{
    total: number;
    providers: number;
    admins: number;
    teachers: number;
    parents: number;
    students: number;
    staff: number;
    individuals: number;
    active: number;
    inactive: number;
    trialSchools: number;
    suspendedSchools: number;
    trialIndividuals: number;
    suspendedIndividuals: number;
    activeThisMonth: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM users) AS total,
       (SELECT COUNT(*) FROM users WHERE role = 'provider') AS providers,
       (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
       (SELECT COUNT(*) FROM users WHERE role = 'teacher') AS teachers,
       (SELECT COUNT(*) FROM users WHERE role = 'parent') AS parents,
       (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
       (SELECT COUNT(*) FROM users WHERE role = 'staff') AS staff,
       (SELECT COUNT(*) FROM users WHERE role = 'individual') AS individuals,
       (SELECT COUNT(*) FROM users WHERE COALESCE(is_active, 1) = 1) AS active,
       (SELECT COUNT(*) FROM users WHERE COALESCE(is_active, 1) = 0) AS inactive,
       (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school' AND status = 'trial') AS trialSchools,
       (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school' AND status = 'suspended') AS suspendedSchools,
       (SELECT COUNT(*) FROM individual_accounts WHERE status = 'trial') AS trialIndividuals,
       (SELECT COUNT(*) FROM individual_accounts WHERE status = 'suspended') AS suspendedIndividuals,
       (SELECT COUNT(DISTINCT user_id) FROM audit_logs
         WHERE user_id IS NOT NULL
           AND created_at >= ?
           AND created_at < ?) AS activeThisMonth`,
    [monthWindow.start, monthWindow.end],
  );

  const summary = row ?? {
    total: 0,
    providers: 0,
    admins: 0,
    teachers: 0,
    parents: 0,
    students: 0,
    staff: 0,
    individuals: 0,
    active: 0,
    inactive: 0,
    trialSchools: 0,
    suspendedSchools: 0,
    trialIndividuals: 0,
    suspendedIndividuals: 0,
    activeThisMonth: 0,
  };

  const schoolAudienceTotal =
    summary.admins + summary.teachers + summary.parents + summary.students + summary.staff;

  return {
    total: summary.total,
    providers: summary.providers,
    admins: summary.admins,
    teachers: summary.teachers,
    parents: summary.parents,
    students: summary.students,
    staff: summary.staff,
    individuals: summary.individuals,
    activeThisMonth: summary.activeThisMonth,
    audienceBreakdown: {
      provider: summary.providers,
      school: schoolAudienceTotal,
      individual: summary.individuals,
    },
    identityBreakdown: [
      { key: "providers", label: "Providers", count: summary.providers },
      { key: "admins", label: "School Admins", count: summary.admins },
      { key: "teachers", label: "Teachers", count: summary.teachers },
      { key: "parents", label: "Parents", count: summary.parents },
      { key: "students", label: "Students", count: summary.students },
      { key: "staff", label: "Staff", count: summary.staff },
      { key: "individuals", label: "Individuals", count: summary.individuals },
    ],
    activationBreakdown: {
      active: summary.active,
      inactive: summary.inactive,
      trialSchools: summary.trialSchools,
      suspendedSchools: summary.suspendedSchools,
      trialIndividuals: summary.trialIndividuals,
      suspendedIndividuals: summary.suspendedIndividuals,
    },
  };
};

export const listProviderIndividuals = async (filters?: {
  q?: string;
  plan?: string;
  status?: string;
}): Promise<ProviderIndividualSummary[]> => {
  const params: Array<string> = [];
  let sql = `SELECT
      ia.id,
      ia.user_id,
      ia.slug,
      ia.display_name,
      ia.status,
      ia.plan,
      ia.billing_email,
      ia.timezone,
      ia.country,
      ia.created_at,
      ia.updated_at,
      u.name AS user_name,
      u.email AS user_email,
      u.phone AS user_phone,
      COALESCE(u.is_active, CASE WHEN ia.status IN ('trial','active') THEN 1 ELSE 0 END) AS is_active,
      (SELECT COUNT(*) FROM support_tickets st WHERE st.individual_account_id = ia.id AND st.status IN ('open','in-progress')) AS open_ticket_count,
      (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices bi WHERE bi.individual_account_id = ia.id AND bi.status = 'paid') AS revenue_total,
      (SELECT COALESCE(SUM(amount_remaining), 0) FROM billing_invoices bi WHERE bi.individual_account_id = ia.id AND bi.status NOT IN ('paid','void')) AS outstanding_amount
    FROM individual_accounts ia
    JOIN users u ON u.id = ia.user_id
    WHERE 1 = 1`;

  if (filters?.q?.trim()) {
    sql +=
      " AND (ia.display_name LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR ia.billing_email LIKE ?)";
    const term = `%${filters.q.trim()}%`;
    params.push(term, term, term, term);
  }

  if (isOneOf(VALID_PLANS, filters?.plan)) {
    sql += " AND ia.plan = ?";
    params.push(filters.plan);
  }

  if (isOneOf(VALID_ACCOUNT_STATUSES, filters?.status)) {
    sql += " AND ia.status = ?";
    params.push(filters.status);
  }

  sql += " ORDER BY ia.created_at DESC";
  return qAll<ProviderIndividualSummary>(sql, params);
};

export const getProviderIndividualDetail = async (
  accountId: string,
): Promise<ProviderIndividualDetail> => {
  const account = await getIndividualRow(accountId);
  if (!account) {
    throw new AppError("Individual account not found.", 404);
  }

  const recentActivity = await qAll<{
    id: string;
    action: string;
    entity_type?: string | null;
    entity_id?: string | null;
    details?: string | null;
    created_at: string;
  }>(
    `SELECT id, action, entity_type, entity_id, details, created_at
       FROM audit_logs
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 12`,
    [accountId],
  );

  return {
    ...account,
    recent_activity: recentActivity,
  };
};

export const getProviderIndividualBilling = async (
  accountId: string,
): Promise<ProviderIndividualBilling> => {
  const account = await getIndividualRow(accountId);
  if (!account) {
    throw new AppError("Individual account not found.", 404);
  }

  const [usage, history, subscription, paymentMethod, invoices] = await Promise.all([
    qGet<{
      documents: number;
      conversations: number;
      tickets: number;
      training_sources: number;
      notifications: number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM documents WHERE individual_account_id = ?) AS documents,
         (SELECT COUNT(*) FROM conversations WHERE individual_account_id = ?) AS conversations,
         (SELECT COUNT(*) FROM support_tickets WHERE individual_account_id = ?) AS tickets,
         (SELECT COUNT(*) FROM training_sources WHERE individual_account_id = ?) AS training_sources,
         (SELECT COUNT(*) FROM notifications WHERE individual_account_id = ?) AS notifications`,
      [accountId, accountId, accountId, accountId, accountId],
    ),
    qAll<ProviderIndividualBillingEventRow>(
      `SELECT
         id,
         event_type,
         old_value,
         new_value,
         amount,
         currency,
         notes,
         created_by,
         created_at
       FROM account_billing_events
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [accountId],
    ),
    getCurrentBillingSubscriptionForIndividual(accountId),
    getDefaultPaymentMethodForIndividual(accountId),
    getBillingInvoicesForIndividual(accountId, 24),
  ]);

  return {
    account,
    usage: usage ?? {
      documents: 0,
      conversations: 0,
      tickets: 0,
      training_sources: 0,
      notifications: 0,
    },
    history,
    subscription: (subscription as BillingStateRecord | null) ?? null,
    payment_method: (paymentMethod as BillingStateRecord | null) ?? null,
    invoices,
  };
};

export const getProviderIndividualSupport = async (
  accountId: string,
): Promise<ProviderSupportTicketRow[]> => {
  if (!(await getIndividualRow(accountId))) {
    throw new AppError("Individual account not found.", 404);
  }

  return qAll<ProviderSupportTicketRow>(
    `SELECT
       st.id,
       st.subject,
       st.category,
       st.priority,
       st.message,
       st.status,
       st.created_at,
       st.updated_at,
       st.assigned_provider_id,
       st.resolution_notes,
       st.resolved_at,
       u.name AS user_name,
       u.email AS user_email,
       assignee.name AS assigned_provider_name
     FROM support_tickets st
     LEFT JOIN users u ON st.user_id = u.id
     LEFT JOIN users assignee ON assignee.id = st.assigned_provider_id
     WHERE st.individual_account_id = ?
     ORDER BY st.created_at DESC`,
    [accountId],
  );
};

export const createProviderIndividual = async (
  input: {
    name?: string;
    email?: string;
    plan?: string;
    onboarding_mode?: "invite" | "temp_password";
    billing_email?: string;
    timezone?: string;
    country?: string;
    temporary_password?: string;
  },
  actorId: string,
): Promise<ProviderCreatedIndividual> => {
  const name = input.name?.trim();
  const email = input.email?.trim().toLowerCase();
  if (!name) {
    throw new AppError("Name is required.", 400);
  }
  if (!email) {
    throw new AppError("Email is required.", 400);
  }

  const existingUser = await qGet<{ id: string }>("SELECT id FROM users WHERE email = ?", [email]);
  if (existingUser) {
    throw new AppError("A user with this email already exists.", 409);
  }

  const plan = normalizePlan(input.plan);
  const onboardingMode = input.onboarding_mode === "invite" ? "invite" : "temp_password";
  const generatedTemporaryPassword = await generatePolicyCompliantTemporaryPassword(null);
  const temporaryPassword =
    onboardingMode === "temp_password"
      ? input.temporary_password?.trim() || generatedTemporaryPassword
      : generatedTemporaryPassword;
  await assertPasswordMeetsPolicy(temporaryPassword, null);
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);

  const user = await provisionIndividualWorkspace({
    email,
    name,
    password: passwordHash,
    source: onboardingMode === "invite" ? "provider_invite" : "provider_temp_password",
    plan,
    billingEmail: input.billing_email?.trim().toLowerCase() || email,
    timezone: input.timezone?.trim() || "UTC",
    country: input.country?.trim() || "US",
  });

  const activation =
    onboardingMode === "invite"
      ? await issueActivationReset(user.id, email)
      : {
          activation_sent: false,
          activation_expires_at: null,
          activation_preview_url: null,
        };

  await qRun(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       school_id,
       individual_account_id
     ) VALUES (?, ?, 'CREATE_INDIVIDUAL', 'INDIVIDUAL_ACCOUNT', ?, ?, ?, ?)`,
    [
      uuidv4(),
      actorId,
      user.individual_account_id,
      `Provider created ${email} using ${onboardingMode} onboarding.`,
      null,
      user.individual_account_id,
    ],
  );

  emitProviderActivityUpdated({
    entity_type: "INDIVIDUAL_ACCOUNT",
    entity_id: user.individual_account_id,
    action: "CREATE_INDIVIDUAL",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "individual.created",
    event_source: "server",
    user_id: actorId,
    individual_account_id: user.individual_account_id,
    route: "/provider/clients",
    entity_type: "individual_account",
    entity_id: user.individual_account_id,
    metadata: {
      plan,
      onboarding_mode: onboardingMode,
      activation_sent: activation.activation_sent,
      timezone: input.timezone?.trim() || "UTC",
      country: input.country?.trim() || "US",
      temporary_password_supplied: Boolean(input.temporary_password?.trim()),
    },
  });

  const detail = await getProviderIndividualDetail(user.individual_account_id);
  return {
    ...detail,
    onboarding_mode: onboardingMode,
    temporary_password: onboardingMode === "temp_password" ? temporaryPassword : null,
    ...activation,
  };
};

export const updateProviderIndividual = async (
  accountId: string,
  input: {
    name?: string;
    email?: string;
    phone?: string;
    display_name?: string;
    billing_email?: string;
    timezone?: string;
    country?: string;
    marketing_opt_in?: boolean;
  },
  actorId: string,
): Promise<ProviderIndividualDetail> => {
  const existing = await getIndividualRow(accountId);
  if (!existing) {
    throw new AppError("Individual account not found.", 404);
  }

  const email = input.email?.trim().toLowerCase();
  if (email && email !== existing.user_email) {
    const duplicate = await qGet<{ id: string }>(
      "SELECT id FROM users WHERE email = ? AND id != ?",
      [email, existing.user_id],
    );
    if (duplicate) {
      throw new AppError("That email is already in use.", 409);
    }
  }

  const updatedFields = [
    input.name?.trim() ? "name" : null,
    input.email?.trim() ? "email" : null,
    input.phone?.trim() ? "phone" : null,
    input.display_name?.trim() ? "display_name" : null,
    input.billing_email?.trim() ? "billing_email" : null,
    input.timezone?.trim() ? "timezone" : null,
    input.country?.trim() ? "country" : null,
    input.marketing_opt_in !== undefined ? "marketing_opt_in" : null,
  ].filter((field): field is string => field !== null);
  const details =
    updatedFields.length > 0
      ? `Provider individual profile updated: ${updatedFields.join(", ")}.`
      : "Provider individual profile saved.";

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE users
       SET name = COALESCE(?, name),
           email = COALESCE(?, email),
           phone = COALESCE(?, phone),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [input.name?.trim() || null, email || null, input.phone?.trim() || null, existing.user_id],
    );

    await trx.raw(
      `UPDATE individual_accounts
       SET display_name = COALESCE(?, display_name),
           billing_email = COALESCE(?, billing_email),
           timezone = COALESCE(?, timezone),
           country = COALESCE(?, country),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        input.display_name?.trim() || null,
        input.billing_email?.trim().toLowerCase() || null,
        input.timezone?.trim() || null,
        input.country?.trim() || null,
        accountId,
      ],
    );

    if (input.marketing_opt_in !== undefined) {
      await trx.raw(
        `UPDATE individual_profiles
         SET marketing_opt_in = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE individual_account_id = ?`,
        [input.marketing_opt_in ? 1 : 0, accountId],
      );
    }

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id,
         individual_account_id
       ) VALUES (?, ?, 'PROVIDER_INDIVIDUAL_PROFILE_UPDATED', 'INDIVIDUAL_ACCOUNT', ?, ?, 'platform', ?)`,
      [uuidv4(), actorId, accountId, details, accountId],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "INDIVIDUAL_ACCOUNT",
    entity_id: accountId,
    action: "PROVIDER_INDIVIDUAL_PROFILE_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "individual.profile_updated",
    event_source: "server",
    user_id: actorId,
    individual_account_id: accountId,
    route: "/provider/clients",
    entity_type: "individual_account",
    entity_id: accountId,
    metadata: {
      name_updated: updatedFields.includes("name"),
      email_updated: updatedFields.includes("email"),
      display_name_updated: updatedFields.includes("display_name"),
      billing_email_updated: updatedFields.includes("billing_email"),
      marketing_opt_in_updated: updatedFields.includes("marketing_opt_in"),
      updated_field_count: updatedFields.length,
    },
  });

  return getProviderIndividualDetail(accountId);
};

export const setProviderIndividualLifecycle = async (
  accountId: string,
  nextStatus: "active" | "suspended" | "cancelled",
  actorId: string,
  notes?: string,
): Promise<ProviderIndividualDetail> => {
  const existing = await getIndividualRow(accountId);
  if (!existing) {
    throw new AppError("Individual account not found.", 404);
  }

  const eventType =
    nextStatus === "active"
      ? "reactivation"
      : nextStatus === "suspended"
        ? "suspension"
        : "cancellation";

  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE individual_accounts
       SET status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [nextStatus, accountId],
    );

    await trx.raw(
      `UPDATE users
       SET is_active = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [nextStatus === "active" ? 1 : 0, existing.user_id],
    );

    await appendAccountBillingEvent(
      {
        individualAccountId: accountId,
        eventType,
        oldValue: existing.status,
        newValue: nextStatus,
        notes: notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id,
         individual_account_id
       ) VALUES (?, ?, 'PROVIDER_INDIVIDUAL_LIFECYCLE_UPDATED', 'INDIVIDUAL_ACCOUNT', ?, ?, 'platform', ?)`,
      [
        uuidv4(),
        actorId,
        accountId,
        `Provider individual lifecycle changed from ${existing.status} to ${nextStatus}.`,
        accountId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "INDIVIDUAL_ACCOUNT",
    entity_id: accountId,
    action: "PROVIDER_INDIVIDUAL_LIFECYCLE_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "individual.lifecycle_updated",
    event_source: "server",
    user_id: actorId,
    individual_account_id: accountId,
    route: "/provider/clients",
    entity_type: "individual_account",
    entity_id: accountId,
    metadata: {
      previous_status: existing.status,
      status: nextStatus,
      event_type: eventType,
      has_notes: Boolean(notes?.trim()),
    },
  });

  return getProviderIndividualDetail(accountId);
};

export const changeProviderIndividualPlan = async (
  accountId: string,
  input: { plan?: string; notes?: string },
  actorId: string,
): Promise<ProviderIndividualDetail> => {
  const existing = await getIndividualRow(accountId);
  if (!existing) {
    throw new AppError("Individual account not found.", 404);
  }

  const plan = normalizePlan(input.plan);
  await knex.transaction(async (trx) => {
    await trx.raw(
      `UPDATE individual_accounts
       SET plan = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [plan, accountId],
    );

    await appendAccountBillingEvent(
      {
        individualAccountId: accountId,
        eventType: "plan_change",
        oldValue: existing.plan,
        newValue: plan,
        notes: input.notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id,
         individual_account_id
       ) VALUES (?, ?, 'PROVIDER_INDIVIDUAL_PLAN_CHANGED', 'INDIVIDUAL_ACCOUNT', ?, ?, 'platform', ?)`,
      [
        uuidv4(),
        actorId,
        accountId,
        `Provider individual plan changed from ${existing.plan} to ${plan}.`,
        accountId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "INDIVIDUAL_ACCOUNT",
    entity_id: accountId,
    action: "PROVIDER_INDIVIDUAL_PLAN_CHANGED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "individual.plan_changed",
    event_source: "server",
    user_id: actorId,
    individual_account_id: accountId,
    route: "/provider/clients",
    entity_type: "individual_account",
    entity_id: accountId,
    metadata: {
      previous_plan: existing.plan,
      plan,
      has_notes: Boolean(input.notes?.trim()),
    },
  });

  return getProviderIndividualDetail(accountId);
};

export const recordProviderIndividualBillingEvent = async (
  accountId: string,
  input: {
    event_type?: string;
    amount?: number;
    currency?: string;
    notes?: string;
    old_value?: string;
    new_value?: string;
  },
  actorId: string,
): Promise<ProviderIndividualBilling> => {
  if (!(await getIndividualRow(accountId))) {
    throw new AppError("Individual account not found.", 404);
  }

  const eventType = normalizeBillingEventType(input.event_type);
  const currency = input.currency ?? "USD";

  await knex.transaction(async (trx) => {
    await appendAccountBillingEvent(
      {
        individualAccountId: accountId,
        eventType,
        oldValue: input.old_value ?? null,
        newValue: input.new_value ?? null,
        amount: input.amount ?? null,
        currency,
        notes: input.notes?.trim() || null,
        createdBy: actorId,
      },
      trx,
    );

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id,
         individual_account_id
       ) VALUES (?, ?, 'PROVIDER_BILLING_EVENT_RECORDED', 'INDIVIDUAL_ACCOUNT', ?, ?, 'platform', ?)`,
      [
        uuidv4(),
        actorId,
        accountId,
        `Provider billing event recorded for individual account: ${eventType}.`,
        accountId,
      ],
    );
  });

  emitProviderActivityUpdated({
    entity_type: "INDIVIDUAL_ACCOUNT",
    entity_id: accountId,
    action: "PROVIDER_BILLING_EVENT_RECORDED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "billing.event_recorded",
    event_source: "server",
    user_id: actorId,
    individual_account_id: accountId,
    route: "/provider/billing/revenue",
    entity_type: "individual_account",
    entity_id: accountId,
    metadata: {
      owner_type: "individual",
      event_type: eventType,
      amount: input.amount ?? null,
      currency,
      has_notes: Boolean(input.notes?.trim()),
    },
  });

  return getProviderIndividualBilling(accountId);
};

export const getProviderBillingSummary = async (): Promise<ProviderBillingSummary> => {
  const monthWindow = getUtcMonthWindow();
  const [row, schoolPlanMix, individualPlanMix] = await Promise.all([
    qGet<{
      total: number;
      thisMonth: number;
      pending: number;
      overdue: number;
      schoolRevenue: number;
      individualRevenue: number;
    }>(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_paid ELSE 0 END), 0) AS total,
         COALESCE(SUM(CASE WHEN status = 'paid' AND created_at >= ? AND created_at < ? THEN amount_paid ELSE 0 END), 0) AS thisMonth,
         COALESCE(SUM(CASE WHEN status NOT IN ('paid', 'void') THEN amount_remaining ELSE 0 END), 0) AS pending,
         SUM(CASE WHEN status IN ('open','past_due','unpaid','overdue','uncollectible') THEN 1 ELSE 0 END) AS overdue,
         COALESCE(SUM(CASE WHEN school_id IS NOT NULL AND status = 'paid' THEN amount_paid ELSE 0 END), 0) AS schoolRevenue,
         COALESCE(SUM(CASE WHEN individual_account_id IS NOT NULL AND status = 'paid' THEN amount_paid ELSE 0 END), 0) AS individualRevenue
       FROM billing_invoices`,
      [monthWindow.start, monthWindow.end],
    ),
    qAll<{ plan: string; count: number }>(
      `SELECT plan, COUNT(*) as count
       FROM schools
       WHERE tenant_type = 'school'
       GROUP BY plan
       ORDER BY count DESC`,
    ),
    qAll<{ plan: string; count: number }>(
      `SELECT plan, COUNT(*) as count
       FROM individual_accounts
       GROUP BY plan
       ORDER BY count DESC`,
    ),
  ]);

  return {
    ...(row ?? {
      total: 0,
      thisMonth: 0,
      pending: 0,
      overdue: 0,
      schoolRevenue: 0,
      individualRevenue: 0,
    }),
    schoolPlanMix,
    individualPlanMix,
  };
};

export const listProviderBillingInvoices = async (
  limit = 200,
): Promise<ProviderBillingInvoiceRow[]> => {
  return qAll<ProviderBillingInvoiceRow>(
    `SELECT
       i.id,
       i.status,
       i.currency,
       i.amount_due,
       i.amount_paid,
       i.amount_remaining,
       i.due_date,
       i.created_at,
       i.hosted_invoice_url,
       i.invoice_pdf,
       COALESCE(s.name, ia.display_name) AS owner_name,
       COALESCE(s.plan, ia.plan) AS owner_plan,
       CASE WHEN i.individual_account_id IS NOT NULL THEN 'individual' ELSE 'school' END AS owner_type,
       i.school_id,
       i.individual_account_id
     FROM billing_invoices i
     LEFT JOIN schools s ON i.school_id = s.id AND s.tenant_type = 'school'
     LEFT JOIN individual_accounts ia ON i.individual_account_id = ia.id
     ORDER BY i.created_at DESC
     LIMIT ?`,
    [limit],
  );
};

export const listProviderBillingPlans = async (): Promise<ProviderBillingPlanSummary[]> => {
  const planUsageRows = await qAll<{
    plan: BillingPlan;
    school_count: number;
    individual_count: number;
  }>(
    `SELECT plan, COUNT(*) as school_count, 0 as individual_count
       FROM schools
       WHERE tenant_type = 'school'
       GROUP BY plan
       UNION ALL
       SELECT plan, 0 as school_count, COUNT(*) as individual_count
       FROM individual_accounts
       GROUP BY plan`,
  );

  const usageMap = new Map<BillingPlan, { schoolCount: number; individualCount: number }>();

  for (const row of planUsageRows) {
    const current = usageMap.get(row.plan) ?? {
      schoolCount: 0,
      individualCount: 0,
    };
    current.schoolCount += Number(row.school_count ?? 0);
    current.individualCount += Number(row.individual_count ?? 0);
    usageMap.set(row.plan, current);
  }

  const planCatalog = await listBillingPlans();
  return planCatalog.map((plan) => ({
    ...plan,
    school_count: usageMap.get(plan.id)?.schoolCount ?? 0,
    individual_count: usageMap.get(plan.id)?.individualCount ?? 0,
  }));
};

const listProviderSchoolCreatedAtRows = () =>
  qAll<ProviderAnalyticsCreatedAtRow>(
    `SELECT created_at
     FROM schools
     WHERE tenant_type = 'school'`,
  );

const listProviderIndividualCreatedAtRows = () =>
  qAll<ProviderAnalyticsCreatedAtRow>(
    `SELECT created_at
     FROM individual_accounts`,
  );

const listProviderPaidInvoiceRevenueRows = () =>
  qAll<ProviderAnalyticsRevenueCreatedAtRow>(
    `SELECT created_at, amount_paid as revenue
     FROM billing_invoices
     WHERE status = 'paid'`,
  );

const listProviderSchoolPlanDistributionRows = () =>
  qAll<ProviderPlanDistributionRow>(
    `SELECT plan, COUNT(*) as count
     FROM schools
     WHERE tenant_type = 'school'
     GROUP BY plan
     ORDER BY count DESC`,
  );

const listProviderIndividualPlanDistributionRows = () =>
  qAll<ProviderPlanDistributionRow>(
    `SELECT plan, COUNT(*) as count
     FROM individual_accounts
     GROUP BY plan
     ORDER BY count DESC`,
  );

const readProviderSchoolCount = () =>
  qGet<ProviderAnalyticsCountRow>(
    `SELECT COUNT(*) as count
     FROM schools
     WHERE tenant_type = 'school'`,
  );

const listProviderModuleAdoptionRows = () =>
  qAll<ProviderModuleAdoptionRow>(
    `SELECT module_key, COUNT(*) as enabled_count
     FROM module_config
     WHERE is_enabled = 1
     GROUP BY module_key`,
  );

const listProviderTopSchoolRows = () =>
  qAll<ProviderTopSchoolAnalyticsRow>(
    `SELECT
       s.id,
       s.name,
       s.plan,
       (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) as student_count,
       (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id AND u.role IN ('admin','teacher','parent','student','staff')) as user_count,
       (SELECT COALESCE(SUM(amount_paid), 0) FROM billing_invoices bi WHERE bi.school_id = s.id AND bi.status = 'paid') as revenue
     FROM schools s
     WHERE s.tenant_type = 'school'
     ORDER BY revenue DESC, student_count DESC, user_count DESC
     LIMIT 10`,
  );

const mapProviderPlanDistribution = (rows: ProviderPlanDistributionRow[]) =>
  rows.map((row) => ({
    plan: row.plan,
    count: toProviderAnalyticsNumber(row.count),
  }));

const buildProviderModuleAdoption = (
  rows: ProviderModuleAdoptionRow[],
  totalSchools: number,
): ProviderAnalyticsOverview["moduleAdoption"] => {
  const moduleMap = new Map(
    rows.map((row) => [row.module_key, toProviderAnalyticsNumber(row.enabled_count)]),
  );

  return PLATFORM_MODULE_CATALOG.map((module) => {
    const enabledCount = moduleMap.get(module.key) ?? 0;
    return {
      ...module,
      enabled_count: enabledCount,
      adoption_rate: totalSchools > 0 ? Math.round((enabledCount / totalSchools) * 100) : 0,
    };
  }).sort((left, right) => right.enabled_count - left.enabled_count);
};

const mapProviderTopSchools = (
  rows: ProviderTopSchoolAnalyticsRow[],
): ProviderAnalyticsOverview["topSchools"] =>
  rows.map((row) => ({
    id: row.id,
    name: row.name,
    plan: row.plan,
    student_count: toProviderAnalyticsNumber(row.student_count),
    user_count: toProviderAnalyticsNumber(row.user_count),
    revenue: toProviderAnalyticsNumber(row.revenue),
  }));

export const getProviderAnalyticsOverview = async (): Promise<ProviderAnalyticsOverview> => {
  const [
    monthlySchoolRows,
    monthlyIndividualRows,
    monthlyRevenueRows,
    schoolPlanRows,
    individualPlanRows,
    totalSchoolsRow,
    moduleAdoptionRows,
    topSchoolRows,
    engagement,
  ] = await Promise.all([
    listProviderSchoolCreatedAtRows(),
    listProviderIndividualCreatedAtRows(),
    listProviderPaidInvoiceRevenueRows(),
    listProviderSchoolPlanDistributionRows(),
    listProviderIndividualPlanDistributionRows(),
    readProviderSchoolCount(),
    listProviderModuleAdoptionRows(),
    listProviderTopSchoolRows(),
    getProviderEngagementMetrics(),
  ]);

  const monthlySchools = fillMonthSeries(buildMonthlyCountRows(monthlySchoolRows), ["count"]);

  const monthlyIndividuals = fillMonthSeries(buildMonthlyCountRows(monthlyIndividualRows), [
    "count",
  ]);

  const monthlyRevenue = fillMonthSeries(buildMonthlyRevenueRows(monthlyRevenueRows), ["revenue"]);

  const planDistribution = {
    schools: mapProviderPlanDistribution(schoolPlanRows),
    individuals: mapProviderPlanDistribution(individualPlanRows),
  };

  const totalSchools = toProviderAnalyticsNumber(totalSchoolsRow?.count);

  return {
    monthlySchools,
    monthlyIndividuals,
    monthlyRevenue,
    engagement,
    planDistribution,
    moduleAdoption: buildProviderModuleAdoption(moduleAdoptionRows, totalSchools),
    topSchools: mapProviderTopSchools(topSchoolRows),
  };
};

export const getProviderGrowthOverview = async (): Promise<ProviderGrowthOverview> => {
  const [
    funnel,
    sourceMix,
    inquiryRows,
    applicationRows,
    enrollmentRows,
    schoolRows,
    individualRows,
    recentPipeline,
  ] = await Promise.all([
    qGet<{
      inquiries: number;
      applications: number;
      acceptedApplications: number;
      activeEnrollments: number;
      schoolsCreated: number;
      individualRegistrations: number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM inquiries) AS inquiries,
         (SELECT COUNT(*) FROM applications) AS applications,
         (SELECT COUNT(*) FROM applications WHERE status = 'accepted') AS acceptedApplications,
         (SELECT COUNT(*) FROM enrollments WHERE status = 'active') AS activeEnrollments,
         (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school') AS schoolsCreated,
         (SELECT COUNT(*) FROM individual_accounts) AS individualRegistrations`,
    ),
    qAll<{ source: string; count: number }>(
      `SELECT COALESCE(source, 'unknown') as source, COUNT(*) as count
       FROM inquiries
       GROUP BY COALESCE(source, 'unknown')
       ORDER BY count DESC`,
    ),
    qAll<ProviderAnalyticsCreatedAtRow>("SELECT created_at FROM inquiries"),
    qAll<ProviderAnalyticsCreatedAtRow>("SELECT created_at FROM applications"),
    qAll<ProviderAnalyticsCreatedAtRow>("SELECT created_at FROM enrollments"),
    qAll<ProviderAnalyticsCreatedAtRow>(
      "SELECT created_at FROM schools WHERE tenant_type = 'school'",
    ),
    qAll<ProviderAnalyticsCreatedAtRow>("SELECT created_at FROM individual_accounts"),
    qAll<{
      id: string;
      type: string;
      label: string;
      plan: string;
      created_at: string;
    }>(
      `SELECT
         'school' AS type,
         id,
         name AS label,
         plan,
         created_at
       FROM schools
       WHERE tenant_type = 'school'
       UNION ALL
       SELECT
         'individual' AS type,
         id,
         display_name AS label,
         plan,
         created_at
       FROM individual_accounts
       ORDER BY created_at DESC
       LIMIT 12`,
    ),
  ]);

  const inquiryCounts = new Map(
    buildMonthlyCountRows(inquiryRows).map((row) => [row.month, row.count]),
  );
  const applicationCounts = new Map(
    buildMonthlyCountRows(applicationRows).map((row) => [row.month, row.count]),
  );
  const enrollmentCounts = new Map(
    buildMonthlyCountRows(enrollmentRows).map((row) => [row.month, row.count]),
  );
  const schoolCounts = new Map(
    buildMonthlyCountRows(schoolRows).map((row) => [row.month, row.count]),
  );
  const individualCounts = new Map(
    buildMonthlyCountRows(individualRows).map((row) => [row.month, row.count]),
  );
  const trends = getMonthKeys().map((month) => ({
    month,
    inquiries: inquiryCounts.get(month) ?? 0,
    applications: applicationCounts.get(month) ?? 0,
    enrollments: enrollmentCounts.get(month) ?? 0,
    schools: schoolCounts.get(month) ?? 0,
    individuals: individualCounts.get(month) ?? 0,
  }));

  return {
    funnel: funnel ?? {
      inquiries: 0,
      applications: 0,
      acceptedApplications: 0,
      activeEnrollments: 0,
      schoolsCreated: 0,
      individualRegistrations: 0,
    },
    sourceMix,
    trends,
    recentPipeline,
  };
};

export const getProviderComplianceOverview = async (): Promise<ProviderComplianceOverview> => {
  const currentYear = String(new Date().getUTCFullYear());
  const [
    summary,
    activeSchoolsRow,
    completedThisYearRow,
    recentActivity,
    reportTypeBreakdown,
    reportYears,
  ] = await Promise.all([
    qGet<{
      total_reports: number;
      submitted_reports: number;
      generated_reports: number;
      pending_reports: number;
      error_reports: number;
    }>(
      `SELECT
         COUNT(*) as total_reports,
         SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as submitted_reports,
         SUM(CASE WHEN status = 'generated' THEN 1 ELSE 0 END) as generated_reports,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_reports,
         SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error_reports
       FROM compliance_exports`,
    ),
    qGet<{ count: number }>(
      "SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school' AND status IN ('trial','active')",
    ),
    qGet<{ count: number }>(
      `SELECT COUNT(DISTINCT school_id || ':' || report_type) as count
         FROM compliance_exports
         WHERE report_year = ? AND status IN ('generated', 'submitted')`,
      [currentYear],
    ),
    qAll<{
      id: string;
      report_type: string;
      report_year: string;
      status: string;
      generated_at: string;
      submitted_at?: string | null;
      notes?: string | null;
      school_name?: string | null;
      generated_by_name?: string | null;
    }>(
      `SELECT
         ce.id,
         ce.report_type,
         ce.report_year,
         ce.status,
         ce.generated_at,
         ce.submitted_at,
         ce.notes,
         s.name as school_name,
         u.name as generated_by_name
       FROM compliance_exports ce
       LEFT JOIN schools s ON ce.school_id = s.id
       LEFT JOIN users u ON ce.generated_by = u.id
       ORDER BY COALESCE(ce.submitted_at, ce.generated_at) DESC
       LIMIT 20`,
    ),
    qAll<{
      report_type: string;
      submitted: number;
      generated: number;
      pending: number;
      errors: number;
    }>(
      `SELECT
         report_type,
         SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as submitted,
         SUM(CASE WHEN status = 'generated' THEN 1 ELSE 0 END) as generated,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
         SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors
       FROM compliance_exports
       GROUP BY report_type
       ORDER BY report_type ASC`,
    ),
    qAll<{ report_year: string }>(
      `SELECT DISTINCT report_year
       FROM compliance_exports
       WHERE report_year IS NOT NULL AND TRIM(report_year) <> ''
       ORDER BY report_year DESC`,
    ),
  ]);

  const activeSchools = activeSchoolsRow?.count ?? 0;
  const completedThisYear = completedThisYearRow?.count ?? 0;
  const expectedThisYear = activeSchools * COMPLIANCE_REPORT_TYPES.length;

  return {
    summary: summary ?? {
      total_reports: 0,
      submitted_reports: 0,
      generated_reports: 0,
      pending_reports: 0,
      error_reports: 0,
    },
    missing_reports: Math.max(expectedThisYear - completedThisYear, 0),
    expected_reports_this_year: expectedThisYear,
    reportTypeBreakdown,
    recentActivity,
    reportTypes: [...COMPLIANCE_REPORT_TYPES],
    reportYears: reportYears.length > 0 ? reportYears.map((row) => row.report_year) : [currentYear],
    currentYear,
  };
};

export const listProviderComplianceReports = async (filters?: {
  report_type?: string;
  status?: string;
  year?: string;
}): Promise<ProviderComplianceReport[]> => {
  const params: Array<string> = [];
  let sql = `SELECT
      ce.id,
      ce.report_type,
      ce.report_year,
      ce.status,
      ce.file_url,
      ce.generated_by,
      ce.generated_at,
      ce.submitted_at,
      ce.notes,
      ce.school_id,
      s.name as school_name,
      u.name as generated_by_name
    FROM compliance_exports ce
    LEFT JOIN schools s ON ce.school_id = s.id
    LEFT JOIN users u ON ce.generated_by = u.id
    WHERE 1 = 1`;

  if (isOneOf(COMPLIANCE_REPORT_TYPES, filters?.report_type)) {
    sql += " AND ce.report_type = ?";
    params.push(filters.report_type);
  }
  if (filters?.status?.trim()) {
    sql += " AND ce.status = ?";
    params.push(filters.status.trim());
  }
  if (filters?.year?.trim()) {
    sql += " AND ce.report_year = ?";
    params.push(filters.year.trim());
  }
  sql += " ORDER BY COALESCE(ce.submitted_at, ce.generated_at) DESC";
  return qAll<ProviderComplianceReport>(sql, params);
};

export const getProviderMarketplaceOverview = async (): Promise<ProviderMarketplaceOverview> => {
  await ensureProviderModuleCatalogSeeded();
  const [totalSchoolsRow, rows] = await Promise.all([
    qGet<{ count: number }>("SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school'"),
    qAll<{
      module_key: string;
      featured: number;
      badge: string | null;
      tagline: string | null;
      marketing_copy: string | null;
      accent: string | null;
      plan_availability_json: string;
      sort_order: number;
      updated_at: string;
      enabled_count: number;
    }>(
      `SELECT
       pmc.module_key,
       pmc.featured,
       pmc.badge,
       pmc.tagline,
       pmc.marketing_copy,
       pmc.accent,
       pmc.plan_availability_json,
       pmc.sort_order,
       pmc.updated_at,
       COALESCE(mc.enabled_count, 0) as enabled_count
     FROM provider_module_catalog pmc
     LEFT JOIN (
       SELECT module_key, COUNT(*) as enabled_count
       FROM module_config
       WHERE is_enabled = 1
       GROUP BY module_key
     ) mc ON mc.module_key = pmc.module_key
     ORDER BY pmc.sort_order ASC, pmc.module_key ASC`,
    ),
  ]);
  const totalSchools = totalSchoolsRow?.count ?? 0;

  const catalog = rows.map((row) => {
    const module = PLATFORM_MODULE_CATALOG.find((item) => item.key === row.module_key);
    return {
      key: row.module_key,
      label: module?.label ?? row.module_key,
      description: module?.description ?? row.marketing_copy ?? "",
      category: module?.category ?? "Platform",
      featured: row.featured === 1,
      badge: row.badge,
      tagline: row.tagline,
      marketing_copy: row.marketing_copy,
      accent: row.accent,
      plan_availability: parseJson<string[]>(row.plan_availability_json, [...VALID_PLANS]),
      sort_order: row.sort_order,
      enabled_count: Number(row.enabled_count ?? 0),
      adoption_rate:
        totalSchools > 0 ? Math.round((Number(row.enabled_count ?? 0) / totalSchools) * 100) : 0,
      updated_at: row.updated_at,
    };
  });

  return {
    totalSchools,
    modules: catalog,
    featured: catalog.filter((module) => module.featured),
  };
};

export const updateProviderModuleCatalog = async (
  moduleKey: string,
  input: {
    featured?: boolean;
    badge?: string | null;
    tagline?: string | null;
    marketing_copy?: string | null;
    accent?: string | null;
    plan_availability?: BillingPlan[];
    sort_order?: number;
  },
  actorId: string,
) => {
  await ensureProviderModuleCatalogSeeded();
  const exists = PLATFORM_MODULE_CATALOG.some((module) => module.key === moduleKey);
  if (!exists) {
    throw new AppError("Unknown module key.", 404);
  }

  const planAvailability =
    input.plan_availability?.filter((plan) => VALID_PLANS.includes(plan)) ?? undefined;

  await qRun(
    `UPDATE provider_module_catalog
     SET featured = COALESCE(?, featured),
         badge = COALESCE(?, badge),
         tagline = COALESCE(?, tagline),
         marketing_copy = COALESCE(?, marketing_copy),
         accent = COALESCE(?, accent),
         plan_availability_json = COALESCE(?, plan_availability_json),
         sort_order = COALESCE(?, sort_order),
         updated_at = CURRENT_TIMESTAMP
     WHERE module_key = ?`,
    [
      input.featured === undefined ? null : input.featured ? 1 : 0,
      input.badge === undefined ? null : input.badge,
      input.tagline === undefined ? null : input.tagline,
      input.marketing_copy === undefined ? null : input.marketing_copy,
      input.accent === undefined ? null : input.accent,
      planAvailability === undefined ? null : JSON.stringify(planAvailability),
      input.sort_order ?? null,
      moduleKey,
    ],
  );

  await qRun(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       school_id
     ) VALUES (?, ?, 'MARKETPLACE_MODULE_UPDATED', 'PROVIDER_MARKETPLACE_MODULE', ?, ?, 'platform')`,
    [uuidv4(), actorId, moduleKey, `Provider marketplace module "${moduleKey}" was updated.`],
  );

  emitProviderActivityUpdated({
    entity_type: "PROVIDER_MARKETPLACE_MODULE",
    entity_id: moduleKey,
    action: "MARKETPLACE_MODULE_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "marketplace.module_updated",
    event_source: "server",
    user_id: actorId,
    route: "/provider/marketplace/modules",
    entity_type: "provider_marketplace_module",
    entity_id: moduleKey,
    metadata: {
      featured: input.featured ?? null,
      badge_updated: input.badge !== undefined,
      tagline_updated: input.tagline !== undefined,
      marketing_copy_updated: input.marketing_copy !== undefined,
      accent_updated: input.accent !== undefined,
      plan_availability_updated: input.plan_availability !== undefined,
      sort_order_updated: input.sort_order !== undefined,
    },
  });

  return (await getProviderMarketplaceOverview()).modules.find(
    (module) => module.key === moduleKey,
  );
};

export const listProviderBroadcastTargets = async (filters?: {
  q?: string;
  limit?: number;
}): Promise<ProviderBroadcastTargetsResponse> => {
  const limit = Math.min(Math.max(Number(filters?.limit ?? 200), 1), 500);
  const searchTerm = filters?.q?.trim();
  const schoolParams: Array<string | number> = [];
  const individualParams: Array<string | number> = [];
  const schoolCountParams: string[] = [];
  const individualCountParams: string[] = [];
  let schoolSearchClause = "";
  let individualSearchClause = "";

  if (searchTerm) {
    const likeTerm = `%${searchTerm}%`;
    schoolSearchClause = " AND (name LIKE ? OR admin_email LIKE ?)";
    schoolParams.push(likeTerm, likeTerm);
    schoolCountParams.push(likeTerm, likeTerm);
    individualSearchClause = " AND (ia.display_name LIKE ? OR u.email LIKE ?)";
    individualParams.push(likeTerm, likeTerm);
    individualCountParams.push(likeTerm, likeTerm);
  }

  schoolParams.push(limit);
  individualParams.push(limit);

  const [schools, individuals, schoolCountRow, individualCountRow] = await Promise.all([
    qAll<SchoolBroadcastTargetRow>(
      `${schoolBroadcastTargetSelect}${schoolSearchClause}
       ORDER BY LOWER(name) ASC
       LIMIT ?`,
      schoolParams,
    ),
    qAll<IndividualBroadcastTargetRow>(
      `${individualBroadcastTargetSelect}${individualSearchClause}
       ORDER BY LOWER(ia.display_name) ASC
       LIMIT ?`,
      individualParams,
    ),
    qGet<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM schools
       WHERE tenant_type = 'school'
         AND status IN ('trial','active')${schoolSearchClause}`,
      schoolCountParams,
    ),
    qGet<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM individual_accounts ia
       LEFT JOIN users u ON u.id = ia.user_id
       WHERE ia.status IN ('trial','active')${individualSearchClause}`,
      individualCountParams,
    ),
  ]);

  return {
    schools: schools.map((school) => ({
      id: school.id,
      audience: "school",
      label: school.name,
      secondary: school.admin_email,
      plan: school.plan,
      status: school.status,
    })),
    individuals: individuals.map((account) => ({
      id: account.id,
      audience: "individual",
      label: account.display_name,
      secondary: account.email,
      plan: account.plan,
      status: account.status,
    })),
    school_count: Number(schoolCountRow?.count ?? 0),
    individual_count: Number(individualCountRow?.count ?? 0),
    generated_at: new Date().toISOString(),
  };
};

export const previewProviderBroadcast = async (
  input: ProviderBroadcastPreviewRequest,
): Promise<ProviderBroadcastPreview> => {
  return (await resolveProviderBroadcastTargeting(input)).preview;
};

export const listProviderBroadcasts = async (limit = 100): Promise<ProviderBroadcastRow[]> => {
  const rows = await qAll<{
    id: string;
    title: string;
    message: string;
    type: "info" | "warning" | "success" | "error";
    audience: "schools" | "individuals" | "all";
    filters_json?: string | null;
    target_count: number;
    delivered_count: number;
    failed_count: number;
    created_at: string;
    created_by_name?: string | null;
  }>(
    `SELECT
       pb.id,
       pb.title,
       pb.message,
       pb.type,
       pb.audience,
       pb.filters_json,
       pb.target_count,
       pb.delivered_count,
       pb.failed_count,
       pb.created_at,
       pb.created_by,
       u.name as created_by_name
     FROM provider_broadcasts pb
     LEFT JOIN users u ON pb.created_by = u.id
     ORDER BY pb.created_at DESC
     LIMIT ?`,
    [limit],
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    message: row.message,
    type: row.type,
    audience: row.audience,
    filters: parseJson(row.filters_json, {
      school_ids: [],
      individual_account_ids: [],
    }),
    target_count: row.target_count,
    delivered_count: row.delivered_count,
    failed_count: row.failed_count,
    created_at: row.created_at,
    created_by_name: row.created_by_name ?? null,
  }));
};

export const createProviderBroadcast = async (
  input: Partial<ProviderCreateBroadcastRequest>,
  actorId: string,
): Promise<ProviderBroadcastRow> => {
  const title = input.title?.trim();
  const message = input.message?.trim();
  if (!(title && message)) {
    throw new AppError("Title and message are required.", 400);
  }

  const audience = normalizeBroadcastAudience(input.audience);
  const type = normalizeBroadcastType(input.type);
  const targeting = await resolveProviderBroadcastTargeting({
    audience,
    target_mode: input.target_mode,
    school_ids: input.school_ids,
    individual_account_ids: input.individual_account_ids,
  });
  const filters = targeting.preview.filters;
  const schoolTargets = targeting.schoolTargets;
  const individualTargets = targeting.individualTargets;
  const broadcastId = uuidv4();
  const targetCount = targeting.preview.target_count;

  if (targetCount < 1) {
    throw new AppError("No active broadcast targets matched this audience.", 400);
  }

  await knex.transaction(async (trx) => {
    await trx.raw(
      `INSERT INTO provider_broadcasts (
         id,
         title,
         message,
         type,
         audience,
         filters_json,
         target_count,
         delivered_count,
         failed_count,
         created_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        broadcastId,
        title,
        message,
        type,
        audience,
        JSON.stringify(filters),
        targetCount,
        targetCount,
        actorId,
      ],
    );

    const notificationSql = `INSERT INTO notifications (
         id,
         user_id,
         title,
         message,
         type,
         school_id,
         individual_account_id,
         broadcast_id,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`;

    for (const school of schoolTargets) {
      await trx.raw(notificationSql, [
        uuidv4(),
        null,
        title,
        message,
        type,
        school.id,
        null,
        broadcastId,
      ]);
    }

    for (const account of individualTargets) {
      await trx.raw(notificationSql, [
        uuidv4(),
        account.user_id ?? null,
        title,
        message,
        type,
        null,
        account.id,
        broadcastId,
      ]);
    }

    await trx.raw(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'BROADCAST_SENT', 'PROVIDER_BROADCAST', ?, ?, ?)`,
      [
        uuidv4(),
        actorId,
        broadcastId,
        `Provider broadcast "${title}" sent to ${targetCount} targets.`,
        "platform",
      ],
    );
  });

  emitBroadcastProgress("platform", {
    broadcast_id: broadcastId,
    delivered_count: targetCount,
    failed_count: 0,
    target_count: targetCount,
  });
  emitProviderActivityUpdated({
    entity_type: "PROVIDER_BROADCAST",
    entity_id: broadcastId,
    action: "BROADCAST_SENT",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "broadcast.sent",
    event_source: "server",
    user_id: actorId,
    route: "/provider/broadcasts",
    entity_type: "provider_broadcast",
    entity_id: broadcastId,
    metadata: {
      audience,
      target_mode: targeting.preview.target_mode,
      target_count: targetCount,
    },
  });

  for (const school of schoolTargets) {
    if (!school.admin_email) {
      continue;
    }
    enqueueBroadcastEmail({
      to: school.admin_email,
      subject: `[EduFlow] ${title}`,
      html: announcementEmail(title, message, school.name),
      text: `${title}\n\n${message}`,
    });
  }

  for (const account of individualTargets) {
    if (!account.email) {
      continue;
    }
    enqueueBroadcastEmail({
      to: account.email,
      subject: `[EduFlow] ${title}`,
      html: announcementEmail(title, message, "EduFlow Direct"),
      text: `${title}\n\n${message}`,
    });
  }

  return {
    id: broadcastId,
    title,
    message,
    type,
    audience,
    filters,
    target_count: targetCount,
    delivered_count: targetCount,
    failed_count: 0,
  };
};

export const getProviderSupportSummary = async (): Promise<ProviderSupportSummary> => {
  const row = await qGet<ProviderSupportSummaryRow>(
    `SELECT
       SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
       SUM(CASE WHEN status = 'in-progress' THEN 1 ELSE 0 END) as inProgress,
       SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
       COUNT(*) as total,
       SUM(CASE WHEN individual_account_id IS NULL THEN 1 ELSE 0 END) as schoolTickets,
       SUM(CASE WHEN individual_account_id IS NOT NULL THEN 1 ELSE 0 END) as individualTickets,
       SUM(CASE WHEN assigned_provider_id IS NULL AND status IN ('open', 'in-progress') THEN 1 ELSE 0 END) as unassigned,
       SUM(CASE WHEN status IN ('open','in-progress') AND datetime(created_at) <= datetime('now', '-48 hours') THEN 1 ELSE 0 END) as slaBreached,
       SUM(CASE WHEN status IN ('open','in-progress')
                  AND datetime(created_at) <= datetime('now', '-24 hours')
                  AND datetime(created_at) > datetime('now', '-48 hours')
                THEN 1 ELSE 0 END) as dueWithin24Hours,
       AVG(
         CASE
           WHEN resolved_at IS NOT NULL THEN (julianday(resolved_at) - julianday(created_at)) * 24
           ELSE NULL
         END
       ) as averageResolutionHours,
       AVG(
         CASE
           WHEN updated_at IS NOT NULL THEN (julianday(updated_at) - julianday(created_at)) * 24
           ELSE NULL
         END
       ) as averageFirstResponseHours
     FROM support_tickets`,
  );

  return {
    open: Number(row?.open ?? 0),
    inProgress: Number(row?.inProgress ?? 0),
    resolved: Number(row?.resolved ?? 0),
    total: Number(row?.total ?? 0),
    schoolTickets: Number(row?.schoolTickets ?? 0),
    individualTickets: Number(row?.individualTickets ?? 0),
    unassigned: Number(row?.unassigned ?? 0),
    slaBreached: Number(row?.slaBreached ?? 0),
    dueWithin24Hours: Number(row?.dueWithin24Hours ?? 0),
    averageResolutionHours: Number(row?.averageResolutionHours ?? 0),
    averageFirstResponseHours: Number(row?.averageFirstResponseHours ?? 0),
  };
};

export const listProviderSupportAssignees = async (): Promise<ProviderSupportAssigneeOption[]> => {
  return qAll<ProviderSupportAssigneeOption>(
    `SELECT id, COALESCE(NULLIF(TRIM(name), ''), email) as name, email
     FROM users
     WHERE role = 'provider'
       AND COALESCE(is_super_admin, 0) = 1
       AND COALESCE(is_active, 1) = 1
     ORDER BY COALESCE(NULLIF(TRIM(name), ''), email) COLLATE NOCASE ASC`,
  );
};

export const listProviderSupportTickets = async (filters?: {
  q?: string;
  audience?: string;
  school_id?: string;
  status?: string;
  priority?: string;
}): Promise<ProviderSupportTicketRow[]> => {
  const params: Array<string> = [];
  let sql = `SELECT
      st.id,
      st.user_id,
      st.subject,
      st.category,
      st.priority,
      st.message,
      st.status,
      st.school_id,
      st.individual_account_id,
      st.created_at,
      st.updated_at,
      st.assigned_provider_id,
      st.resolution_notes,
      st.resolved_at,
      u.name as user_name,
      u.email as user_email,
      u.role as user_role,
      s.name as school_name,
      ia.display_name as individual_account_name,
      assignee.name as assigned_provider_name,
      CASE WHEN st.individual_account_id IS NOT NULL THEN 'individual' ELSE 'school' END as audience
    FROM support_tickets st
    LEFT JOIN users u ON st.user_id = u.id
    LEFT JOIN schools s ON st.school_id = s.id AND s.tenant_type = 'school'
    LEFT JOIN individual_accounts ia ON st.individual_account_id = ia.id
    LEFT JOIN users assignee ON assignee.id = st.assigned_provider_id
    WHERE 1 = 1`;

  if (filters?.q?.trim()) {
    sql +=
      " AND (st.subject LIKE ? OR st.message LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR s.name LIKE ? OR ia.display_name LIKE ?)";
    const term = `%${filters.q.trim()}%`;
    params.push(term, term, term, term, term, term);
  }

  if (filters?.audience && ["school", "individual"].includes(filters.audience)) {
    sql +=
      filters.audience === "individual"
        ? " AND st.individual_account_id IS NOT NULL"
        : " AND st.individual_account_id IS NULL";
  }

  if (filters?.school_id?.trim()) {
    sql += " AND st.school_id = ?";
    params.push(filters.school_id.trim());
  }

  const status = normalizeTicketStatus(filters?.status);
  if (status) {
    sql += " AND st.status = ?";
    params.push(status);
  }

  const priority = normalizeTicketPriority(filters?.priority);
  if (priority) {
    sql += " AND st.priority = ?";
    params.push(priority);
  }

  sql +=
    " ORDER BY CASE WHEN st.status IN ('open','in-progress') THEN 0 ELSE 1 END, st.created_at DESC LIMIT 250";
  return qAll<ProviderSupportTicketDetailRow>(sql, params);
};

export const updateProviderSupportTicket = async (
  ticketId: string,
  input: {
    status?: string;
    priority?: string;
    assigned_provider_id?: string | null;
    resolution_notes?: string | null;
  },
  actorId: string,
): Promise<ProviderSupportTicketRow | undefined> => {
  const existing = await qGet<ProviderSupportTicketIdentityRow>(
    `SELECT id, status, school_id, individual_account_id
     FROM support_tickets
     WHERE id = ?`,
    [ticketId],
  );
  if (!existing) {
    throw new AppError("Ticket not found.", 404);
  }

  const status = normalizeTicketStatus(input.status);
  const priority = normalizeTicketPriority(input.priority);
  const assignedProviderId = await normalizeAssignableProviderOwnerId(input.assigned_provider_id);
  const resolvedAt =
    status === "resolved" || status === "closed"
      ? new Date().toISOString()
      : status && (existing.status === "resolved" || existing.status === "closed")
        ? null
        : undefined;
  const hasAssignedProviderUpdate = assignedProviderId !== undefined ? 1 : 0;
  const hasResolutionNotesUpdate = input.resolution_notes !== undefined ? 1 : 0;
  const hasResolvedAtUpdate = resolvedAt !== undefined ? 1 : 0;

  await qRun(
    `UPDATE support_tickets
     SET status = COALESCE(?, status),
         priority = COALESCE(?, priority),
         assigned_provider_id = CASE WHEN ? = 1 THEN ? ELSE assigned_provider_id END,
         resolution_notes = CASE WHEN ? = 1 THEN ? ELSE resolution_notes END,
         resolved_at = CASE WHEN ? = 1 THEN ? ELSE resolved_at END,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      status ?? null,
      priority ?? null,
      hasAssignedProviderUpdate,
      assignedProviderId ?? null,
      hasResolutionNotesUpdate,
      input.resolution_notes ?? null,
      hasResolvedAtUpdate,
      resolvedAt ?? null,
      ticketId,
    ],
  );

  const actionDetails = [
    status ? `status=${status}` : null,
    priority ? `priority=${priority}` : null,
    assignedProviderId !== undefined ? "assignee_updated=true" : null,
    input.resolution_notes !== undefined ? "resolution_notes_updated=true" : null,
  ]
    .filter((detail): detail is string => detail !== null)
    .join(", ");

  await qRun(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       school_id,
       individual_account_id
     ) VALUES (?, ?, 'SUPPORT_TICKET_UPDATED', 'SUPPORT_TICKET', ?, ?, ?, ?)`,
    [
      uuidv4(),
      actorId,
      ticketId,
      actionDetails || "Provider support ticket updated.",
      existing.school_id ?? "platform",
      existing.individual_account_id ?? null,
    ],
  );

  emitProviderActivityUpdated({
    entity_type: "SUPPORT_TICKET",
    entity_id: ticketId,
    action: "SUPPORT_TICKET_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "support.ticket_updated",
    event_source: "server",
    user_id: actorId,
    route: "/provider/support/tickets",
    entity_type: "support_ticket",
    entity_id: ticketId,
    metadata: {
      status: status ?? existing.status,
      priority: priority ?? null,
      assignee_updated: assignedProviderId !== undefined,
      resolution_notes_updated: input.resolution_notes !== undefined,
      audience: existing.individual_account_id ? "individual" : "school",
    },
  });

  return qGet<ProviderSupportTicketDetailRow>(
    `SELECT
       st.id,
       st.subject,
       st.category,
       st.priority,
       st.message,
       st.status,
       st.created_at,
       st.updated_at,
       st.assigned_provider_id,
       st.resolution_notes,
       st.resolved_at,
       u.name as user_name,
       u.email as user_email,
       s.name as school_name,
       ia.display_name as individual_account_name,
       assignee.name as assigned_provider_name,
       CASE WHEN st.individual_account_id IS NOT NULL THEN 'individual' ELSE 'school' END as audience
     FROM support_tickets st
     LEFT JOIN users u ON st.user_id = u.id
     LEFT JOIN schools s ON st.school_id = s.id AND s.tenant_type = 'school'
     LEFT JOIN individual_accounts ia ON st.individual_account_id = ia.id
     LEFT JOIN users assignee ON assignee.id = st.assigned_provider_id
     WHERE st.id = ?`,
    [ticketId],
  );
};

export const getProviderSettingsOverview = async (
  userId: string,
): Promise<ProviderSettingsOverview> => {
  const user = await qGet<{ id: string; name: string | null; email: string }>(
    "SELECT id, name, email FROM users WHERE id = ? AND role = 'provider'",
    [userId],
  );
  if (!user) {
    throw new AppError("Provider profile not found.", 404);
  }

  const webhookWindowStart = formatUtcSqlTimestamp(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000));
  const [profile, webhooks, deliveries, recentDeliveries, theme, integrations, readiness] =
    await Promise.all([
      qGet<{
        display_name: string | null;
        company_name: string | null;
        support_email: string | null;
      }>(
        `SELECT display_name, company_name, support_email
       FROM provider_profiles
       WHERE user_id = ?`,
        [userId],
      ),
      qGet<{
        total_webhooks: number;
        active_webhooks: number | null;
      }>(
        `SELECT
         COUNT(*) as total_webhooks,
         SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_webhooks
       FROM webhooks`,
      ),
      qGet<{
        total_deliveries: number;
        successful_deliveries: number | null;
        failed_deliveries: number | null;
      }>(
        `SELECT
       COUNT(*) as total_deliveries,
         SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successful_deliveries,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_deliveries
       FROM webhook_deliveries
       WHERE created_at >= ?`,
        [webhookWindowStart],
      ),
      qAll<ProviderWebhookDeliveryRow>(
        `SELECT
         wd.id,
         wd.event,
         wd.status,
         wd.response_status,
         wd.error_message,
         wd.created_at,
         w.name as webhook_name
       FROM webhook_deliveries wd
       LEFT JOIN webhooks w ON wd.webhook_id = w.id
       ORDER BY wd.created_at DESC
       LIMIT 12`,
      ),
      readPlatformSetting("provider_theme", PROVIDER_THEME_FALLBACK),
      getProviderIntegrationSummaries(),
      getProviderReadinessSnapshot(),
    ]);
  const healthyIntegrations = integrations.filter(
    (integration) => integration.state === "healthy",
  ).length;
  const degradedIntegrations = integrations.filter(
    (integration) => integration.state === "degraded" || integration.state === "error",
  ).length;
  const missingIntegrations = integrations.filter(
    (integration) => integration.state === "missing",
  ).length;

  return {
    profile: {
      display_name: profile?.display_name || user.name || "Provider Operator",
      company_name: profile?.company_name || "EduFlow Pro",
      support_email: profile?.support_email || user.email,
      login_email: user.email,
    },
    theme: buildProviderTheme(theme),
    integrations,
    integration_posture: {
      configured: integrations.filter((integration) => integration.configured).length,
      healthy: healthyIntegrations,
      degraded: degradedIntegrations,
      missing: missingIntegrations,
    },
    webhook_observability: {
      total_webhooks: webhooks?.total_webhooks ?? 0,
      active_webhooks: webhooks?.active_webhooks ?? 0,
      total_deliveries: deliveries?.total_deliveries ?? 0,
      successful_deliveries: deliveries?.successful_deliveries ?? 0,
      failed_deliveries: deliveries?.failed_deliveries ?? 0,
      success_rate:
        (deliveries?.total_deliveries ?? 0) > 0
          ? Math.round(
              ((deliveries?.successful_deliveries ?? 0) / (deliveries?.total_deliveries ?? 1)) *
                100,
            )
          : 0,
      recent_deliveries: recentDeliveries,
    },
    readiness,
  };
};

export const updateProviderProfileSettings = async (
  userId: string,
  input: {
    display_name?: string;
    company_name?: string;
    support_email?: string;
  },
): Promise<ProviderSettingsOverview["profile"]> => {
  const user = await qGet<{ id: string }>(
    "SELECT id FROM users WHERE id = ? AND role = 'provider'",
    [userId],
  );
  if (!user) {
    throw new AppError("Provider profile not found.", 404);
  }

  await knex.transaction(async (trx) => {
    await trx.raw(
      `INSERT INTO provider_profiles (
         user_id,
         display_name,
         company_name,
         support_email,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         display_name = COALESCE(excluded.display_name, provider_profiles.display_name),
         company_name = COALESCE(excluded.company_name, provider_profiles.company_name),
         support_email = COALESCE(excluded.support_email, provider_profiles.support_email),
         updated_at = CURRENT_TIMESTAMP`,
      [
        userId,
        input.display_name?.trim() || null,
        input.company_name?.trim() || null,
        input.support_email?.trim().toLowerCase() || null,
      ],
    );

    if (input.display_name?.trim()) {
      await trx.raw("UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
        input.display_name.trim(),
        userId,
      ]);
    }
  });

  const updatedFields = [
    input.display_name?.trim() ? "display_name" : null,
    input.company_name?.trim() ? "company_name" : null,
    input.support_email?.trim() ? "support_email" : null,
  ].filter((field): field is string => field !== null);
  const details =
    updatedFields.length > 0
      ? `Provider profile settings updated: ${updatedFields.join(", ")}.`
      : "Provider profile settings saved.";

  await qRun(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       school_id
     ) VALUES (?, ?, 'PROVIDER_SETTINGS_PROFILE_UPDATED', 'PROVIDER_SETTINGS', ?, ?, 'platform')`,
    [uuidv4(), userId, userId, details],
  );

  emitProviderActivityUpdated({
    entity_type: "PROVIDER_SETTINGS",
    entity_id: userId,
    action: "PROVIDER_SETTINGS_PROFILE_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "settings.profile_updated",
    event_source: "server",
    user_id: userId,
    route: "/provider/settings/profile",
    entity_type: "provider_settings",
    entity_id: userId,
    metadata: {
      display_name_updated: updatedFields.includes("display_name"),
      company_name_updated: updatedFields.includes("company_name"),
      support_email_updated: updatedFields.includes("support_email"),
      updated_field_count: updatedFields.length,
    },
  });

  return (await getProviderSettingsOverview(userId)).profile;
};

export const updateProviderThemeSettings = async (
  userId: string,
  input: Partial<typeof PROVIDER_THEME_FALLBACK>,
) => {
  const current = (await readPlatformSetting(
    "provider_theme",
    PROVIDER_THEME_FALLBACK,
  )) as typeof PROVIDER_THEME_FALLBACK;
  const next = buildProviderTheme({
    ...current,
    ...input,
  });
  await writePlatformSetting("provider_theme", next, userId);

  const updatedFields = (Object.keys(input) as ProviderThemeSettingKey[]).filter(
    (field) => input[field] !== undefined,
  );
  const details =
    updatedFields.length > 0
      ? `Provider theme settings updated: ${updatedFields.join(", ")}.`
      : "Provider theme settings saved.";

  await qRun(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       school_id
     ) VALUES (?, ?, 'PROVIDER_SETTINGS_THEME_UPDATED', 'PROVIDER_SETTINGS', ?, ?, 'platform')`,
    [uuidv4(), userId, "provider_theme", details],
  );

  emitProviderActivityUpdated({
    entity_type: "PROVIDER_SETTINGS",
    entity_id: "provider_theme",
    action: "PROVIDER_SETTINGS_THEME_UPDATED",
    created_at: new Date().toISOString(),
  });

  trackAnalyticsEvent({
    event_name: "settings.theme_updated",
    event_source: "server",
    user_id: userId,
    route: "/provider/settings/theme",
    entity_type: "provider_settings",
    entity_id: "provider_theme",
    metadata: {
      primary_updated: input.primary !== undefined,
      page_bg_updated: input.pageBg !== undefined,
      accent_updated: input.accent !== undefined,
      updated_field_count: updatedFields.length,
    },
  });

  return next;
};
