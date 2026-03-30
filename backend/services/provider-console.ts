import bcrypt from "bcryptjs";
import config from "../config";
import crypto from "crypto";
import db from "../db";
import { v4 as uuidv4 } from "uuid";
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
import { provisionIndividualWorkspace } from "../utils/individual-workspace";
import { passwordResetEmail, sendEmail } from "../utils/email";
import { AppError } from "../utils/error-handler";
import type { BillingPlan } from "../types/billing";

const VALID_PLANS = ["starter", "professional", "enterprise"] as const;
const VALID_SCHOOL_STATUSES = [
  "trial",
  "active",
  "suspended",
  "cancelled",
] as const;
const VALID_ACCOUNT_STATUSES = [
  "trial",
  "active",
  "suspended",
  "cancelled",
] as const;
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
const VALID_TICKET_STATUSES = [
  "open",
  "in-progress",
  "resolved",
  "closed",
] as const;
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

const PLAN_DEFAULTS: Record<
  BillingPlan,
  { max_students: number; max_teachers: number }
> = {
  starter: { max_students: 500, max_teachers: 50 },
  professional: { max_students: 2000, max_teachers: 200 },
  enterprise: { max_students: 10000, max_teachers: 500 },
};

export const PROVIDER_THEME_FALLBACK = {
  primary: "#72d5db",
  primaryGlow: "rgba(114, 213, 219, 0.34)",
  pageBg: "#091117",
  headerBg: "rgba(13, 23, 32, 0.82)",
  sidebarBg: "rgba(10, 18, 26, 0.76)",
  sidebarAccent: "#17212b",
  text: "#f4efe7",
  textMuted: "#9fb0bd",
  border: "rgba(174, 190, 204, 0.18)",
  glassBorder: "rgba(255, 244, 220, 0.08)",
  glassShadow: "0 18px 64px rgba(0, 0, 0, 0.28)",
  subnavBg: "rgba(20, 29, 39, 0.92)",
  subnavText: "#f8f4ec",
  footerBg: "rgba(14, 22, 30, 0.92)",
  footerText: "#d9d2c6",
  radius: 28,
  accent: "#d6b780",
  chrome: "#111a22",
};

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

const ensureUniqueSchoolSlug = (baseLabel: string) => {
  const baseSlug = slugify(baseLabel) || "school";
  let slug = baseSlug;
  let attempt = 1;

  while (db.prepare("SELECT id FROM schools WHERE slug = ?").get(slug)) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  return slug;
};

const generateTemporaryPassword = () =>
  `Adm!${Math.random().toString(36).slice(2, 8)}${Date.now()
    .toString(36)
    .slice(-4)}`;

const normalizePlan = (value: unknown): BillingPlan => {
  return VALID_PLANS.includes(value as BillingPlan)
    ? (value as BillingPlan)
    : "starter";
};

const normalizeTicketStatus = (value: unknown) => {
  if (!value) return undefined;
  return VALID_TICKET_STATUSES.includes(value as never)
    ? (value as (typeof VALID_TICKET_STATUSES)[number])
    : undefined;
};

const normalizeTicketPriority = (value: unknown) => {
  if (!value) return undefined;
  return VALID_TICKET_PRIORITIES.includes(value as never)
    ? (value as (typeof VALID_TICKET_PRIORITIES)[number])
    : undefined;
};

const normalizeBroadcastType = (
  value: unknown,
): (typeof VALID_BROADCAST_TYPES)[number] => {
  return VALID_BROADCAST_TYPES.includes(value as never)
    ? (value as (typeof VALID_BROADCAST_TYPES)[number])
    : "info";
};

const normalizeBroadcastAudience = (
  value: unknown,
): (typeof VALID_BROADCAST_AUDIENCES)[number] => {
  return VALID_BROADCAST_AUDIENCES.includes(value as never)
    ? (value as (typeof VALID_BROADCAST_AUDIENCES)[number])
    : "all";
};

const normalizeBillingEventType = (
  value: unknown,
): (typeof VALID_BILLING_EVENTS)[number] => {
  if (!VALID_BILLING_EVENTS.includes(value as never)) {
    throw new AppError("Invalid billing event type.", 400);
  }
  return value as (typeof VALID_BILLING_EVENTS)[number];
};

const getMonthKeys = (count = 12) => {
  const months: string[] = [];
  const now = new Date();
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1),
    );
    months.push(
      `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
    );
  }
  return months;
};

const fillMonthSeries = <
  T extends { month: string } & Record<string, string | number | null>,
>(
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

const readPlatformSetting = <T>(key: string, fallback: T) => {
  const row = db
    .prepare("SELECT value FROM platform_settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return parseJson(row?.value, fallback);
};

const writePlatformSetting = (key: string, value: unknown, updatedBy: string) => {
  db.prepare(
    `INSERT INTO platform_settings (key, value, updated_by, updated_at)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_by = excluded.updated_by,
       updated_at = CURRENT_TIMESTAMP`,
  ).run(key, JSON.stringify(value), updatedBy);
};

const ensureProviderModuleCatalogSeeded = () => {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO provider_module_catalog (
       module_key,
       featured,
       badge,
       tagline,
       marketing_copy,
       accent,
       plan_availability_json,
       sort_order
     ) VALUES (?, 0, ?, ?, ?, ?, '["starter","professional","enterprise"]', ?)`,
  );

  PLATFORM_MODULE_CATALOG.forEach((module, index) => {
    stmt.run(
      module.key,
      module.category,
      module.label,
      module.description,
      index % 3 === 0 ? "#72d5db" : index % 3 === 1 ? "#d6b780" : "#90a7bc",
      index,
    );
  });
};

