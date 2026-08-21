import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { isFooterAppId, isFooterAppTabId } from "../../shared/footer-apps";
import type { IndividualSearchResultItem } from "../../shared/individual";
import { qAll, qRun } from "../db-query";
import { type AuthRequest, type AuthUser, protect } from "../middleware/auth";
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

const schoolAdminSearchPathByType: Record<SchoolSearchResultType, string> = {
  student: "/student/academics",
  user: "/platform/profiles",
  course: "/student/courses",
  document: "/admissions/documents",
  event: "/school-life/calendar",
};

const providerSearchSql = {
  schools:
    "SELECT id, name, admin_email as email, 'school' as type FROM schools WHERE tenant_type = 'school' AND (name LIKE ? OR admin_email LIKE ?) LIMIT ?",
  individuals:
    "SELECT id, display_name as name, billing_email as email, 'individual' as type FROM individual_accounts WHERE display_name LIKE ? OR billing_email LIKE ? LIMIT ?",
  users:
    "SELECT id, name, email, 'user' as type FROM users WHERE name LIKE ? OR email LIKE ? LIMIT ?",
} as const;

const individualSearchSql = {
  documents: `SELECT
     id,
     title as name,
     NULL as email,
     'document' as type,
     type as description
   FROM documents
   WHERE individual_account_id = ? AND title LIKE ?
   ORDER BY updated_at DESC
   LIMIT ?`,
  conversations: `SELECT
     id,
     title as name,
     NULL as email,
     'conversation' as type,
     'Assistant conversation' as description
   FROM conversations
   WHERE individual_account_id = ? AND user_id = ? AND title LIKE ?
   ORDER BY updated_at DESC
   LIMIT ?`,
  trainingSources: `SELECT
     id,
     title as name,
     NULL as email,
     'knowledge' as type,
     source_type as description
   FROM training_sources
   WHERE individual_account_id = ? AND title LIKE ?
   ORDER BY updated_at DESC
   LIMIT ?`,
  supportTickets: `SELECT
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
  notifications: `SELECT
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
  financeClients: `SELECT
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
  financeInvoices: `SELECT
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
  financeTemplates: `SELECT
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
  footerSavedItems: `SELECT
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
  helpArticles: `SELECT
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
} as const;

const schoolSearchSql = {
  students:
    "SELECT id, name, email, 'student' as type FROM students WHERE school_id = ? AND (name LIKE ? OR email LIKE ?) LIMIT ?",
  users:
    "SELECT id, name, email, 'user' as type FROM users WHERE school_id = ? AND (name LIKE ? OR email LIKE ?) LIMIT ?",
  courses:
    "SELECT id, name, NULL as email, 'course' as type FROM courses WHERE school_id = ? AND name LIKE ? LIMIT ?",
  documents:
    "SELECT id, title as name, NULL as email, 'document' as type FROM documents WHERE school_id = ? AND title LIKE ? LIMIT ?",
  events:
    "SELECT id, title as name, NULL as email, 'event' as type FROM school_events WHERE school_id = ? AND title LIKE ? LIMIT ?",
} as const;

interface ProviderNavigationSearchResult {
  id: string;
  name: string;
  email: null;
  type: "navigation";
  description: string;
  path: string;
}

type ProviderSearchResultWithPath = ProviderSearchResultRow & { path: string };
type SchoolSearchResultWithPath = SchoolSearchResultRow & { path: string };
type ProviderSearchResult = ProviderNavigationSearchResult | ProviderSearchResultWithPath;

type IndividualSearchRow =
  | IndividualSearchResultRow
  | IndividualFooterSavedSearchResultRow
  | IndividualHelpArticleSearchResultRow;

interface SearchContext {
  query: string;
  pattern: string;
  limit: number;
  startedAt: number;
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

const isFooterSavedSearchResult = (
  result: IndividualSearchRow,
): result is IndividualFooterSavedSearchResultRow => result.type === "footer-saved-item";

const isHelpArticleSearchResult = (
  result: IndividualSearchRow,
): result is IndividualHelpArticleSearchResultRow =>
  result.type === "help-article" &&
  "slug" in result &&
  typeof result.slug === "string" &&
  result.slug.length > 0;

const getProviderNavigationSearchResults = (query: string) => {
  const normalizedQuery = query.toLowerCase();
  return providerNavigationSearchResults.filter((item) => {
    const haystack = [item.name, item.description, item.path].join(" ").toLowerCase();
    return haystack.includes(normalizedQuery);
  });
};

const getIndividualSearchPath = (result: IndividualSearchRow) => {
  if (result.type === "finance-client") return `/i/finance/clients/${result.id}`;
  if (result.type === "finance-invoice") return `/i/finance/invoices/${result.id}`;
  if (result.type === "finance-template") return `/i/finance/templates/${result.id}`;
  if (result.type === "knowledge") return `/i/assistant/knowledge/${result.id}`;
  if (result.type === "support-ticket") return `/i/support/tickets/${result.id}`;
  if (result.type === "conversation") return `/i/assistant/chat/${result.id}`;
  if (result.type === "document") return `/i/documents/library/${result.id}`;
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
  if (!normalizedQuery) return 0;

  const fields = [result.name, result.email, result.description]
    .filter((field): field is string => Boolean(field?.trim()))
    .map((field) => field.toLowerCase());

  if (fields.some((field) => field === normalizedQuery)) return 1;
  if (fields.some((field) => field.startsWith(normalizedQuery))) return 0.85;
  if (fields.some((field) => field.includes(normalizedQuery))) return 0.7;

  const terms = normalizedQuery
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);

  if (terms.length === 0) return 0;

  const haystack = fields.join(" ");
  const matchedTerms = terms.filter((term) => haystack.includes(term)).length;
  return Number(((matchedTerms / terms.length) * 0.6).toFixed(2));
};

const recordIndividualSearchAnalytics = async (input: {
  accountId: string;
  query: string;
  results: IndividualSearchResultItem[];
  startedAt: number;
}): Promise<void> => {
  const responseTimeMs = Math.max(0, Date.now() - input.startedAt);
  const topScore = input.results.reduce(
    (score, result) => Math.max(score, scoreKeywordMatch(input.query, result)),
    0,
  );

  try {
    await qRun(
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
      [
        uuidv4(),
        input.accountId,
        input.query.substring(0, 500),
        input.results.length,
        topScore,
        "workspace_global",
        responseTimeMs,
      ],
    );
  } catch (error) {
    logger.debug("Individual search analytics insert failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

async function searchProviderWorkspace(context: SearchContext): Promise<ProviderSearchResult[]> {
  const [schools, individuals, users] = await Promise.all([
    qAll<ProviderSearchResultRow>(providerSearchSql.schools, [
      context.pattern,
      context.pattern,
      context.limit,
    ]),
    qAll<ProviderSearchResultRow>(providerSearchSql.individuals, [
      context.pattern,
      context.pattern,
      context.limit,
    ]),
    qAll<ProviderSearchResultRow>(providerSearchSql.users, [
      context.pattern,
      context.pattern,
      context.limit,
    ]),
  ]);

  const records = [...schools, ...individuals, ...users].map((result) => ({
    ...result,
    path: providerSearchPathByType[result.type],
  }));

  return [...getProviderNavigationSearchResults(context.query), ...records];
}

async function loadIndividualPrimaryRows(
  accountId: string,
  userId: string,
  context: SearchContext,
): Promise<IndividualSearchRow[]> {
  const { pattern, limit } = context;
  const [documents, conversations, trainingSources, supportTickets, notifications] =
    await Promise.all([
      qAll<IndividualSearchResultRow>(individualSearchSql.documents, [accountId, pattern, limit]),
      qAll<IndividualSearchResultRow>(individualSearchSql.conversations, [
        accountId,
        userId,
        pattern,
        limit,
      ]),
      qAll<IndividualSearchResultRow>(individualSearchSql.trainingSources, [
        accountId,
        pattern,
        limit,
      ]),
      qAll<IndividualSearchResultRow>(individualSearchSql.supportTickets, [
        accountId,
        pattern,
        pattern,
        limit,
      ]),
      qAll<IndividualSearchResultRow>(individualSearchSql.notifications, [
        accountId,
        userId,
        pattern,
        pattern,
        pattern,
        limit,
      ]),
    ]);

  return [...documents, ...conversations, ...trainingSources, ...supportTickets, ...notifications];
}

async function loadIndividualFinanceRows(
  accountId: string,
  context: SearchContext,
): Promise<IndividualSearchRow[]> {
  const { pattern, limit } = context;
  const [financeClients, financeInvoices, financeTemplates] = await Promise.all([
    qAll<IndividualSearchResultRow>(individualSearchSql.financeClients, [
      accountId,
      pattern,
      pattern,
      pattern,
      limit,
    ]),
    qAll<IndividualSearchResultRow>(individualSearchSql.financeInvoices, [
      accountId,
      pattern,
      pattern,
      pattern,
      pattern,
      limit,
    ]),
    qAll<IndividualSearchResultRow>(individualSearchSql.financeTemplates, [
      accountId,
      pattern,
      pattern,
      pattern,
      limit,
    ]),
  ]);

  return [...financeClients, ...financeInvoices, ...financeTemplates];
}

async function loadIndividualFooterHelpRows(
  accountId: string,
  context: SearchContext,
): Promise<IndividualSearchRow[]> {
  const { pattern, limit } = context;
  const [footerSavedItems, helpArticles] = await Promise.all([
    qAll<IndividualFooterSavedSearchResultRow>(individualSearchSql.footerSavedItems, [
      accountId,
      pattern,
      pattern,
      pattern,
      limit,
    ]),
    qAll<IndividualHelpArticleSearchResultRow>(individualSearchSql.helpArticles, [
      pattern,
      pattern,
      pattern,
      pattern,
      limit,
    ]),
  ]);

  return [...footerSavedItems, ...helpArticles];
}

function toIndividualSearchItem(result: IndividualSearchRow): IndividualSearchResultItem | null {
  const path = getIndividualSearchPath(result);
  if (!path) return null;

  return {
    id: result.id,
    type: result.type,
    name: result.name,
    email: result.email,
    description: result.description ?? null,
    path,
  };
}

async function searchIndividualWorkspace(
  user: AuthUser,
  context: SearchContext,
): Promise<IndividualSearchResultItem[]> {
  const accountId = user.individual_account_id;
  if (!accountId) throw new AppError("Individual account not found.", 404);

  const rowsByDomain = await Promise.all([
    loadIndividualPrimaryRows(accountId, user.id, context),
    loadIndividualFinanceRows(accountId, context),
    loadIndividualFooterHelpRows(accountId, context),
  ]);

  const data = rowsByDomain
    .flat()
    .map(toIndividualSearchItem)
    .filter((result): result is IndividualSearchResultItem => result !== null);

  await recordIndividualSearchAnalytics({
    accountId,
    query: context.query,
    results: data,
    startedAt: context.startedAt,
  });

  return data;
}

async function searchSchoolWorkspace(
  schoolId: string | null,
  context: SearchContext,
): Promise<SchoolSearchResultWithPath[]> {
  const { pattern, limit } = context;
  const [students, users, courses, documents, events] = await Promise.all([
    qAll<SchoolSearchResultRow>(schoolSearchSql.students, [schoolId, pattern, pattern, limit]),
    qAll<SchoolSearchResultRow>(schoolSearchSql.users, [schoolId, pattern, pattern, limit]),
    qAll<SchoolSearchResultRow>(schoolSearchSql.courses, [schoolId, pattern, limit]),
    qAll<SchoolSearchResultRow>(schoolSearchSql.documents, [schoolId, pattern, limit]),
    qAll<SchoolSearchResultRow>(schoolSearchSql.events, [schoolId, pattern, limit]),
  ]);

  return [...students, ...users, ...courses, ...documents, ...events].map((result) => ({
    ...result,
    path: schoolAdminSearchPathByType[result.type],
  }));
}

router.get(
  "/",
  validate(searchQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!query || query.length < 2) {
      return res.json({ status: "success", data: [] });
    }

    const context: SearchContext = {
      query,
      pattern: `%${query}%`,
      limit: 5,
      startedAt: Date.now(),
    };

    if (isProviderRole(req.user.role)) {
      const data = await searchProviderWorkspace(context);
      return res.json({ status: "success", data });
    }

    if (isIndividualRole(req.user.role)) {
      const data = await searchIndividualWorkspace(req.user, context);
      return res.json({ status: "success", data });
    }

    const data = await searchSchoolWorkspace(req.user.school_id ?? null, context);
    res.json({ status: "success", data });
  }),
);

export default router;
