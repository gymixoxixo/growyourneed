import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { isFooterAppId, isFooterAppTabId } from "../../shared/footer-apps";
import type { IndividualSearchResultItem } from "../../shared/individual";
import db from "../db";
import { type AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type {
  IndividualFooterSavedSearchResultRow,
  IndividualHelpArticleSearchResultRow,
  IndividualSearchResultRow,
  ProviderSearchResultRow,
  ProviderSearchResultType,
  SchoolSearchResultRow,
  SchoolSearchResultType,
} from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import { isIndividualRole, isProviderRole } from "../utils/ownership";
import { searchQuerySchema } from "../validations";

const router = Router();
router.use(protect);

const providerSearchPathByType: Record<ProviderSearchResultType, string> = {
  school: "/pv/schools/all",
  individual: "/pv/clients/individuals",
  user: "/pv/clients/directory",
};

interface ProviderNavigationSearchResult {
  id: string;
  name: string;
  email: null;
  type: "navigation";
  description: string;
  path: string;
}

const providerNavigationSearchResults: ProviderNavigationSearchResult[] = [
  {
    id: "provider-jarvis-chat",
    name: "Jarvis AI Concierge",
    email: null,
    type: "navigation",
    description: "Provider AI concierge chat for operational telemetry",
    path: "/pv/jarvis/chat",
  },
  {
    id: "provider-jarvis-readiness",
    name: "Jarvis AI Readiness",
    email: null,
    type: "navigation",
    description: "AI provider runtime status and readiness",
    path: "/pv/jarvis/readiness",
  },
];

const getProviderNavigationSearchResults = (query: string) => {
  const normalizedQuery = query.toLowerCase();
  return providerNavigationSearchResults.filter((item) => {
    const haystack = [item.name, item.description, item.path].join(" ").toLowerCase();
    return haystack.includes(normalizedQuery);
  });
};

const schoolAdminSearchPathByType: Record<SchoolSearchResultType, string> = {
  student: "/student/academics",
  user: "/platform/profiles",
  course: "/student/courses",
  document: "/admissions/documents",
  event: "/school-life/calendar",
};

const isFooterSavedSearchResult = (
  result: IndividualSearchRow,
): result is IndividualFooterSavedSearchResultRow => result.type === "footer-saved-item";

type IndividualSearchRow =
  | IndividualSearchResultRow
  | IndividualFooterSavedSearchResultRow
  | IndividualHelpArticleSearchResultRow;

const isHelpArticleSearchResult = (
  result: IndividualSearchRow,
): result is IndividualHelpArticleSearchResultRow =>
  result.type === "help-article" &&
  "slug" in result &&
  typeof result.slug === "string" &&
  result.slug.length > 0;

const getIndividualSearchPath = (result: IndividualSearchRow) => {
  if (result.type === "finance-client") {
    return `/i/finance/clients/${result.id}`;
  }

  if (result.type === "finance-invoice") {
    return `/i/finance/invoices/${result.id}`;
  }

  if (result.type === "finance-template") {
    return `/i/finance/templates/${result.id}`;
  }

  if (result.type === "knowledge") {
    return `/i/assistant/knowledge/${result.id}`;
  }

  if (result.type === "support-ticket") {
    return `/i/support/tickets/${result.id}`;
  }

  if (result.type === "conversation") {
    return `/i/assistant/chat/${result.id}`;
  }

  if (result.type === "document") {
    return `/i/documents/library/${result.id}`;
  }

  if (result.type === "notification") {
    return `/i/home/notifications?notification=${encodeURIComponent(result.id)}`;
  }

  if (isHelpArticleSearchResult(result)) {
    return `/i/support/help/${encodeURIComponent(result.slug)}`;
  }

  if (isFooterSavedSearchResult(result)) {
    if (isFooterAppId(result.app_id) && isFooterAppTabId(result.app_id, result.tab_id)) {
      return `/i/apps/${result.app_id}/${result.tab_id}?savedItem=${encodeURIComponent(result.id)}`;
    }

    return null;
  }

  return null;
};

const scoreKeywordMatch = (
  query: string,
  result: Pick<IndividualSearchResultItem, "name" | "email" | "description">,
) => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return 0;
  }

  const fields = [result.name, result.email, result.description]
    .filter((field): field is string => Boolean(field?.trim()))
    .map((field) => field.toLowerCase());

  if (fields.some((field) => field === normalizedQuery)) {
    return 1;
  }

  if (fields.some((field) => field.startsWith(normalizedQuery))) {
    return 0.85;
  }

  if (fields.some((field) => field.includes(normalizedQuery))) {
    return 0.7;
  }

  const terms = normalizedQuery
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);

  if (terms.length === 0) {
    return 0;
  }

  const haystack = fields.join(" ");
  const matchedTerms = terms.filter((term) => haystack.includes(term)).length;
  return Number(((matchedTerms / terms.length) * 0.6).toFixed(2));
};