const issueActivationReset = async (userId: string, email: string) => {
  const resetToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const resetUrl = `${config.frontendUrl}/reset-password?token=${resetToken}`;

  db.prepare(
    "UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE id = ?",
  ).run(hashedToken, expires, userId);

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

export const listProviderActivity = (limit = 50) => {
  return db
    .prepare(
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
       ORDER BY al.created_at DESC
       LIMIT ?`,
    )
    .all(limit) as Array<Record<string, unknown>>;
};

export const getProviderAlerts = () => {
  const expiringTrials = db
    .prepare(
      `SELECT COUNT(*) as count
       FROM schools
       WHERE tenant_type = 'school'
         AND status = 'trial'
         AND trial_ends_at IS NOT NULL
         AND datetime(trial_ends_at) <= datetime('now', '+7 days')`,
    )
    .get() as { count: number } | undefined;

  const overdueInvoices = db
    .prepare(
      `SELECT
         COUNT(*) as count,
         COALESCE(SUM(amount_remaining), 0) as amount
       FROM billing_invoices
       WHERE status IN ('open', 'past_due', 'unpaid', 'overdue', 'uncollectible')
          OR (due_date IS NOT NULL AND datetime(due_date) < datetime('now') AND status != 'paid')`,
    )
    .get() as { count: number; amount: number } | undefined;

  const staleTickets = db
    .prepare(
      `SELECT COUNT(*) as count
       FROM support_tickets
       WHERE status IN ('open', 'in-progress')
         AND datetime(created_at) <= datetime('now', '-48 hours')`,
    )
    .get() as { count: number } | undefined;

  const suspendedSchools = db
    .prepare(
      "SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school' AND status = 'suspended'",
    )
    .get() as { count: number } | undefined;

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

export const getProviderOverviewStats = () => {
  const row = db
    .prepare(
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
             AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')) AS monthlyRevenue,
         (SELECT COUNT(*) FROM schools
           WHERE tenant_type = 'school'
             AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')) AS newSchoolsThisMonth,
         (SELECT COUNT(*) FROM individual_accounts
           WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')) AS newIndividualsThisMonth,
         (SELECT COUNT(*) FROM inquiries
           WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')) AS inquiriesThisMonth,
         (SELECT COUNT(*) FROM applications
           WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')) AS applicationsThisMonth,
         (SELECT COUNT(*) FROM support_tickets WHERE status IN ('open', 'in-progress')) AS unresolvedTickets,
         (SELECT COUNT(*) FROM billing_invoices
           WHERE status IN ('open', 'past_due', 'unpaid', 'overdue', 'uncollectible')) AS overdueInvoices`,
    )
    .get() as
    | {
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
      }
    | undefined;

  return {
    ...(row ?? {}),
    totalRevenue:
      Number(row?.schoolRevenue ?? 0) + Number(row?.individualRevenue ?? 0),
    alerts: getProviderAlerts(),
  };
};

const getSchoolUsageSnapshot = (schoolId: string) => {
  return db
    .prepare(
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
         (SELECT COUNT(*) FROM documents WHERE school_id = ?) AS storage_doc_count`,
    )
    .get(
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
      schoolId,
    ) as {
    student_count: number;
    teacher_count: number;
    course_count: number;
    active_enrollment_count: number;
    invoice_count: number;
    revenue_total: number;
    attendance_records: number;
    assignment_count: number;
    storage_doc_count: number;
  };
};

const getSchoolRow = (schoolId: string) => {
  return db
    .prepare(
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
    )
    .get(schoolId) as
    | {
        id: string;
        name: string;
        slug: string;
        email: string | null;
        phone: string | null;
        address: string | null;
        plan: BillingPlan;
        status: string;
        is_active: number;
        admin_email: string;
        max_students: number;
        max_teachers: number;
        timezone: string;
        country: string | null;
        trial_ends_at: string | null;
        created_at: string;
        updated_at: string;
        admin_user_id: string | null;
        admin_name: string | null;
        admin_user_email: string | null;
        admin_is_active: number | null;
        admin_count: number;
        user_count: number;
        student_count: number;
        open_ticket_count: number;
        revenue_total: number;
        outstanding_amount: number;
      }
    | undefined;
};

const getIndividualRow = (accountId: string) => {
  return db
    .prepare(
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
    )
    .get(accountId) as
    | {
        id: string;
        user_id: string;
        slug: string;
        display_name: string;
        status: string;
        plan: BillingPlan;
        billing_email: string;
        timezone: string;
        country: string | null;
        created_at: string;
        updated_at: string;
        user_name: string | null;
        user_email: string;
        user_phone: string | null;
        is_active: number;
        marketing_opt_in: number | null;
        open_ticket_count: number;
        document_count: number;
        conversation_count: number;
        revenue_total: number;
        outstanding_amount: number;
      }
    | undefined;
};

export const listProviderSchools = (filters?: {
  q?: string;
  plan?: string;
  status?: string;
}) => {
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

  if (filters?.plan && VALID_PLANS.includes(filters.plan as BillingPlan)) {
    sql += " AND s.plan = ?";
    params.push(filters.plan);
  }

  if (
    filters?.status &&
    VALID_SCHOOL_STATUSES.includes(filters.status as never)
  ) {
    sql += " AND s.status = ?";
    params.push(filters.status);
  }

  sql += " ORDER BY s.created_at DESC";

  return db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
};

export const getProviderSchoolDetail = (schoolId: string) => {
  const school = getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }

  const usage = getSchoolUsageSnapshot(schoolId);
  const recentActivity = db
    .prepare(
      `SELECT id, action, entity_type, entity_id, details, created_at
       FROM audit_logs
       WHERE school_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
    )
    .all(schoolId) as Array<Record<string, unknown>>;

  return {
    ...school,
    usage,
    student_utilization:
      school.max_students > 0
        ? Math.round((usage.student_count / school.max_students) * 100)
        : 0,
    teacher_utilization:
      school.max_teachers > 0
        ? Math.round((usage.teacher_count / school.max_teachers) * 100)
        : 0,
    recent_activity: recentActivity,
  };
};

export const getProviderSchoolUsage = (schoolId: string) => {
  const school = getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }
  const usage = getSchoolUsageSnapshot(schoolId);
  return {
    ...usage,
    max_students: school.max_students,
    max_teachers: school.max_teachers,
    student_utilization:
      school.max_students > 0
        ? Math.round((usage.student_count / school.max_students) * 100)
        : 0,
    teacher_utilization:
      school.max_teachers > 0
        ? Math.round((usage.teacher_count / school.max_teachers) * 100)
        : 0,
  };
};

export const getProviderSchoolBilling = (schoolId: string) => {
  const school = getSchoolRow(schoolId);
  if (!school) {
    throw new AppError("School not found.", 404);
  }

  const summary = db
    .prepare(
      `SELECT
         COUNT(*) as invoice_count,
         COALESCE(SUM(amount_due), 0) as amount_due,
         COALESCE(SUM(amount_paid), 0) as amount_paid,
         COALESCE(SUM(amount_remaining), 0) as amount_remaining,
         SUM(CASE WHEN status IN ('open','past_due','unpaid','overdue','uncollectible') THEN 1 ELSE 0 END) as overdue_count
       FROM billing_invoices
       WHERE school_id = ?`,
    )
    .get(schoolId) as
    | {
        invoice_count: number;
        amount_due: number;
        amount_paid: number;
        amount_remaining: number;
        overdue_count: number;
      }
    | undefined;

  const events = db
    .prepare(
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
    )
    .all(schoolId) as Array<Record<string, unknown>>;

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
    invoices: getBillingInvoicesForSchool(schoolId, 24),
    subscription: getCurrentBillingSubscription(schoolId) ?? null,
    payment_method: getDefaultPaymentMethodForSchool(schoolId) ?? null,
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
) => {
  const name = input.name?.trim();
  if (!name) {
    throw new AppError("School name is required.", 400);
  }

  const adminEmail = (input.admin_email || input.email || "")
    .trim()
    .toLowerCase();
  if (!adminEmail) {
    throw new AppError("School admin email is required.", 400);
  }

  const existingUser = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(adminEmail);
  if (existingUser) {
    throw new AppError("That admin email is already in use.", 409);
  }

  const schoolId = uuidv4();
  const adminId = uuidv4();
  const plan = normalizePlan(input.plan);
  const defaults = PLAN_DEFAULTS[plan];
  const temporaryPassword =
    input.admin_password?.trim() || generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);
  const trialEndsAt =
    input.trial_ends_at ??
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const slug = ensureUniqueSchoolSlug(name);

  const transaction = db.transaction(() => {
    db.prepare(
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
    ).run(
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
    );

    db.prepare(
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
    ).run(
      adminId,
      adminEmail,
      passwordHash,
      input.admin_name?.trim() || "School Admin",
      input.phone?.trim() || null,
      schoolId,
    );

    appendSchoolBillingEvent({
      schoolId,
      eventType: "note",
      newValue: plan,
      notes: `Provider created ${name} on the ${plan} plan with an initial school admin.`,
      createdBy: providerUserId,
    });

    db.prepare(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id
       ) VALUES (?, ?, 'CREATE_SCHOOL', 'SCHOOL', ?, ?, ?)`,
    ).run(
      uuidv4(),
      providerUserId,
      schoolId,
      `Provider created school ${name} and initial admin ${adminEmail}.`,
      schoolId,
    );
  });

  transaction();

  return {
    ...getProviderSchoolDetail(schoolId),
    temporary_admin_password: temporaryPassword,
  };
};

export const updateProviderSchool = (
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
) => {
  const existing = getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  db.prepare(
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
  ).run(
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
  );

  return getProviderSchoolDetail(schoolId);
};

export const setProviderSchoolLifecycle = (
  schoolId: string,
  nextStatus: "active" | "suspended" | "cancelled",
  actorId: string,
  notes?: string,
) => {
  const existing = getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  const eventType =
    nextStatus === "active"
      ? "reactivation"
      : nextStatus === "suspended"
        ? "suspension"
        : "cancellation";

  db.transaction(() => {
    db.prepare(
      `UPDATE schools
       SET status = ?,
           is_active = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND tenant_type = 'school'`,
    ).run(nextStatus, nextStatus === "active" ? 1 : 0, schoolId);

    db.prepare("UPDATE users SET is_active = ? WHERE school_id = ?").run(
      nextStatus === "active" ? 1 : 0,
      schoolId,
    );

    appendSchoolBillingEvent({
      schoolId,
      eventType,
      oldValue: existing.status,
      newValue: nextStatus,
      notes: notes?.trim() || null,
      createdBy: actorId,
    });
  })();

  return getProviderSchoolDetail(schoolId);
};

export const changeProviderSchoolPlan = (
  schoolId: string,
  input: {
    plan?: string;
    max_students?: number;
    max_teachers?: number;
    notes?: string;
  },
  actorId: string,
) => {
  const existing = getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  const plan = normalizePlan(input.plan);
  const defaults = PLAN_DEFAULTS[plan];
  const maxStudents = input.max_students ?? defaults.max_students;
  const maxTeachers = input.max_teachers ?? defaults.max_teachers;

  db.prepare(
    `UPDATE schools
     SET plan = ?,
         max_students = ?,
         max_teachers = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND tenant_type = 'school'`,
  ).run(plan, maxStudents, maxTeachers, schoolId);

  appendSchoolBillingEvent({
    schoolId,
    eventType: "plan_change",
    oldValue: existing.plan,
    newValue: plan,
    notes: input.notes?.trim() || null,
    createdBy: actorId,
  });

  return getProviderSchoolDetail(schoolId);
};

export const extendProviderSchoolTrial = (
  schoolId: string,
  input: { trial_ends_at?: string; notes?: string },
  actorId: string,
) => {
  const existing = getSchoolRow(schoolId);
  if (!existing) {
    throw new AppError("School not found.", 404);
  }

  if (!input.trial_ends_at) {
    throw new AppError("trial_ends_at is required.", 400);
  }

  db.prepare(
    `UPDATE schools
     SET trial_ends_at = ?,
         status = 'trial',
         is_active = 1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND tenant_type = 'school'`,
  ).run(input.trial_ends_at, schoolId);

  appendSchoolBillingEvent({
    schoolId,
    eventType: "trial_extension",
    oldValue: existing.trial_ends_at,
    newValue: input.trial_ends_at,
    notes: input.notes?.trim() || null,
    createdBy: actorId,
  });

  return getProviderSchoolDetail(schoolId);
};

export const recordProviderSchoolBillingEvent = (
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
) => {
  if (!getSchoolRow(schoolId)) {
    throw new AppError("School not found.", 404);
  }

  appendSchoolBillingEvent({
    schoolId,
    eventType: normalizeBillingEventType(input.event_type),
    oldValue: input.old_value ?? null,
    newValue: input.new_value ?? null,
    amount: input.amount ?? null,
    currency: input.currency ?? "USD",
    notes: input.notes?.trim() || null,
    createdBy: actorId,
  });

  return getProviderSchoolBilling(schoolId);
};

export const listProviderClients = (filters?: {
  q?: string;
  audience?: string;
  role?: string;
}) => {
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
    sql +=
      " AND (u.name LIKE ? OR u.email LIKE ? OR s.name LIKE ? OR ia.display_name LIKE ?)";
    const term = `%${filters.q.trim()}%`;
    params.push(term, term, term, term);
  }

  if (
    filters?.audience &&
    ["provider", "school", "individual"].includes(filters.audience)
  ) {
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
  return db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
};

export const getProviderClientSummary = () => {
  const row = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM users) AS total,
         (SELECT COUNT(*) FROM users WHERE role = 'provider') AS providers,
         (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
         (SELECT COUNT(*) FROM users WHERE role = 'teacher') AS teachers,
         (SELECT COUNT(*) FROM users WHERE role = 'parent') AS parents,
         (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
         (SELECT COUNT(*) FROM users WHERE role = 'individual') AS individuals,
         (SELECT COUNT(DISTINCT user_id) FROM audit_logs
           WHERE user_id IS NOT NULL
             AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')) AS activeThisMonth`,
    )
    .get() as Record<string, number> | undefined;

  return row ?? {
    total: 0,
    providers: 0,
    admins: 0,
    teachers: 0,
    parents: 0,
    students: 0,
    individuals: 0,
    activeThisMonth: 0,
  };
};