const recordIndividualSearchAnalytics = (input: {
  accountId: string;
  query: string;
  results: IndividualSearchResultItem[];
  startedAt: number;
}) => {
  const responseTimeMs = Math.max(0, Date.now() - input.startedAt);
  const topScore = input.results.reduce(
    (score, result) => Math.max(score, scoreKeywordMatch(input.query, result)),
    0,
  );

  try {
    db.prepare(
      `INSERT INTO search_analytics (
         id,
         school_id,
         individual_account_id,
         query,
         results_count,
         top_score,
         search_method,
         response_time_ms
       ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      input.accountId,
      input.query.substring(0, 500),
      input.results.length,
      topScore,
      "workspace_global",
      responseTimeMs,
    );
  } catch (error) {
    logger.debug("Individual search analytics insert failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

router.get(
  "/",
  validate(searchQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q || q.length < 2) {
      return res.json({ status: "success", data: [] });
    }

    const startTime = Date.now();
    const pattern = `%${q}%`;
    const limit = 5;

    if (isProviderRole(req.user.role)) {
      const schools = db
        .prepare(
          "SELECT id, name, admin_email as email, 'school' as type FROM schools WHERE tenant_type = 'school' AND (name LIKE ? OR admin_email LIKE ?) LIMIT ?",
        )
        .all(pattern, pattern, limit) as ProviderSearchResultRow[];
      const individuals = db
        .prepare(
          "SELECT id, display_name as name, billing_email as email, 'individual' as type FROM individual_accounts WHERE display_name LIKE ? OR billing_email LIKE ? LIMIT ?",
        )
        .all(pattern, pattern, limit) as ProviderSearchResultRow[];
      const users = db
        .prepare(
          "SELECT id, name, email, 'user' as type FROM users WHERE name LIKE ? OR email LIKE ? LIMIT ?",
        )
        .all(pattern, pattern, limit) as ProviderSearchResultRow[];

      const records = [...schools, ...individuals, ...users].map((r) => ({
        ...r,
        path: providerSearchPathByType[r.type],
      }));
      const data = [...getProviderNavigationSearchResults(q), ...records];

      return res.json({ status: "success", data });
    }

    if (isIndividualRole(req.user.role)) {
      const accountId = req.user.individual_account_id;
      if (!accountId) {
        throw new AppError("Individual account not found.", 404);
      }

      const documents = db
        .prepare(
          `SELECT
             id,
             title as name,
             NULL as email,
             'document' as type,
             type as description
           FROM documents
           WHERE individual_account_id = ? AND title LIKE ?
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, limit) as IndividualSearchResultRow[];
      const conversations = db
        .prepare(
          `SELECT
             id,
             title as name,
             NULL as email,
             'conversation' as type,
             'Assistant conversation' as description
           FROM conversations
           WHERE individual_account_id = ? AND user_id = ? AND title LIKE ?
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, req.user.id, pattern, limit) as IndividualSearchResultRow[];
      const trainingSources = db
        .prepare(
          `SELECT
             id,
             title as name,
             NULL as email,
             'knowledge' as type,
             source_type as description
           FROM training_sources
           WHERE individual_account_id = ? AND title LIKE ?
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, limit) as IndividualSearchResultRow[];
      const supportTickets = db
        .prepare(
          `SELECT
             id,
             subject as name,
             NULL as email,
             'support-ticket' as type,
             category || ' / ' || status as description
           FROM support_tickets
           WHERE individual_account_id = ?
             AND (subject LIKE ? OR message LIKE ?)
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, pattern, limit) as IndividualSearchResultRow[];
      const notifications = db
        .prepare(
          `SELECT
             id,
             title as name,
             NULL as email,
             'notification' as type,
             CASE
               WHEN read = 1 THEN 'Read notification'
               ELSE 'Unread notification'
             END ||
             CASE
               WHEN message IS NOT NULL AND message <> '' THEN ' / ' || message
               ELSE ''
             END as description
           FROM notifications
           WHERE individual_account_id = ?
             AND (user_id = ? OR user_id IS NULL)
             AND (
               title LIKE ?
               OR message LIKE ?
               OR type LIKE ?
             )
           ORDER BY read ASC, created_at DESC
           LIMIT ?`,
        )
        .all(
          accountId,
          req.user.id,
          pattern,
          pattern,
          pattern,
          limit,
        ) as IndividualSearchResultRow[];
      const financeClients = db
        .prepare(
          `SELECT
             id,
             name,
             email,
             'finance-client' as type,
             COALESCE(phone, 'Finance client') as description
           FROM finance_clients
           WHERE individual_account_id = ?
             AND (
               name LIKE ?
               OR COALESCE(email, '') LIKE ?
               OR COALESCE(phone, '') LIKE ?
             )
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, pattern, pattern, limit) as IndividualSearchResultRow[];
      const financeInvoices = db
        .prepare(
          `SELECT
             i.id,
             i.invoice_number as name,
             c.email as email,
             'finance-invoice' as type,
             COALESCE(c.name, 'No client') || ' / ' || i.status as description
           FROM finance_invoices i
           LEFT JOIN finance_clients c
             ON c.id = i.client_id
            AND c.individual_account_id = i.individual_account_id
           WHERE i.individual_account_id = ?
             AND (
               i.invoice_number LIKE ?
               OR i.status LIKE ?
               OR COALESCE(c.name, '') LIKE ?
               OR COALESCE(c.email, '') LIKE ?
             )
           ORDER BY i.updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, pattern, pattern, pattern, limit) as IndividualSearchResultRow[];
      const financeTemplates = db
        .prepare(
          `SELECT
             id,
             name,
             NULL as email,
             'finance-template' as type,
             COALESCE(subject, 'Finance template') as description
           FROM finance_templates
           WHERE individual_account_id = ?
             AND (
               name LIKE ?
               OR COALESCE(subject, '') LIKE ?
               OR COALESCE(body_html, '') LIKE ?
             )
           ORDER BY created_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, pattern, pattern, limit) as IndividualSearchResultRow[];
      const footerSavedItems = db
        .prepare(
          `SELECT
             id,
             title as name,
             NULL as email,
             'footer-saved-item' as type,
             app_id,
             tab_id,
             app_id || ' / ' || tab_id ||
               CASE
                 WHEN subtitle IS NOT NULL AND subtitle <> '' THEN ' / ' || subtitle
                 ELSE ''
               END AS description
           FROM individual_footer_saved_items
           WHERE individual_account_id = ?
             AND (
               title LIKE ?
               OR COALESCE(subtitle, '') LIKE ?
               OR COALESCE(metadata_json, '') LIKE ?
             )
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(accountId, pattern, pattern, pattern, limit) as IndividualFooterSavedSearchResultRow[];
      const helpArticles = db
        .prepare(
          `SELECT
             id,
             title as name,
             NULL as email,
             'help-article' as type,
             slug,
             category ||
               CASE
                 WHEN summary IS NOT NULL AND summary <> '' THEN ' / ' || summary
                 ELSE ''
               END AS description
           FROM help_articles
           WHERE is_published = 1
             AND audience IN ('individual', 'all')
             AND school_id IS NULL
             AND (
               title LIKE ?
               OR COALESCE(summary, '') LIKE ?
               OR body_markdown LIKE ?
               OR category LIKE ?
             )
           ORDER BY sort_order ASC, title ASC
           LIMIT ?`,
        )
        .all(pattern, pattern, pattern, pattern, limit) as IndividualHelpArticleSearchResultRow[];

      const data: IndividualSearchResultItem[] = [
        ...documents,
        ...conversations,
        ...trainingSources,
        ...supportTickets,
        ...notifications,
        ...financeClients,
        ...financeInvoices,
        ...financeTemplates,
        ...footerSavedItems,
        ...helpArticles,
      ]
        .map((result) => {
          const path = getIndividualSearchPath(result);
          if (!path) {
            return null;
          }

          return {
            id: result.id,
            type: result.type,
            name: result.name,
            email: result.email,
            description: result.description ?? null,
            path,
          };
        })
        .filter((result): result is IndividualSearchResultItem => result !== null);

      recordIndividualSearchAnalytics({
        accountId,
        query: q,
        results: data,
        startedAt: startTime,
      });

      return res.json({ status: "success", data });
    }

    const sid = req.user.school_id;

    const students = db
      .prepare(
        "SELECT id, name, email, 'student' as type FROM students WHERE school_id = ? AND (name LIKE ? OR email LIKE ?) LIMIT ?",
      )
      .all(sid, pattern, pattern, limit) as SchoolSearchResultRow[];

    const users = db
      .prepare(
        "SELECT id, name, email, 'user' as type FROM users WHERE school_id = ? AND (name LIKE ? OR email LIKE ?) LIMIT ?",
      )
      .all(sid, pattern, pattern, limit) as SchoolSearchResultRow[];

    const courses = db
      .prepare(
        "SELECT id, name, NULL as email, 'course' as type FROM courses WHERE school_id = ? AND name LIKE ? LIMIT ?",
      )
      .all(sid, pattern, limit) as SchoolSearchResultRow[];

    const documents = db
      .prepare(
        "SELECT id, title as name, NULL as email, 'document' as type FROM documents WHERE school_id = ? AND title LIKE ? LIMIT ?",
      )
      .all(sid, pattern, limit) as SchoolSearchResultRow[];

    const events = db
      .prepare(
        "SELECT id, title as name, NULL as email, 'event' as type FROM school_events WHERE school_id = ? AND title LIKE ? LIMIT ?",
      )
      .all(sid, pattern, limit) as SchoolSearchResultRow[];

    const data = [...students, ...users, ...courses, ...documents, ...events].map((r) => ({
      ...r,
      path: schoolAdminSearchPathByType[r.type],
    }));

    res.json({ status: "success", data });
  }),
);

export default router;