export const listProviderIndividuals = (filters?: {
  q?: string;
  plan?: string;
  status?: string;
}) => {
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

  if (filters?.plan && VALID_PLANS.includes(filters.plan as BillingPlan)) {
    sql += " AND ia.plan = ?";
    params.push(filters.plan);
  }

  if (
    filters?.status &&
    VALID_ACCOUNT_STATUSES.includes(filters.status as never)
  ) {
    sql += " AND ia.status = ?";
    params.push(filters.status);
  }

  sql += " ORDER BY ia.created_at DESC";
  return db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
};

export const getProviderIndividualDetail = (accountId: string) => {
  const account = getIndividualRow(accountId);
  if (!account) {
    throw new AppError("Individual account not found.", 404);
  }

  const recentActivity = db
    .prepare(
      `SELECT id, action, entity_type, entity_id, details, created_at
       FROM audit_logs
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 12`,
    )
    .all(accountId) as Array<Record<string, unknown>>;

  return {
    ...account,
    recent_activity: recentActivity,
  };
};

export const getProviderIndividualBilling = (accountId: string) => {
  const account = getIndividualRow(accountId);
  if (!account) {
    throw new AppError("Individual account not found.", 404);
  }

  const usage = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM documents WHERE individual_account_id = ?) AS documents,
         (SELECT COUNT(*) FROM conversations WHERE individual_account_id = ?) AS conversations,
         (SELECT COUNT(*) FROM support_tickets WHERE individual_account_id = ?) AS tickets,
         (SELECT COUNT(*) FROM training_sources WHERE individual_account_id = ?) AS training_sources,
         (SELECT COUNT(*) FROM notifications WHERE individual_account_id = ?) AS notifications`,
    )
    .get(accountId, accountId, accountId, accountId, accountId) as Record<
      string,
      number
    >;

  const history = db
    .prepare(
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
    )
    .all(accountId) as Array<Record<string, unknown>>;

  return {
    account,
    usage,
    history,
    subscription: getCurrentBillingSubscriptionForIndividual(accountId) ?? null,
    payment_method: getDefaultPaymentMethodForIndividual(accountId) ?? null,
    invoices: getBillingInvoicesForIndividual(accountId, 24),
  };
};

export const getProviderIndividualSupport = (accountId: string) => {
  if (!getIndividualRow(accountId)) {
    throw new AppError("Individual account not found.", 404);
  }

  return db
    .prepare(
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
    )
    .all(accountId) as Array<Record<string, unknown>>;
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
) => {
  const name = input.name?.trim();
  const email = input.email?.trim().toLowerCase();
  if (!name) {
    throw new AppError("Name is required.", 400);
  }
  if (!email) {
    throw new AppError("Email is required.", 400);
  }

  const existingUser = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email);
  if (existingUser) {
    throw new AppError("A user with this email already exists.", 409);
  }

  const plan = normalizePlan(input.plan);
  const onboardingMode =
    input.onboarding_mode === "invite" ? "invite" : "temp_password";
  const temporaryPassword =
    onboardingMode === "temp_password"
      ? input.temporary_password?.trim() || generateTemporaryPassword()
      : generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);

  const user = provisionIndividualWorkspace({
    email,
    name,
    password: passwordHash,
    source:
      onboardingMode === "invite" ? "provider_invite" : "provider_temp_password",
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

  db.prepare(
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
  ).run(
    uuidv4(),
    actorId,
    user.individual_account_id,
    `Provider created ${email} using ${onboardingMode} onboarding.`,
    user.individual_account_id,
    user.individual_account_id,
  );

  return {
    ...getProviderIndividualDetail(user.individual_account_id),
    onboarding_mode: onboardingMode,
    temporary_password:
      onboardingMode === "temp_password" ? temporaryPassword : null,
    ...activation,
  };
};

export const updateProviderIndividual = (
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
) => {
  const existing = getIndividualRow(accountId);
  if (!existing) {
    throw new AppError("Individual account not found.", 404);
  }

  const email = input.email?.trim().toLowerCase();
  if (email && email !== existing.user_email) {
    const duplicate = db
      .prepare("SELECT id FROM users WHERE email = ? AND id != ?")
      .get(email, existing.user_id);
    if (duplicate) {
      throw new AppError("That email is already in use.", 409);
    }
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE users
       SET name = COALESCE(?, name),
           email = COALESCE(?, email),
           phone = COALESCE(?, phone),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(
      input.name?.trim() || null,
      email || null,
      input.phone?.trim() || null,
      existing.user_id,
    );

    db.prepare(
      `UPDATE individual_accounts
       SET display_name = COALESCE(?, display_name),
           billing_email = COALESCE(?, billing_email),
           timezone = COALESCE(?, timezone),
           country = COALESCE(?, country),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(
      input.display_name?.trim() || null,
      input.billing_email?.trim().toLowerCase() || null,
      input.timezone?.trim() || null,
      input.country?.trim() || null,
      accountId,
    );

    if (input.marketing_opt_in !== undefined) {
      db.prepare(
        `UPDATE individual_profiles
         SET marketing_opt_in = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE individual_account_id = ?`,
      ).run(input.marketing_opt_in ? 1 : 0, accountId);
    }
  })();

  return getProviderIndividualDetail(accountId);
};

export const setProviderIndividualLifecycle = (
  accountId: string,
  nextStatus: "active" | "suspended" | "cancelled",
  actorId: string,
  notes?: string,
) => {
  const existing = getIndividualRow(accountId);
  if (!existing) {
    throw new AppError("Individual account not found.", 404);
  }

  const eventType =
    nextStatus === "active"
      ? "reactivation"
      : nextStatus === "suspended"
        ? "suspension"
        : "cancellation";

  db.transaction(() => {
    db.prepare(
      `UPDATE individual_accounts
       SET status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(nextStatus, accountId);

    db.prepare(
      `UPDATE users
       SET is_active = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(nextStatus === "active" ? 1 : 0, existing.user_id);

    appendAccountBillingEvent({
      individualAccountId: accountId,
      eventType,
      oldValue: existing.status,
      newValue: nextStatus,
      notes: notes?.trim() || null,
      createdBy: actorId,
    });
  })();

  return getProviderIndividualDetail(accountId);
};

export const changeProviderIndividualPlan = (
  accountId: string,
  input: { plan?: string; notes?: string },
  actorId: string,
) => {
  const existing = getIndividualRow(accountId);
  if (!existing) {
    throw new AppError("Individual account not found.", 404);
  }

  const plan = normalizePlan(input.plan);
  db.prepare(
    `UPDATE individual_accounts
     SET plan = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(plan, accountId);

  appendAccountBillingEvent({
    individualAccountId: accountId,
    eventType: "plan_change",
    oldValue: existing.plan,
    newValue: plan,
    notes: input.notes?.trim() || null,
    createdBy: actorId,
  });

  return getProviderIndividualDetail(accountId);
};

export const recordProviderIndividualBillingEvent = (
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
) => {
  if (!getIndividualRow(accountId)) {
    throw new AppError("Individual account not found.", 404);
  }

  appendAccountBillingEvent({
    individualAccountId: accountId,
    eventType: normalizeBillingEventType(input.event_type),
    oldValue: input.old_value ?? null,
    newValue: input.new_value ?? null,
    amount: input.amount ?? null,
    currency: input.currency ?? "USD",
    notes: input.notes?.trim() || null,
    createdBy: actorId,
  });

  return getProviderIndividualBilling(accountId);
};

export const getProviderBillingSummary = () => {
  const row = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_paid ELSE 0 END), 0) AS total,
         COALESCE(SUM(CASE WHEN status = 'paid' AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now') THEN amount_paid ELSE 0 END), 0) AS thisMonth,
         COALESCE(SUM(CASE WHEN status NOT IN ('paid', 'void') THEN amount_remaining ELSE 0 END), 0) AS pending,
         SUM(CASE WHEN status IN ('open','past_due','unpaid','overdue','uncollectible') THEN 1 ELSE 0 END) AS overdue,
         COALESCE(SUM(CASE WHEN school_id IS NOT NULL AND status = 'paid' THEN amount_paid ELSE 0 END), 0) AS schoolRevenue,
         COALESCE(SUM(CASE WHEN individual_account_id IS NOT NULL AND status = 'paid' THEN amount_paid ELSE 0 END), 0) AS individualRevenue
       FROM billing_invoices`,
    )
    .get() as Record<string, number> | undefined;

  const schoolPlanMix = db
    .prepare(
      `SELECT plan, COUNT(*) as count
       FROM schools
       WHERE tenant_type = 'school'
       GROUP BY plan
       ORDER BY count DESC`,
    )
    .all() as Array<{ plan: string; count: number }>;

  const individualPlanMix = db
    .prepare(
      `SELECT plan, COUNT(*) as count
       FROM individual_accounts
       GROUP BY plan
       ORDER BY count DESC`,
    )
    .all() as Array<{ plan: string; count: number }>;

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

export const listProviderBillingInvoices = (limit = 200) => {
  return db
    .prepare(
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
    )
    .all(limit) as Array<Record<string, unknown>>;
};

export const listProviderBillingPlans = () => {
  const planUsageRows = db
    .prepare(
      `SELECT plan, COUNT(*) as school_count, 0 as individual_count
       FROM schools
       WHERE tenant_type = 'school'
       GROUP BY plan
       UNION ALL
       SELECT plan, 0 as school_count, COUNT(*) as individual_count
       FROM individual_accounts
       GROUP BY plan`,
    )
    .all() as Array<{
      plan: BillingPlan;
      school_count: number;
      individual_count: number;
    }>;

  const usageMap = new Map<
    BillingPlan,
    { schoolCount: number; individualCount: number }
  >();

  planUsageRows.forEach((row) => {
    const current = usageMap.get(row.plan) ?? {
      schoolCount: 0,
      individualCount: 0,
    };
    current.schoolCount += Number(row.school_count ?? 0);
    current.individualCount += Number(row.individual_count ?? 0);
    usageMap.set(row.plan, current);
  });

  return listBillingPlans().map((plan) => ({
    ...plan,
    school_count: usageMap.get(plan.id)?.schoolCount ?? 0,
    individual_count: usageMap.get(plan.id)?.individualCount ?? 0,
  }));
};

export const getProviderAnalyticsOverview = () => {
  const monthlySchools = fillMonthSeries(
    db
      .prepare(
        `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
         FROM schools
         WHERE tenant_type = 'school'
         GROUP BY month
         ORDER BY month ASC`,
      )
      .all() as Array<{ month: string; count: number }>,
    ["count"],
  );

  const monthlyIndividuals = fillMonthSeries(
    db
      .prepare(
        `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
         FROM individual_accounts
         GROUP BY month
         ORDER BY month ASC`,
      )
      .all() as Array<{ month: string; count: number }>,
    ["count"],
  );

  const monthlyRevenue = fillMonthSeries(
    db
      .prepare(
        `SELECT strftime('%Y-%m', created_at) as month, COALESCE(SUM(amount_paid), 0) as revenue
         FROM billing_invoices
         WHERE status = 'paid'
         GROUP BY month
         ORDER BY month ASC`,
      )
      .all() as Array<{ month: string; revenue: number }>,
    ["revenue"],
  );

  const planDistribution = {
    schools: db
      .prepare(
        `SELECT plan, COUNT(*) as count
         FROM schools
         WHERE tenant_type = 'school'
         GROUP BY plan
         ORDER BY count DESC`,
      )
      .all() as Array<{ plan: string; count: number }>,
    individuals: db
      .prepare(
        `SELECT plan, COUNT(*) as count
         FROM individual_accounts
         GROUP BY plan
         ORDER BY count DESC`,
      )
      .all() as Array<{ plan: string; count: number }>,
  };

  const totalSchools =
    (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school'",
        )
        .get() as { count: number } | undefined
    )?.count ?? 0;

  const moduleAdoptionRows = db
    .prepare(
      `SELECT module_key, COUNT(*) as enabled_count
       FROM module_config
       WHERE is_enabled = 1
       GROUP BY module_key`,
    )
    .all() as Array<{ module_key: string; enabled_count: number }>;

  const moduleMap = new Map(
    moduleAdoptionRows.map((row) => [row.module_key, Number(row.enabled_count)]),
  );

  const moduleAdoption = PLATFORM_MODULE_CATALOG.map((module) => {
    const enabledCount = moduleMap.get(module.key) ?? 0;
    return {
      ...module,
      enabled_count: enabledCount,
      adoption_rate:
        totalSchools > 0 ? Math.round((enabledCount / totalSchools) * 100) : 0,
    };
  }).sort((left, right) => right.enabled_count - left.enabled_count);

  const topSchools = db
    .prepare(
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
    )
    .all() as Array<Record<string, unknown>>;

  return {
    monthlySchools,
    monthlyIndividuals,
    monthlyRevenue,
    planDistribution,
    moduleAdoption,
    topSchools,
  };
};

export const getProviderGrowthOverview = () => {
  const funnel = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM inquiries) AS inquiries,
         (SELECT COUNT(*) FROM applications) AS applications,
         (SELECT COUNT(*) FROM applications WHERE status = 'accepted') AS acceptedApplications,
         (SELECT COUNT(*) FROM enrollments WHERE status = 'active') AS activeEnrollments,
         (SELECT COUNT(*) FROM schools WHERE tenant_type = 'school') AS schoolsCreated,
         (SELECT COUNT(*) FROM individual_accounts) AS individualRegistrations`,
    )
    .get() as Record<string, number> | undefined;

  const sourceMix = db
    .prepare(
      `SELECT COALESCE(source, 'unknown') as source, COUNT(*) as count
       FROM inquiries
       GROUP BY COALESCE(source, 'unknown')
       ORDER BY count DESC`,
    )
    .all() as Array<{ source: string; count: number }>;

  const trendRows = db
    .prepare(
      `SELECT
         month,
         SUM(inquiries) as inquiries,
         SUM(applications) as applications,
         SUM(enrollments) as enrollments,
         SUM(schools) as schools,
         SUM(individuals) as individuals
       FROM (
         SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as inquiries, 0 as applications, 0 as enrollments, 0 as schools, 0 as individuals
         FROM inquiries
         GROUP BY month
         UNION ALL
         SELECT strftime('%Y-%m', created_at) as month, 0, COUNT(*), 0, 0, 0
         FROM applications
         GROUP BY month
         UNION ALL
         SELECT strftime('%Y-%m', created_at) as month, 0, 0, COUNT(*), 0, 0
         FROM enrollments
         GROUP BY month
         UNION ALL
         SELECT strftime('%Y-%m', created_at) as month, 0, 0, 0, COUNT(*), 0
         FROM schools
         WHERE tenant_type = 'school'
         GROUP BY month
         UNION ALL
         SELECT strftime('%Y-%m', created_at) as month, 0, 0, 0, 0, COUNT(*)
         FROM individual_accounts
         GROUP BY month
       )
       GROUP BY month
       ORDER BY month ASC`,
    )
    .all() as Array<{
      month: string;
      inquiries: number;
      applications: number;
      enrollments: number;
      schools: number;
      individuals: number;
    }>;

  const trends = fillMonthSeries(trendRows, [
    "inquiries",
    "applications",
    "enrollments",
    "schools",
    "individuals",
  ]);

  const recentPipeline = db
    .prepare(
      `SELECT
         'school' as type,
         id,
         name as label,
         plan,
         created_at
       FROM schools
       WHERE tenant_type = 'school'
       UNION ALL
       SELECT
         'individual' as type,
         id,
         display_name as label,
         plan,
         created_at
       FROM individual_accounts
       ORDER BY created_at DESC
       LIMIT 12`,
    )
    .all() as Array<Record<string, unknown>>;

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

export const getProviderComplianceOverview = () => {
  const currentYear = String(new Date().getUTCFullYear());
  const summary = db
    .prepare(
      `SELECT
         COUNT(*) as total_reports,
         SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as submitted_reports,
         SUM(CASE WHEN status = 'generated' THEN 1 ELSE 0 END) as generated_reports,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_reports,
         SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error_reports
       FROM compliance_exports`,
    )
    .get() as Record<string, number> | undefined;

  const activeSchools =
    (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school' AND status IN ('trial','active')",
        )
        .get() as { count: number } | undefined
    )?.count ?? 0;

  const completedThisYear =
    (
      db
        .prepare(
          `SELECT COUNT(DISTINCT school_id || ':' || report_type) as count
           FROM compliance_exports
           WHERE report_year = ? AND status IN ('generated', 'submitted')`,
        )
        .get(currentYear) as { count: number } | undefined
    )?.count ?? 0;

  const expectedThisYear = activeSchools * COMPLIANCE_REPORT_TYPES.length;

  const recentActivity = db
    .prepare(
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
    )
    .all() as Array<Record<string, unknown>>;

  const reportTypeBreakdown = db
    .prepare(
      `SELECT
         report_type,
         SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as submitted,
         SUM(CASE WHEN status = 'generated' THEN 1 ELSE 0 END) as generated,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
         SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors
       FROM compliance_exports
       GROUP BY report_type
       ORDER BY report_type ASC`,
    )
    .all() as Array<Record<string, unknown>>;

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
    currentYear,
  };
};

export const listProviderComplianceReports = (filters?: {
  report_type?: string;
  status?: string;
  year?: string;
}) => {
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

  if (
    filters?.report_type &&
    COMPLIANCE_REPORT_TYPES.includes(filters.report_type as never)
  ) {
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
  return db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
};

export const getProviderMarketplaceOverview = () => {
  ensureProviderModuleCatalogSeeded();
  const totalSchools =
    (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM schools WHERE tenant_type = 'school'",
        )
        .get() as { count: number } | undefined
    )?.count ?? 0;

  const rows = db
    .prepare(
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
    )
    .all() as Array<{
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
    }>;

  const catalog = rows.map((row) => {
    const module = PLATFORM_MODULE_CATALOG.find(
      (item) => item.key === row.module_key,
    );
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
      plan_availability: parseJson<string[]>(
        row.plan_availability_json,
        [...VALID_PLANS],
      ),
      sort_order: row.sort_order,
      enabled_count: Number(row.enabled_count ?? 0),
      adoption_rate:
        totalSchools > 0
          ? Math.round((Number(row.enabled_count ?? 0) / totalSchools) * 100)
          : 0,
      updated_at: row.updated_at,
    };
  });

  return {
    totalSchools,
    modules: catalog,
    featured: catalog.filter((module) => module.featured),
  };
};

export const updateProviderModuleCatalog = (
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
) => {
  ensureProviderModuleCatalogSeeded();
  const exists = PLATFORM_MODULE_CATALOG.some((module) => module.key === moduleKey);
  if (!exists) {
    throw new AppError("Unknown module key.", 404);
  }

  const planAvailability =
    input.plan_availability?.filter((plan) => VALID_PLANS.includes(plan)) ??
    undefined;

  db.prepare(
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
  ).run(
    input.featured === undefined ? null : input.featured ? 1 : 0,
    input.badge === undefined ? null : input.badge,
    input.tagline === undefined ? null : input.tagline,
    input.marketing_copy === undefined ? null : input.marketing_copy,
    input.accent === undefined ? null : input.accent,
    planAvailability === undefined ? null : JSON.stringify(planAvailability),
    input.sort_order ?? null,
    moduleKey,
  );

  return getProviderMarketplaceOverview().modules.find(
    (module) => module.key === moduleKey,
  );
};

export const listProviderBroadcasts = (limit = 100) => {
  return db
    .prepare(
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
    )
    .all(limit)
    .map((row) => ({
      ...(row as Record<string, unknown>),
      filters: parseJson((row as { filters_json?: string }).filters_json, {}),
    }));
};

export const createProviderBroadcast = (
  input: {
    title?: string;
    message?: string;
    type?: string;
    audience?: "schools" | "individuals" | "all";
    school_ids?: string[];
    individual_account_ids?: string[];
  },
  actorId: string,
) => {
  const title = input.title?.trim();
  const message = input.message?.trim();
  if (!title || !message) {
    throw new AppError("Title and message are required.", 400);
  }

  const audience = normalizeBroadcastAudience(input.audience);
  const type = normalizeBroadcastType(input.type);
  const filters = {
    school_ids: Array.isArray(input.school_ids) ? input.school_ids : [],
    individual_account_ids: Array.isArray(input.individual_account_ids)
      ? input.individual_account_ids
      : [],
  };

  const schoolTargets =
    audience === "all" || audience === "schools"
      ? (db
          .prepare(
            filters.school_ids.length > 0
              ? `SELECT id FROM schools
                 WHERE tenant_type = 'school'
                   AND status IN ('trial','active')
                   AND id IN (${filters.school_ids.map(() => "?").join(", ")})`
              : `SELECT id FROM schools
                 WHERE tenant_type = 'school'
                   AND status IN ('trial','active')`,
          )
          .all(...filters.school_ids) as Array<{ id: string }>)
      : [];

  const individualTargets =
    audience === "all" || audience === "individuals"
      ? (db
          .prepare(
            filters.individual_account_ids.length > 0
              ? `SELECT id, user_id FROM individual_accounts
                 WHERE status IN ('trial','active')
                   AND id IN (${filters.individual_account_ids.map(() => "?").join(", ")})`
              : `SELECT id, user_id FROM individual_accounts
                 WHERE status IN ('trial','active')`,
          )
          .all(...filters.individual_account_ids) as Array<{
          id: string;
          user_id: string;
        }>)
      : [];

  const broadcastId = uuidv4();
  const targetCount = schoolTargets.length + individualTargets.length;

  db.transaction(() => {
    db.prepare(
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
    ).run(
      broadcastId,
      title,
      message,
      type,
      audience,
      JSON.stringify(filters),
      targetCount,
      targetCount,
      actorId,
    );

    const notificationStmt = db.prepare(
      `INSERT INTO notifications (
         id,
         user_id,
         title,
         message,
         type,
         school_id,
         individual_account_id,
         broadcast_id,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    );

    for (const school of schoolTargets) {
      notificationStmt.run(
        uuidv4(),
        null,
        title,
        message,
        type,
        school.id,
        null,
        broadcastId,
      );
    }

    for (const account of individualTargets) {
      notificationStmt.run(
        uuidv4(),
        account.user_id ?? null,
        title,
        message,
        type,
        account.id,
        account.id,
        broadcastId,
      );
    }
  })();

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

export const getProviderSupportSummary = () => {
  const row = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
         SUM(CASE WHEN status = 'in-progress' THEN 1 ELSE 0 END) as inProgress,
         SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
         COUNT(*) as total,
         SUM(CASE WHEN individual_account_id IS NULL THEN 1 ELSE 0 END) as schoolTickets,
         SUM(CASE WHEN individual_account_id IS NOT NULL THEN 1 ELSE 0 END) as individualTickets,
         SUM(CASE WHEN assigned_provider_id IS NULL AND status IN ('open', 'in-progress') THEN 1 ELSE 0 END) as unassigned
       FROM support_tickets`,
    )
    .get() as Record<string, number> | undefined;

  return row ?? {
    open: 0,
    inProgress: 0,
    resolved: 0,
    total: 0,
    schoolTickets: 0,
    individualTickets: 0,
    unassigned: 0,
  };
};

export const listProviderSupportTickets = (filters?: {
  q?: string;
  audience?: string;
  school_id?: string;
  status?: string;
  priority?: string;
}) => {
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
  return db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
};

export const updateProviderSupportTicket = (
  ticketId: string,
  input: {
    status?: string;
    priority?: string;
    assigned_provider_id?: string | null;
    resolution_notes?: string | null;
  },
) => {
  const existing = db
    .prepare("SELECT id, status FROM support_tickets WHERE id = ?")
    .get(ticketId) as { id: string; status: string } | undefined;
  if (!existing) {
    throw new AppError("Ticket not found.", 404);
  }

  const status = normalizeTicketStatus(input.status);
  const priority = normalizeTicketPriority(input.priority);
  const resolvedAt =
    status === "resolved"
      ? new Date().toISOString()
      : status && existing.status === "resolved"
        ? null
        : undefined;

  db.prepare(
    `UPDATE support_tickets
     SET status = COALESCE(?, status),
         priority = COALESCE(?, priority),
         assigned_provider_id = CASE WHEN ? IS NULL THEN assigned_provider_id ELSE ? END,
         resolution_notes = CASE WHEN ? IS NULL THEN resolution_notes ELSE ? END,
         resolved_at = CASE WHEN ? IS NULL THEN resolved_at ELSE ? END,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(
    status ?? null,
    priority ?? null,
    input.assigned_provider_id === undefined ? null : input.assigned_provider_id,
    input.assigned_provider_id ?? null,
    input.resolution_notes === undefined ? null : input.resolution_notes,
    input.resolution_notes ?? null,
    resolvedAt === undefined ? null : resolvedAt,
    resolvedAt ?? null,
    ticketId,
  );

  return db
    .prepare(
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
         assignee.name as assigned_provider_name
       FROM support_tickets st
       LEFT JOIN users u ON st.user_id = u.id
       LEFT JOIN users assignee ON assignee.id = st.assigned_provider_id
       WHERE st.id = ?`,
    )
    .get(ticketId) as Record<string, unknown> | undefined;
};

export const getProviderSettingsOverview = (userId: string) => {
  const user = db
    .prepare("SELECT id, name, email FROM users WHERE id = ? AND role = 'provider'")
    .get(userId) as { id: string; name: string | null; email: string } | undefined;
  if (!user) {
    throw new AppError("Provider profile not found.", 404);
  }

  const profile = db
    .prepare(
      `SELECT display_name, company_name, support_email
       FROM provider_profiles
       WHERE user_id = ?`,
    )
    .get(userId) as
    | {
        display_name: string | null;
        company_name: string | null;
        support_email: string | null;
      }
    | undefined;

  const webhooks = db
    .prepare(
      `SELECT
         COUNT(*) as total_webhooks,
         SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_webhooks
       FROM webhooks`,
    )
    .get() as { total_webhooks: number; active_webhooks: number } | undefined;

  const deliveries = db
    .prepare(
      `SELECT
         COUNT(*) as total_deliveries,
         SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successful_deliveries,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_deliveries
       FROM webhook_deliveries
       WHERE datetime(created_at) >= datetime('now', '-14 days')`,
    )
    .get() as
    | {
        total_deliveries: number;
        successful_deliveries: number;
        failed_deliveries: number;
      }
    | undefined;

  const recentDeliveries = db
    .prepare(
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
    )
    .all() as Array<Record<string, unknown>>;

  const integrations = [
    { key: "jwt", label: "JWT Auth", configured: true, masked_value: "Always available" },
    {
      key: "stripe",
      label: "Stripe Billing",
      configured: Boolean(config.stripeSecretKey),
      masked_value: config.stripeSecretKey
        ? `sk_live_...${config.stripeSecretKey.slice(-4)}`
        : "Not configured",
    },
    {
      key: "smtp",
      label: "SMTP Mail",
      configured: Boolean(config.smtpHost),
      masked_value: config.smtpHost
        ? `${config.smtpHost}:${config.smtpPort}`
        : "Not configured",
    },
    {
      key: "google_oauth",
      label: "Google OAuth",
      configured: Boolean(config.googleClientId && config.googleClientSecret),
      masked_value: config.googleClientId
        ? `${config.googleClientId.slice(0, 6)}...`
        : "Not configured",
    },
    {
      key: "gemini",
      label: "Gemini AI",
      configured: Boolean(config.geminiApiKey),
      masked_value: config.geminiApiKey
        ? `${config.geminiApiKey.slice(0, 6)}...`
        : "Not configured",
    },
    {
      key: "ollama",
      label: "Ollama AI",
      configured: Boolean(config.ollamaBaseUrl),
      masked_value: config.ollamaBaseUrl || "Not configured",
    },
    {
      key: "twilio",
      label: "Twilio SMS",
      configured: Boolean(config.twilioAccountSid && config.twilioAuthToken),
      masked_value: config.twilioAccountSid
        ? `${config.twilioAccountSid.slice(0, 6)}...`
        : "Not configured",
    },
  ];

  return {
    profile: {
      display_name: profile?.display_name || user.name || "Provider Operator",
      company_name: profile?.company_name || "EduFlow Pro",
      support_email: profile?.support_email || user.email,
      login_email: user.email,
    },
    theme: readPlatformSetting("provider_theme", PROVIDER_THEME_FALLBACK),
    integrations,
    webhook_observability: {
      total_webhooks: webhooks?.total_webhooks ?? 0,
      active_webhooks: webhooks?.active_webhooks ?? 0,
      total_deliveries: deliveries?.total_deliveries ?? 0,
      successful_deliveries: deliveries?.successful_deliveries ?? 0,
      failed_deliveries: deliveries?.failed_deliveries ?? 0,
      recent_deliveries: recentDeliveries,
    },
  };
};

export const updateProviderProfileSettings = (
  userId: string,
  input: {
    display_name?: string;
    company_name?: string;
    support_email?: string;
  },
) => {
  const user = db
    .prepare("SELECT id FROM users WHERE id = ? AND role = 'provider'")
    .get(userId) as { id: string } | undefined;
  if (!user) {
    throw new AppError("Provider profile not found.", 404);
  }

  db.transaction(() => {
    db.prepare(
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
    ).run(
      userId,
      input.display_name?.trim() || null,
      input.company_name?.trim() || null,
      input.support_email?.trim().toLowerCase() || null,
    );

    if (input.display_name?.trim()) {
      db.prepare(
        "UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      ).run(input.display_name.trim(), userId);
    }
  })();

  return getProviderSettingsOverview(userId).profile;
};

export const updateProviderThemeSettings = (
  userId: string,
  input: Partial<typeof PROVIDER_THEME_FALLBACK>,
) => {
  const current = readPlatformSetting(
    "provider_theme",
    PROVIDER_THEME_FALLBACK,
  ) as typeof PROVIDER_THEME_FALLBACK;
  const next = { ...current, ...input };
  writePlatformSetting("provider_theme", next, userId);
  return next;
};
