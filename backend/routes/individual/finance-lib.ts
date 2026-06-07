import crypto from "crypto";
import db from "../../db";
import type { AuthRequest } from "../../middleware/auth";
import { AppError } from "../../utils/error-handler";

export interface FinanceBillingAddress {
  company?: string | null;
  contact_name?: string | null;
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country?: string | null;
}

export interface FinanceTemplateConfig {
  placeholders: string[];
  tone?: "professional" | "friendly" | "direct";
  footer_note?: string | null;
  payment_instructions?: string | null;
  reply_to?: string | null;
  cta_label?: string | null;
}

export interface FinanceClientRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address_json: string;
  billing_address: FinanceBillingAddress;
  created_at: string;
  updated_at: string;
  invoice_count: number;
  total_billed: number;
  outstanding_total: number;
  last_invoice_at: string | null;
}

export interface FinanceInvoiceRow {
  id: string;
  invoice_number: string;
  client_id: string | null;
  client_name: string | null;
  status: "draft" | "sent" | "paid" | "cancelled";
  total_amount: number | null;
  currency: string;
  due_date: string | null;
  metadata_json: string;
  overdue: boolean;
  paid_amount: number;
  balance_due: number;
  payment_count: number;
  delivery_status: "recorded" | "sent" | "failed" | null;
  last_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinanceLineItemRow {
  id: string;
  description: string;
  quantity: number;
  unit_amount: number;
  tax_amount: number;
  line_total: number;
  created_at: string;
}

export interface FinanceTemplateRow {
  id: string;
  name: string;
  subject: string | null;
  body_html: string | null;
  template_json: string | null;
  config: FinanceTemplateConfig;
  created_at: string;
}

export interface FinanceInvoicePaymentRow {
  id: string;
  invoice_id: string;
  entry_type: "payment" | "refund";
  amount: number;
  currency: string;
  payment_date: string;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export interface FinanceInvoiceDeliveryRow {
  id: string;
  invoice_id: string;
  template_id: string | null;
  recipient_email: string;
  subject: string;
  body_html: string;
  status: "recorded" | "sent" | "failed";
  failure_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface FinanceImportRunRow {
  id: string;
  source_name: string | null;
  delimiter: string;
  mode: "skip_existing" | "upsert";
  total_rows: number;
  imported_count: number;
  updated_count: number;
  skipped_count: number;
  invalid_count: number;
  error_count: number;
  summary_json: string;
  created_at: string;
}

export interface FinanceMonthRow {
  month: string;
  invoice_count: number;
  invoiced_total: number;
  collected_total: number;
}

export interface FinanceStatusRow {
  status: string;
  count: number;
  total_amount: number;
}

export interface FinanceCountRow {
  count: number;
}

export interface FinanceTotalRow {
  total: number;
}

export interface FinanceImportPreviewRow {
  index: number;
  raw: Record<string, string>;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address_json: string;
  errors: string[];
  action: "create" | "update" | "skip";
}

export interface FinanceImportPayload {
  csv: string;
  delimiter?: string;
  mode?: "skip_existing" | "upsert";
  source_name?: string | null;
}

export interface FinanceImportPreviewResult {
  headers: string[];
  rows: FinanceImportPreviewRow[];
  summary: {
    total_rows: number;
    valid_rows: number;
    invalid_rows: number;
    create_rows: number;
    update_rows: number;
    skip_rows: number;
  };
}

export type FinanceClientListView = "all" | "attention" | "uninvoiced";

export interface FinanceClientListQuery {
  search?: string;
  view?: FinanceClientListView;
  page?: number;
  limit?: number;
  sortBy?:
    | "updated_at"
    | "created_at"
    | "name"
    | "outstanding_total"
    | "total_billed"
    | "invoice_count";
  sortDir?: "asc" | "desc";
}

export interface FinanceClientListSummary {
  total_clients: number;
  total_invoices: number;
  total_billed: number;
  outstanding_total: number;
  attention_count: number;
  uninvoiced_count: number;
}

export interface FinanceClientListResult {
  data: FinanceClientRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: FinanceClientListSummary;
  spotlight: FinanceClientRow[];
}

export type FinanceInvoiceListStatus =
  | "all"
  | "draft"
  | "sent"
  | "paid"
  | "cancelled"
  | "overdue";

export interface FinanceInvoiceListQuery {
  search?: string;
  status?: FinanceInvoiceListStatus;
  client_id?: string;
  page?: number;
  limit?: number;
  sortBy?:
    | "created_at"
    | "updated_at"
    | "due_date"
    | "total_amount"
    | "invoice_number"
    | "status";
  sortDir?: "asc" | "desc";
  start_date?: string;
  end_date?: string;
}

export interface FinanceInvoiceListSummary {
  total: number;
  draft: number;
  sent: number;
  paid: number;
  cancelled: number;
  overdue: number;
  outstanding_total: number;
  collected_total: number;
}

export interface FinanceInvoiceListResult {
  data: FinanceInvoiceRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: FinanceInvoiceListSummary;
}

export interface FinanceReportQuery {
  start_date?: string;
  end_date?: string;
  client_id?: string;
  status?: FinanceInvoiceListStatus;
}

export interface FinanceReportResult {
  summary: {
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
  };
  status_breakdown: FinanceStatusRow[];
  monthly_trend: FinanceMonthRow[];
  top_clients: Array<{
    client_id: string;
    client_name: string;
    invoice_count: number;
    total_billed: number;
    outstanding_total: number;
    last_invoice_at: string | null;
  }>;
  recent_invoices: FinanceInvoiceRow[];
}

export interface FinanceAccountProfile {
  display_name: string;
  billing_email: string;
}

export interface RenderedInvoiceDelivery {
  recipient_email: string;
  subject: string;
  body_html: string;
  text: string;
  template_id: string | null;
}

export type FinanceTemplatePreviewSource =
  | "selected_invoice"
  | "latest_invoice"
  | "account_only";

export interface RenderedInvoiceTemplatePreview extends RenderedInvoiceDelivery {
  context: {
    source: FinanceTemplatePreviewSource;
    account_name: string;
    billing_email: string;
    invoice_id: string | null;
    invoice_number: string | null;
    client_id: string | null;
    client_name: string | null;
    recipient_email: string | null;
  };
}

export interface FinanceTemplateRenderSource {
  template_id: string | null;
  subject: string | null;
  body_html: string | null;
  config: FinanceTemplateConfig;
}

const DEFAULT_BILLING_ADDRESS: FinanceBillingAddress = {
  company: null,
  contact_name: null,
  address_line1: null,
  address_line2: null,
  city: null,
  region: null,
  postal_code: null,
  country: null,
};

const DEFAULT_TEMPLATE_CONFIG: FinanceTemplateConfig = {
  placeholders: [
    "client_name",
    "account_name",
    "invoice_number",
    "due_date",
    "total_amount",
    "balance_due",
  ],
  tone: "professional",
  footer_note: null,
  payment_instructions: null,
  reply_to: null,
  cta_label: null,
};

const DEFAULT_INVOICE_SUBJECT_TEMPLATE =
  "Invoice {{invoice_number}} from {{account_name}}";

const DEFAULT_INVOICE_BODY_TEMPLATE = [
  "Hello {{client_name}},",
  "",
  "Your invoice {{invoice_number}} is ready.",
  "Total due: {{total_amount}}",
  "Balance due: {{balance_due}}",
  "Due date: {{due_date}}",
  "",
  "{{note}}",
].join("\n");

const PAYMENT_NET_SQL = `
  COALESCE(
    (
      SELECT SUM(
        CASE
          WHEN p.entry_type = 'payment' THEN p.amount
          ELSE -p.amount
        END
      )
      FROM finance_invoice_payments p
      WHERE p.invoice_id = i.id
    ),
    0
  )
`;

const PAYMENT_COUNT_SQL = `
  (
    SELECT COUNT(*)
    FROM finance_invoice_payments p
    WHERE p.invoice_id = i.id
  )
`;

const LAST_DELIVERY_STATUS_SQL = `
  (
    SELECT d.status
    FROM finance_invoice_deliveries d
    WHERE d.invoice_id = i.id
    ORDER BY COALESCE(d.sent_at, d.created_at) DESC, d.created_at DESC
    LIMIT 1
  )
`;

const LAST_DELIVERY_AT_SQL = `
  (
    SELECT COALESCE(d.sent_at, d.created_at)
    FROM finance_invoice_deliveries d
    WHERE d.invoice_id = i.id
    ORDER BY COALESCE(d.sent_at, d.created_at) DESC, d.created_at DESC
    LIMIT 1
  )
`;

const CLIENT_OUTSTANDING_SQL = `
  COALESCE(
    SUM(
      CASE
        WHEN i.status NOT IN ('paid', 'cancelled') THEN
          CASE
            WHEN COALESCE(i.total_amount, 0) - ${PAYMENT_NET_SQL} > 0
              THEN COALESCE(i.total_amount, 0) - ${PAYMENT_NET_SQL}
            ELSE 0
          END
        ELSE 0
      END
    ),
    0
  )
`;

export const CLIENT_SELECT = `
  c.id,
  c.name,
  c.email,
  c.phone,
  c.billing_address_json,
  c.created_at,
  c.updated_at,
  COUNT(i.id) as invoice_count,
  COALESCE(SUM(CASE WHEN i.status != 'cancelled' THEN COALESCE(i.total_amount, 0) ELSE 0 END), 0) as total_billed,
  ${CLIENT_OUTSTANDING_SQL} as outstanding_total,
  MAX(i.created_at) as last_invoice_at
`;

export const INVOICE_SELECT = `
  i.id,
  i.invoice_number,
  i.client_id,
  c.name as client_name,
  i.status,
  i.total_amount,
  i.currency,
  i.due_date,
  i.metadata_json,
  CASE
    WHEN i.due_date IS NOT NULL
      AND datetime(i.due_date) < datetime('now')
      AND i.status NOT IN ('paid', 'cancelled')
    THEN 1
    ELSE 0
  END as overdue,
  ${PAYMENT_NET_SQL} as paid_amount,
  ${PAYMENT_COUNT_SQL} as payment_count,
  ${LAST_DELIVERY_STATUS_SQL} as delivery_status,
  ${LAST_DELIVERY_AT_SQL} as last_sent_at,
  i.created_at,
  i.updated_at
`;

export const LINE_ITEM_SELECT = `
  id,
  description,
  quantity,
  unit_amount,
  tax_amount,
  line_total,
  created_at
`;

export const TEMPLATE_SELECT = `
  id,
  name,
  subject,
  body_html,
  template_json,
  created_at
`;

const PAYMENT_SELECT = `
  id,
  invoice_id,
  entry_type,
  amount,
  currency,
  payment_date,
  reference,
  note,
  created_at
`;

const DELIVERY_SELECT = `
  id,
  invoice_id,
  template_id,
  recipient_email,
  subject,
  body_html,
  status,
  failure_message,
  sent_at,
  created_at
`;

const IMPORT_RUN_SELECT = `
  id,
  source_name,
  delimiter,
  mode,
  total_rows,
  imported_count,
  updated_count,
  skipped_count,
  invalid_count,
  error_count,
  summary_json,
  created_at
`;

const CLIENT_GROUP_BY = `
  c.id,
  c.name,
  c.email,
  c.phone,
  c.billing_address_json,
  c.created_at,
  c.updated_at
`;

type FinanceClientSortColumn = NonNullable<FinanceClientListQuery["sortBy"]>;
type FinanceInvoiceSortColumn = NonNullable<FinanceInvoiceListQuery["sortBy"]>;

const qualifyColumns = (alias: string, columns: readonly string[]) =>
  columns.map((column) => `${alias}.${column}`).join(", ");

const CLIENT_LIST_COLUMNS = [
  "id",
  "name",
  "email",
  "phone",
  "billing_address_json",
  "created_at",
  "updated_at",
  "invoice_count",
  "total_billed",
  "outstanding_total",
  "last_invoice_at",
] as const;

const INVOICE_LIST_COLUMNS = [
  "id",
  "invoice_number",
  "client_id",
  "client_name",
  "status",
  "total_amount",
  "currency",
  "due_date",
  "metadata_json",
  "overdue",
  "paid_amount",
  "payment_count",
  "delivery_status",
  "last_sent_at",
  "created_at",
  "updated_at",
] as const;

const CLIENT_LIST_SELECT = qualifyColumns("client_rows", CLIENT_LIST_COLUMNS);
const INVOICE_LIST_SELECT = qualifyColumns("invoice_rows", INVOICE_LIST_COLUMNS);

const CLIENT_SORT_COLUMNS = {
  updated_at: "updated_at",
  created_at: "created_at",
  name: "name",
  outstanding_total: "outstanding_total",
  total_billed: "total_billed",
  invoice_count: "invoice_count",
} satisfies Record<FinanceClientSortColumn, string>;

const INVOICE_SORT_COLUMNS = {
  created_at: "created_at",
  updated_at: "updated_at",
  due_date: "due_date",
  total_amount: "total_amount",
  invoice_number: "invoice_number",
  status: "status",
} satisfies Record<FinanceInvoiceSortColumn, string>;

const resolveClientSortColumn = (
  sortBy: FinanceClientListQuery["sortBy"] | undefined,
) => CLIENT_SORT_COLUMNS[sortBy ?? "updated_at"];

const resolveInvoiceSortColumn = (
  sortBy: FinanceInvoiceListQuery["sortBy"] | undefined,
) => INVOICE_SORT_COLUMNS[sortBy ?? "created_at"];

const toNumber = (value: unknown) => Number(value ?? 0);

const toNullableTrimmedText = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

export const requireAccountId = (req: AuthRequest) => {
  const accountId = req.user.individual_account_id;
  if (!accountId) {
    throw new AppError("Individual account not found.", 404);
  }
  return accountId;
};

export const normalizeCurrency = (value: unknown) => {
  if (typeof value !== "string" || !value.trim()) {
    return "USD";
  }

  return value.trim().toUpperCase().slice(0, 3);
};

export const normalizeOptionalText = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

export const normalizeJsonText = (
  value: unknown,
  fieldName: string,
  fallback: string,
) => {
  if (typeof value !== "string" || !value.trim()) {
    return fallback;
  }

  try {
    JSON.parse(value);
    return value;
  } catch {
    throw new AppError(`Invalid ${fieldName} payload.`, 400);
  }
};

const normalizeJsonRecord = <T extends Record<string, unknown>>(
  value: unknown,
  fieldName: string,
  fallback: T,
) => {
  if (typeof value === "string") {
    return normalizeJsonText(value, fieldName, JSON.stringify(fallback));
  }

  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return JSON.stringify(value);
  }

  if (value === undefined || value === null) {
    return JSON.stringify(fallback);
  }

  throw new AppError(`Invalid ${fieldName} payload.`, 400);
};

export const parseInvoiceMetadata = (value: string | null | undefined) => {
  if (!value) return {};
  try {
    return JSON.parse(value) as { template_id?: string; note?: string };
  } catch {
    return {};
  }
};

export const parseBillingAddress = (
  value: string | null | undefined,
): FinanceBillingAddress => {
  if (!value) {
    return { ...DEFAULT_BILLING_ADDRESS };
  }

  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return {
      company: toNullableTrimmedText(parsed.company),
      contact_name: toNullableTrimmedText(parsed.contact_name),
      address_line1: toNullableTrimmedText(parsed.address_line1),
      address_line2: toNullableTrimmedText(parsed.address_line2),
      city: toNullableTrimmedText(parsed.city),
      region: toNullableTrimmedText(parsed.region),
      postal_code: toNullableTrimmedText(parsed.postal_code),
      country: toNullableTrimmedText(parsed.country),
    };
  } catch {
    return { ...DEFAULT_BILLING_ADDRESS };
  }
};

export const normalizeBillingAddressJson = (
  value: unknown,
  fallback: string,
) => normalizeJsonRecord(value, "billing address", parseBillingAddress(fallback));

export const parseTemplateConfig = (
  value: string | null | undefined,
): FinanceTemplateConfig => {
  if (!value) {
    return { ...DEFAULT_TEMPLATE_CONFIG };
  }

  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const placeholders = Array.isArray(parsed.placeholders)
      ? parsed.placeholders.filter(
          (placeholder): placeholder is string =>
            typeof placeholder === "string" && placeholder.trim().length > 0,
        )
      : DEFAULT_TEMPLATE_CONFIG.placeholders;

    const tone =
      parsed.tone === "professional" ||
      parsed.tone === "friendly" ||
      parsed.tone === "direct"
        ? parsed.tone
        : DEFAULT_TEMPLATE_CONFIG.tone;

    return {
      placeholders,
      tone,
      footer_note: toNullableTrimmedText(parsed.footer_note),
      payment_instructions: toNullableTrimmedText(parsed.payment_instructions),
      reply_to: toNullableTrimmedText(parsed.reply_to),
      cta_label: toNullableTrimmedText(parsed.cta_label),
    };
  } catch {
    return { ...DEFAULT_TEMPLATE_CONFIG };
  }
};

export const normalizeTemplateConfigJson = (
  value: unknown,
  fallback: string,
) => {
  const fallbackConfig = parseTemplateConfig(fallback);
  const jsonText = normalizeJsonRecord(value, "template metadata", fallbackConfig);
  const parsed = parseTemplateConfig(jsonText);
  return JSON.stringify(parsed);
};

export const createInvoiceNumber = () =>
  `INV-${new Date().toISOString().replace(/\D/g, "").slice(0, 8)}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

export const formatMonthLabel = (month: string) => {
  const [year, monthIndex] = month.split("-").map(Number);
  if (!year || !monthIndex) return month;

  return new Date(Date.UTC(year, monthIndex - 1, 1)).toLocaleDateString(
    undefined,
    {
      month: "short",
      year: "2-digit",
    },
  );
};

const normalizeSearchTerm = (search: string | undefined) => {
  const trimmed = search?.trim().toLowerCase();
  return trimmed ? `%${trimmed}%` : null;
};

const hydrateClientRow = (
  row: Omit<FinanceClientRow, "billing_address" | "invoice_count" | "total_billed" | "outstanding_total"> & {
    invoice_count: number | string;
    total_billed: number | string;
    outstanding_total: number | string;
  },
): FinanceClientRow => ({
  ...row,
  billing_address: parseBillingAddress(row.billing_address_json),
  invoice_count: toNumber(row.invoice_count),
  total_billed: toNumber(row.total_billed),
  outstanding_total: toNumber(row.outstanding_total),
});

const hydrateInvoiceRow = (
  row: Omit<
    FinanceInvoiceRow,
    "overdue" | "paid_amount" | "balance_due" | "payment_count" | "delivery_status"
  > & {
    overdue: number | boolean;
    paid_amount: number | string;
    payment_count: number | string;
    delivery_status: string | null;
  },
): FinanceInvoiceRow => {
  const totalAmount = row.total_amount !== null ? Number(row.total_amount) : null;
  const paidAmount = toNumber(row.paid_amount);
  const balanceDue =
    totalAmount !== null ? Math.max(Number(totalAmount) - paidAmount, 0) : 0;

  return {
    ...row,
    total_amount: totalAmount,
    overdue: Boolean(row.overdue),
    paid_amount: paidAmount,
    balance_due: balanceDue,
    payment_count: toNumber(row.payment_count),
    delivery_status:
      row.delivery_status === "recorded" ||
      row.delivery_status === "sent" ||
      row.delivery_status === "failed"
        ? row.delivery_status
        : null,
  };
};

const hydrateLineItemRow = (
  row: Omit<FinanceLineItemRow, "quantity" | "unit_amount" | "tax_amount" | "line_total"> & {
    quantity: number | string;
    unit_amount: number | string;
    tax_amount: number | string;
    line_total: number | string;
  },
): FinanceLineItemRow => ({
  ...row,
  quantity: toNumber(row.quantity),
  unit_amount: toNumber(row.unit_amount),
  tax_amount: toNumber(row.tax_amount),
  line_total: toNumber(row.line_total),
});

const hydrateTemplateRow = (
  row: Omit<FinanceTemplateRow, "config">,
): FinanceTemplateRow => ({
  ...row,
  config: parseTemplateConfig(row.template_json),
});

const hydratePaymentRow = (
  row: Omit<FinanceInvoicePaymentRow, "amount"> & { amount: number | string },
): FinanceInvoicePaymentRow => ({
  ...row,
  amount: toNumber(row.amount),
});

const buildClientListSubquery = (
  accountId: string,
  query: FinanceClientListQuery = {},
) => {
  const whereClauses = ["c.individual_account_id = ?"];
  const params: Array<string | number> = [accountId];
  const searchTerm = normalizeSearchTerm(query.search);

  if (searchTerm) {
    whereClauses.push(
      "(LOWER(c.name) LIKE ? OR LOWER(COALESCE(c.email, '')) LIKE ? OR LOWER(COALESCE(c.phone, '')) LIKE ?)",
    );
    params.push(searchTerm, searchTerm, searchTerm);
  }

  let havingClause = "";
  if (query.view === "attention") {
    havingClause = `HAVING ${CLIENT_OUTSTANDING_SQL} > 0`;
  } else if (query.view === "uninvoiced") {
    havingClause = "HAVING COUNT(i.id) = 0";
  }

  return {
    sql: `
      SELECT ${CLIENT_SELECT}
      FROM finance_clients c
      LEFT JOIN finance_invoices i
        ON i.client_id = c.id
       AND i.individual_account_id = c.individual_account_id
      WHERE ${whereClauses.join(" AND ")}
      GROUP BY ${CLIENT_GROUP_BY}
      ${havingClause}
    `,
    params,
  };
};

const buildInvoiceListSubquery = (
  accountId: string,
  query: FinanceInvoiceListQuery = {},
) => {
  const whereClauses = ["i.individual_account_id = ?"];
  const params: Array<string | number> = [accountId];
  const searchTerm = normalizeSearchTerm(query.search);

  if (query.client_id) {
    whereClauses.push("i.client_id = ?");
    params.push(query.client_id);
  }

  if (query.start_date) {
    whereClauses.push("date(i.created_at) >= date(?)");
    params.push(query.start_date);
  }

  if (query.end_date) {
    whereClauses.push("date(i.created_at) <= date(?)");
    params.push(query.end_date);
  }

  if (query.status && query.status !== "all") {
    if (query.status === "overdue") {
      whereClauses.push(
        `i.due_date IS NOT NULL
         AND datetime(i.due_date) < datetime('now')
         AND i.status NOT IN ('paid', 'cancelled')`,
      );
    } else {
      whereClauses.push("i.status = ?");
      params.push(query.status);
    }
  }

  if (searchTerm) {
    whereClauses.push(
      "(LOWER(i.invoice_number) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ? OR LOWER(i.status) LIKE ?)",
    );
    params.push(searchTerm, searchTerm, searchTerm);
  }

  return {
    sql: `
      SELECT ${INVOICE_SELECT}
      FROM finance_invoices i
      LEFT JOIN finance_clients c
        ON c.id = i.client_id
       AND c.individual_account_id = i.individual_account_id
      WHERE ${whereClauses.join(" AND ")}
    `,
    params,
  };
};

export const fetchClientListPage = (
  accountId: string,
  query: FinanceClientListQuery = {},
): FinanceClientListResult => {
  const page = query.page && query.page > 0 ? query.page : 1;
  const limit = query.limit && query.limit > 0 ? query.limit : 12;
  const offset = (page - 1) * limit;
  const sortBy = resolveClientSortColumn(query.sortBy);
  const sortDir = query.sortDir === "asc" ? "ASC" : "DESC";
  const baseQuery = buildClientListSubquery(accountId, query);

  const countRow = db
    .prepare(`SELECT COUNT(*) as count FROM (${baseQuery.sql}) client_rows`)
    .get(...baseQuery.params) as FinanceCountRow | undefined;

  const summaryRow = db
    .prepare(
      `SELECT
         COUNT(*) as total_clients,
         COALESCE(SUM(invoice_count), 0) as total_invoices,
         COALESCE(SUM(total_billed), 0) as total_billed,
         COALESCE(SUM(outstanding_total), 0) as outstanding_total,
         COALESCE(SUM(CASE WHEN outstanding_total > 0 THEN 1 ELSE 0 END), 0) as attention_count,
         COALESCE(SUM(CASE WHEN invoice_count = 0 THEN 1 ELSE 0 END), 0) as uninvoiced_count
       FROM (${baseQuery.sql}) client_rows`,
    )
    .get(...baseQuery.params) as
    | {
        total_clients: number;
        total_invoices: number;
        total_billed: number;
        outstanding_total: number;
        attention_count: number;
        uninvoiced_count: number;
      }
    | undefined;

  const data = db
    .prepare(
      `SELECT ${CLIENT_LIST_SELECT}
       FROM (${baseQuery.sql}) client_rows
       ORDER BY ${sortBy} ${sortDir}, updated_at DESC, created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...baseQuery.params, limit, offset) as Array<
      Omit<FinanceClientRow, "billing_address" | "invoice_count" | "total_billed" | "outstanding_total"> & {
        invoice_count: number | string;
        total_billed: number | string;
        outstanding_total: number | string;
      }
    >;

  const spotlight = db
    .prepare(
      `SELECT ${CLIENT_LIST_SELECT}
       FROM (${baseQuery.sql}) client_rows
       ORDER BY outstanding_total DESC, invoice_count DESC, updated_at DESC
       LIMIT 3`,
    )
    .all(...baseQuery.params) as Array<
      Omit<FinanceClientRow, "billing_address" | "invoice_count" | "total_billed" | "outstanding_total"> & {
        invoice_count: number | string;
        total_billed: number | string;
        outstanding_total: number | string;
      }
    >;

  const total = Number(countRow?.count ?? 0);

  return {
    data: data.map(hydrateClientRow),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      total_clients: Number(summaryRow?.total_clients ?? 0),
      total_invoices: Number(summaryRow?.total_invoices ?? 0),
      total_billed: Number(summaryRow?.total_billed ?? 0),
      outstanding_total: Number(summaryRow?.outstanding_total ?? 0),
      attention_count: Number(summaryRow?.attention_count ?? 0),
      uninvoiced_count: Number(summaryRow?.uninvoiced_count ?? 0),
    },
    spotlight: spotlight.map(hydrateClientRow),
  };
};

export const fetchInvoiceListPage = (
  accountId: string,
  query: FinanceInvoiceListQuery = {},
): FinanceInvoiceListResult => {
  const page = query.page && query.page > 0 ? query.page : 1;
  const limit = query.limit && query.limit > 0 ? query.limit : 12;
  const offset = (page - 1) * limit;
  const sortBy = resolveInvoiceSortColumn(query.sortBy);
  const sortDir = query.sortDir === "asc" ? "ASC" : "DESC";
  const baseQuery = buildInvoiceListSubquery(accountId, query);

  const countRow = db
    .prepare(`SELECT COUNT(*) as count FROM (${baseQuery.sql}) invoice_rows`)
    .get(...baseQuery.params) as FinanceCountRow | undefined;

  const summaryRow = db
    .prepare(
      `SELECT
         COUNT(*) as total,
         COALESCE(SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END), 0) as draft,
         COALESCE(SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END), 0) as sent,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) as paid,
         COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) as cancelled,
         COALESCE(SUM(CASE WHEN overdue = 1 THEN 1 ELSE 0 END), 0) as overdue,
         COALESCE(
           SUM(
             CASE
               WHEN status IN ('draft', 'sent')
                 THEN CASE
                   WHEN COALESCE(total_amount, 0) - COALESCE(paid_amount, 0) > 0
                     THEN COALESCE(total_amount, 0) - COALESCE(paid_amount, 0)
                   ELSE 0
                 END
               ELSE 0
             END
           ),
           0
         ) as outstanding_total,
         COALESCE(SUM(COALESCE(paid_amount, 0)), 0) as collected_total
       FROM (${baseQuery.sql}) invoice_rows`,
    )
    .get(...baseQuery.params) as
    | {
        total: number;
        draft: number;
        sent: number;
        paid: number;
        cancelled: number;
        overdue: number;
        outstanding_total: number;
        collected_total: number;
      }
    | undefined;

  const data = db
    .prepare(
      `SELECT ${INVOICE_LIST_SELECT}
       FROM (${baseQuery.sql}) invoice_rows
       ORDER BY ${sortBy} ${sortDir}, created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...baseQuery.params, limit, offset) as Array<
      Omit<
        FinanceInvoiceRow,
        "overdue" | "paid_amount" | "balance_due" | "payment_count" | "delivery_status"
      > & {
        overdue: number | boolean;
        paid_amount: number | string;
        payment_count: number | string;
        delivery_status: string | null;
      }
    >;

  const total = Number(countRow?.count ?? 0);

  return {
    data: data.map(hydrateInvoiceRow),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      total: Number(summaryRow?.total ?? 0),
      draft: Number(summaryRow?.draft ?? 0),
      sent: Number(summaryRow?.sent ?? 0),
      paid: Number(summaryRow?.paid ?? 0),
      cancelled: Number(summaryRow?.cancelled ?? 0),
      overdue: Number(summaryRow?.overdue ?? 0),
      outstanding_total: Number(summaryRow?.outstanding_total ?? 0),
      collected_total: Number(summaryRow?.collected_total ?? 0),
    },
  };
};

export const fetchClientList = (
  accountId: string,
  query: FinanceClientListQuery = {},
) => {
  const baseQuery = buildClientListSubquery(accountId, query);
  const rows = db
    .prepare(
      `SELECT ${CLIENT_LIST_SELECT}
       FROM (${baseQuery.sql}) client_rows
       ORDER BY updated_at DESC, created_at DESC`,
    )
    .all(...baseQuery.params) as Array<
      Omit<FinanceClientRow, "billing_address" | "invoice_count" | "total_billed" | "outstanding_total"> & {
        invoice_count: number | string;
        total_billed: number | string;
        outstanding_total: number | string;
      }
    >;

  return rows.map(hydrateClientRow);
};

export const findClientForAccount = (clientId: string, accountId: string) => {
  const row = db
    .prepare(
      `SELECT ${CLIENT_SELECT}
       FROM finance_clients c
       LEFT JOIN finance_invoices i
         ON i.client_id = c.id
        AND i.individual_account_id = c.individual_account_id
       WHERE c.id = ? AND c.individual_account_id = ?
       GROUP BY ${CLIENT_GROUP_BY}
       LIMIT 1`,
    )
    .get(clientId, accountId) as
    | (Omit<
        FinanceClientRow,
        "billing_address" | "invoice_count" | "total_billed" | "outstanding_total"
      > & {
        invoice_count: number | string;
        total_billed: number | string;
        outstanding_total: number | string;
      })
    | undefined;

  return row ? hydrateClientRow(row) : undefined;
};

export const fetchInvoiceList = (
  accountId: string,
  query: FinanceInvoiceListQuery = {},
) => {
  const baseQuery = buildInvoiceListSubquery(accountId, query);
  const rows = db
    .prepare(
      `SELECT ${INVOICE_LIST_SELECT}
       FROM (${baseQuery.sql}) invoice_rows
       ORDER BY created_at DESC`,
    )
    .all(...baseQuery.params) as Array<
      Omit<
        FinanceInvoiceRow,
        "overdue" | "paid_amount" | "balance_due" | "payment_count" | "delivery_status"
      > & {
        overdue: number | boolean;
        paid_amount: number | string;
        payment_count: number | string;
        delivery_status: string | null;
      }
    >;

  return rows.map(hydrateInvoiceRow);
};

export const findInvoiceForAccount = (invoiceId: string, accountId: string) => {
  const row = db
    .prepare(
      `SELECT ${INVOICE_SELECT}
       FROM finance_invoices i
       LEFT JOIN finance_clients c
         ON c.id = i.client_id
        AND c.individual_account_id = i.individual_account_id
       WHERE i.id = ? AND i.individual_account_id = ?
       LIMIT 1`,
    )
    .get(invoiceId, accountId) as
    | (Omit<
        FinanceInvoiceRow,
        "overdue" | "paid_amount" | "balance_due" | "payment_count" | "delivery_status"
      > & {
        overdue: number | boolean;
        paid_amount: number | string;
        payment_count: number | string;
        delivery_status: string | null;
      })
    | undefined;

  return row ? hydrateInvoiceRow(row) : undefined;
};

export const findTemplateForAccount = (templateId: string, accountId: string) => {
  const row = db
    .prepare(
      `SELECT ${TEMPLATE_SELECT}
       FROM finance_templates
       WHERE id = ? AND individual_account_id = ?
       LIMIT 1`,
    )
    .get(templateId, accountId) as Omit<FinanceTemplateRow, "config"> | undefined;

  return row ? hydrateTemplateRow(row) : undefined;
};

export const recalculateInvoiceTotal = (invoiceId: string) => {
  const totalRow = db
    .prepare(
      `SELECT COALESCE(SUM(line_total), 0) as total
       FROM finance_invoice_line_items
       WHERE invoice_id = ?`,
    )
    .get(invoiceId) as FinanceTotalRow | undefined;

  const total = Number(totalRow?.total ?? 0);
  db.prepare(
    `UPDATE finance_invoices
     SET total_amount = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(total, invoiceId);

  return total;
};

export const fetchInvoicePayments = (invoiceId: string, accountId: string) => {
  const rows = db
    .prepare(
      `SELECT ${PAYMENT_SELECT}
       FROM finance_invoice_payments
       WHERE invoice_id = ? AND individual_account_id = ?
       ORDER BY datetime(payment_date) DESC, created_at DESC`,
    )
    .all(invoiceId, accountId) as Array<
      Omit<FinanceInvoicePaymentRow, "amount"> & { amount: number | string }
    >;

  return rows.map(hydratePaymentRow);
};

export const fetchInvoiceDeliveries = (invoiceId: string, accountId: string) =>
  db
    .prepare(
      `SELECT ${DELIVERY_SELECT}
       FROM finance_invoice_deliveries
       WHERE invoice_id = ? AND individual_account_id = ?
       ORDER BY datetime(COALESCE(sent_at, created_at)) DESC, created_at DESC`,
    )
    .all(invoiceId, accountId) as FinanceInvoiceDeliveryRow[];

export const fetchImportRunHistory = (accountId: string, limit = 12) => {
  const rows = db
    .prepare(
      `SELECT ${IMPORT_RUN_SELECT}
       FROM finance_client_import_runs
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(accountId, limit) as Array<
      Omit<
        FinanceImportRunRow,
        | "total_rows"
        | "imported_count"
        | "updated_count"
        | "skipped_count"
        | "invalid_count"
        | "error_count"
      > & {
        total_rows: number | string;
        imported_count: number | string;
        updated_count: number | string;
        skipped_count: number | string;
        invalid_count: number | string;
        error_count: number | string;
      }
    >;

  return rows.map((row) => ({
    ...row,
    total_rows: toNumber(row.total_rows),
    imported_count: toNumber(row.imported_count),
    updated_count: toNumber(row.updated_count),
    skipped_count: toNumber(row.skipped_count),
    invalid_count: toNumber(row.invalid_count),
    error_count: toNumber(row.error_count),
  }));
};

export const getInvoicePaymentNet = (invoiceId: string) => {
  const row = db
    .prepare(
      `SELECT
         COALESCE(
           SUM(CASE WHEN entry_type = 'payment' THEN amount ELSE -amount END),
           0
         ) as total
       FROM finance_invoice_payments
       WHERE invoice_id = ?`,
    )
    .get(invoiceId) as FinanceTotalRow | undefined;

  return Number(row?.total ?? 0);
};

const getInvoiceDeliveryCount = (invoiceId: string) => {
  const row = db
    .prepare(
      `SELECT COUNT(*) as count
       FROM finance_invoice_deliveries
       WHERE invoice_id = ?`,
    )
    .get(invoiceId) as FinanceCountRow | undefined;

  return Number(row?.count ?? 0);
};

export const syncInvoiceSettlementState = (invoiceId: string) => {
  const row = db
    .prepare(
      `SELECT status, total_amount
       FROM finance_invoices
       WHERE id = ?
       LIMIT 1`,
    )
    .get(invoiceId) as { status: string; total_amount: number | null } | undefined;

  if (!row) {
    return null;
  }

  if (row.status === "cancelled") {
    return "cancelled";
  }

  const totalAmount = Number(row.total_amount ?? 0);
  const paidAmount = getInvoicePaymentNet(invoiceId);
  let nextStatus = row.status;

  if (totalAmount > 0 && paidAmount >= totalAmount) {
    nextStatus = "paid";
  } else if (row.status === "paid") {
    nextStatus = getInvoiceDeliveryCount(invoiceId) > 0 ? "sent" : "draft";
  }

  db.prepare(
    `UPDATE finance_invoices
     SET status = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(nextStatus, invoiceId);

  return nextStatus;
};

export const fetchClientDetail = (accountId: string, clientId: string) => {
  const client = findClientForAccount(clientId, accountId);
  if (!client) {
    return null;
  }

  const recentInvoices = fetchInvoiceList(accountId, { client_id: clientId }).slice(0, 8);

  return {
    ...client,
    recent_invoices: recentInvoices,
  };
};

export const fetchInvoiceDetail = (accountId: string, invoiceId: string) => {
  const invoice = findInvoiceForAccount(invoiceId, accountId);
  if (!invoice) {
    return null;
  }

  const lineItems = db
    .prepare(
      `SELECT ${LINE_ITEM_SELECT}
       FROM finance_invoice_line_items
       WHERE invoice_id = ?
       ORDER BY created_at ASC`,
    )
    .all(invoiceId) as Array<
      Omit<FinanceLineItemRow, "quantity" | "unit_amount" | "tax_amount" | "line_total"> & {
        quantity: number | string;
        unit_amount: number | string;
        tax_amount: number | string;
        line_total: number | string;
      }
    >;

  const client = invoice.client_id
    ? findClientForAccount(invoice.client_id, accountId) ?? null
    : null;
  const metadata = parseInvoiceMetadata(invoice.metadata_json);
  const template =
    metadata.template_id && typeof metadata.template_id === "string"
      ? findTemplateForAccount(metadata.template_id, accountId) ?? null
      : null;

  return {
    ...invoice,
    line_items: lineItems.map(hydrateLineItemRow),
    client,
    template,
    payments: fetchInvoicePayments(invoiceId, accountId),
    deliveries: fetchInvoiceDeliveries(invoiceId, accountId),
  };
};

export const fetchLatestInvoiceForTemplatePreview = (accountId: string) => {
  const row = db
    .prepare(
      `SELECT id
       FROM finance_invoices
       WHERE individual_account_id = ?
         AND client_id IS NOT NULL
       ORDER BY datetime(updated_at) DESC, datetime(created_at) DESC
       LIMIT 1`,
    )
    .get(accountId) as { id: string } | undefined;

  return row ? fetchInvoiceDetail(accountId, row.id) : null;
};

const parseDelimitedLine = (line: string, delimiter: string) => {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values.map((value) => value.replace(/^"|"$/g, ""));
};

export const parseDelimitedText = (csv: string, delimiter: string) => {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new AppError("CSV contains no data.", 400);
  }

  const headers = parseDelimitedLine(lines[0], delimiter);
  if (headers.length === 0) {
    throw new AppError("CSV header row is missing.", 400);
  }

  const rows = lines.slice(1).map((line) => {
    const values = parseDelimitedLine(line, delimiter);
    const row: Record<string, string> = {};

    headers.forEach((header, index) => {
      row[header] = values[index] ?? "";
    });

    return row;
  });

  return { headers, rows };
};

const getRowValue = (row: Record<string, string>, aliases: string[]) => {
  for (const alias of aliases) {
    const matchedKey = Object.keys(row).find(
      (key) => key.trim().toLowerCase() === alias,
    );
    if (matchedKey) {
      return row[matchedKey];
    }
  }

  return "";
};

const normalizeImportRow = (row: Record<string, string>) => {
  const name = getRowValue(row, ["name", "client_name", "full_name"]).trim();
  const email =
    normalizeOptionalText(
      getRowValue(row, ["email", "billing_email", "client_email"]),
    ) ?? null;
  const phone =
    normalizeOptionalText(
      getRowValue(row, ["phone", "phone_number", "mobile"]),
    ) ?? null;
  const billingAddressJson = JSON.stringify({
    company:
      normalizeOptionalText(getRowValue(row, ["company", "organization"])) ?? null,
    address_line1:
      normalizeOptionalText(
        getRowValue(row, ["address", "address_line1", "street"]),
      ) ?? null,
    address_line2:
      normalizeOptionalText(getRowValue(row, ["address_line2"])) ?? null,
    city: normalizeOptionalText(getRowValue(row, ["city"])) ?? null,
    region:
      normalizeOptionalText(getRowValue(row, ["state", "province", "region"])) ??
      null,
    postal_code:
      normalizeOptionalText(getRowValue(row, ["zip", "postal_code"])) ?? null,
    country: normalizeOptionalText(getRowValue(row, ["country"])) ?? null,
  });

  return {
    name,
    email,
    phone,
    billing_address_json: billingAddressJson,
  };
};

export const findImportMatch = (accountId: string, email: string | null) => {
  if (!email) {
    return null;
  }

  return (
    db
      .prepare(
        `SELECT id
         FROM finance_clients
         WHERE individual_account_id = ? AND LOWER(email) = LOWER(?)
         LIMIT 1`,
      )
      .get(accountId, email) as { id: string } | undefined
  );
};

export const buildImportPreview = (
  accountId: string,
  payload: FinanceImportPayload,
): FinanceImportPreviewResult => {
  const delimiter = payload.delimiter || ",";
  const mode = payload.mode || "skip_existing";
  const { headers, rows } = parseDelimitedText(payload.csv, delimiter);

  const previewRows = rows.map((row, index) => {
    const normalized = normalizeImportRow(row);
    const errors: string[] = [];

    if (!normalized.name) {
      errors.push("Client name is required.");
    }

    const match = findImportMatch(accountId, normalized.email);
    let action: FinanceImportPreviewRow["action"] = "create";

    if (match) {
      action = mode === "upsert" ? "update" : "skip";
      if (mode === "skip_existing") {
        errors.push("Existing client with the same email will be skipped.");
      }
    }

    if (
      errors.some(
        (error) => error !== "Existing client with the same email will be skipped.",
      )
    ) {
      action = "skip";
    }

    return {
      index: index + 2,
      raw: row,
      name: normalized.name,
      email: normalized.email,
      phone: normalized.phone,
      billing_address_json: normalized.billing_address_json,
      errors,
      action,
    };
  });

  const summary = previewRows.reduce(
    (accumulator, row) => {
      accumulator.total_rows += 1;
      if (
        row.errors.some(
          (error) => error !== "Existing client with the same email will be skipped.",
        )
      ) {
        accumulator.invalid_rows += 1;
        accumulator.skip_rows += 1;
        return accumulator;
      }

      accumulator.valid_rows += 1;
      if (row.action === "create") accumulator.create_rows += 1;
      if (row.action === "update") accumulator.update_rows += 1;
      if (row.action === "skip") accumulator.skip_rows += 1;

      return accumulator;
    },
    {
      total_rows: 0,
      valid_rows: 0,
      invalid_rows: 0,
      create_rows: 0,
      update_rows: 0,
      skip_rows: 0,
    },
  );

  return {
    headers,
    rows: previewRows,
    summary,
  };
};

export const createImportRunRecord = (params: {
  accountId: string;
  sourceName?: string | null;
  delimiter: string;
  mode: "skip_existing" | "upsert";
  totalRows: number;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  invalidCount: number;
  errors: string[];
}) => {
  const id = crypto.randomUUID();
  const summaryJson = JSON.stringify({
    errors: params.errors,
    created_at: new Date().toISOString(),
  });

  db.prepare(
    `INSERT INTO finance_client_import_runs (
       id,
       individual_account_id,
       source_name,
       delimiter,
       mode,
       total_rows,
       imported_count,
       updated_count,
       skipped_count,
       invalid_count,
       error_count,
       summary_json,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
  ).run(
    id,
    params.accountId,
    normalizeOptionalText(params.sourceName),
    params.delimiter,
    params.mode,
    params.totalRows,
    params.importedCount,
    params.updatedCount,
    params.skippedCount,
    params.invalidCount,
    params.errors.length,
    summaryJson,
  );

  const [run] = fetchImportRunHistory(params.accountId, 1);
  return run;
};

export const fetchFinanceAccountProfile = (accountId: string) => {
  const row = db
    .prepare(
      `SELECT display_name, billing_email
       FROM individual_accounts
       WHERE id = ?
       LIMIT 1`,
    )
    .get(accountId) as FinanceAccountProfile | undefined;

  if (!row) {
    throw new AppError("Individual account not found.", 404);
  }

  return row;
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const stripHtml = (value: string) =>
  value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const formatInvoiceCurrency = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);

const formatInvoiceDate = (value: string | null) => {
  if (!value) {
    return "No due date set";
  }

  const date = new Date(value);
  return isNaN(date.getTime()) ? value : date.toLocaleDateString();
};

const renderMergeTemplate = (
  template: string,
  values: Record<string, string>,
  escapeValues = false,
) =>
  template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_match, token: string) => {
    const value = values[token] ?? "";
    return escapeValues ? escapeHtml(value) : value;
  });

const buildInvoiceTemplateReplacements = (params: {
  invoice: FinanceInvoiceRow | null;
  client: FinanceClientRow | null;
  accountProfile: FinanceAccountProfile;
}) => {
  const metadata = params.invoice
    ? parseInvoiceMetadata(params.invoice.metadata_json)
    : {};

  return {
    account_name: params.accountProfile.display_name,
    billing_email: params.accountProfile.billing_email,
    client_name: params.client?.name ?? "",
    client_email: params.client?.email ?? "",
    due_date: params.invoice ? formatInvoiceDate(params.invoice.due_date) : "",
    invoice_number: params.invoice?.invoice_number ?? "",
    note: typeof metadata.note === "string" ? metadata.note : "",
    total_amount: params.invoice
      ? formatInvoiceCurrency(
          Number(params.invoice.total_amount ?? 0),
          params.invoice.currency,
        )
      : "",
    balance_due: params.invoice
      ? formatInvoiceCurrency(
          Number(params.invoice.balance_due ?? 0),
          params.invoice.currency,
        )
      : "",
  } satisfies Record<string, string>;
};

const renderInvoiceTemplateContent = (params: {
  invoice: FinanceInvoiceRow | null;
  client: FinanceClientRow | null;
  template: FinanceTemplateRenderSource | null;
  accountProfile: FinanceAccountProfile;
}) => {
  const templateConfig = params.template?.config ?? DEFAULT_TEMPLATE_CONFIG;
  const replacements = buildInvoiceTemplateReplacements(params);
  const subjectTemplate =
    params.template?.subject?.trim() || DEFAULT_INVOICE_SUBJECT_TEMPLATE;
  const bodyTemplate =
    params.template?.body_html?.trim() || DEFAULT_INVOICE_BODY_TEMPLATE;

  const bodyLooksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(bodyTemplate);
  const safeBodyTemplate = bodyLooksLikeHtml
    ? bodyTemplate
    : escapeHtml(bodyTemplate).replace(/\r?\n/g, "<br />");

  let bodyHtml = renderMergeTemplate(safeBodyTemplate, replacements, true);

  if (templateConfig.payment_instructions) {
    bodyHtml += `<p>${escapeHtml(templateConfig.payment_instructions)}</p>`;
  }

  if (templateConfig.footer_note) {
    bodyHtml += `<p>${escapeHtml(templateConfig.footer_note)}</p>`;
  }

  return {
    recipient_email: params.client?.email ?? "",
    subject: renderMergeTemplate(subjectTemplate, replacements, false),
    body_html: bodyHtml,
    text: stripHtml(bodyHtml),
    template_id: params.template?.template_id ?? null,
  } satisfies RenderedInvoiceDelivery;
};

export const renderInvoiceDelivery = (params: {
  invoice: FinanceInvoiceRow;
  client: FinanceClientRow;
  template: FinanceTemplateRow | null;
  accountProfile: FinanceAccountProfile;
}) => {
  return renderInvoiceTemplateContent({
    invoice: params.invoice,
    client: params.client,
    template: params.template
      ? {
          template_id: params.template.id,
          subject: params.template.subject,
          body_html: params.template.body_html,
          config: params.template.config,
        }
      : null,
    accountProfile: params.accountProfile,
  });
};

export const renderInvoiceTemplatePreview = (params: {
  invoice: FinanceInvoiceRow | null;
  client: FinanceClientRow | null;
  template: FinanceTemplateRenderSource | null;
  accountProfile: FinanceAccountProfile;
  source: FinanceTemplatePreviewSource;
}) => {
  const rendered = renderInvoiceTemplateContent({
    invoice: params.invoice,
    client: params.client,
    template: params.template,
    accountProfile: params.accountProfile,
  });

  return {
    ...rendered,
    context: {
      source: params.source,
      account_name: params.accountProfile.display_name,
      billing_email: params.accountProfile.billing_email,
      invoice_id: params.invoice?.id ?? null,
      invoice_number: params.invoice?.invoice_number ?? null,
      client_id: params.client?.id ?? null,
      client_name: params.client?.name ?? null,
      recipient_email: params.client?.email ?? null,
    },
  } satisfies RenderedInvoiceTemplatePreview;
};

const monthKeyFromDate = (value: string) => {
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return value.slice(0, 7);
  }

  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
};

const createMonthRange = (startDate?: string, endDate?: string) => {
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      const months: string[] = [];
      const cursor = new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1),
      );
      const limit = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));

      while (cursor.getTime() <= limit.getTime()) {
        months.push(
          `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`,
        );
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      }

      return months;
    }
  }

  return Array.from({ length: 6 }, (_value, index) => {
    const date = new Date();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - (5 - index));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
};

const hasActiveReportFilter = (query: FinanceReportQuery) =>
  Boolean(
    query.start_date ||
      query.end_date ||
      query.client_id ||
      (query.status && query.status !== "all"),
  );

export const fetchFinanceReportData = (
  accountId: string,
  query: FinanceReportQuery = {},
): FinanceReportResult => {
  const invoices = fetchInvoiceList(accountId, {
    client_id: query.client_id,
    start_date: query.start_date,
    end_date: query.end_date,
    status: query.status,
    sortBy: "created_at",
    sortDir: "desc",
  });
  const totalClientCountRow = db
    .prepare(`SELECT COUNT(*) as count FROM finance_clients WHERE individual_account_id = ?`)
    .get(accountId) as FinanceCountRow | undefined;
  const templateCountRow = db
    .prepare(`SELECT COUNT(*) as count FROM finance_templates WHERE individual_account_id = ?`)
    .get(accountId) as FinanceCountRow | undefined;

  const filteredClientIds = new Set(
    invoices
      .map((invoice) => invoice.client_id)
      .filter((clientId): clientId is string => Boolean(clientId)),
  );
  const totalInvoiced = invoices.reduce(
    (sum, invoice) =>
      invoice.status === "cancelled"
        ? sum
        : sum + Number(invoice.total_amount ?? 0),
    0,
  );
  const totalCollected = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.paid_amount ?? 0),
    0,
  );
  const outstandingTotal = invoices.reduce(
    (sum, invoice) =>
      invoice.status === "cancelled" ? sum : sum + Number(invoice.balance_due ?? 0),
    0,
  );
  const overdueInvoices = invoices.filter((invoice) => invoice.overdue);
  const overdueTotal = overdueInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.balance_due ?? 0),
    0,
  );
  const nonCancelledInvoices = invoices.filter(
    (invoice) => invoice.status !== "cancelled",
  );

  const statusBreakdownBase = new Map<
    string,
    { count: number; total_amount: number }
  >();
  for (const invoice of invoices) {
    const existing = statusBreakdownBase.get(invoice.status) ?? {
      count: 0,
      total_amount: 0,
    };
    existing.count += 1;
    existing.total_amount += Number(invoice.total_amount ?? 0);
    statusBreakdownBase.set(invoice.status, existing);
  }

  const statusBreakdown: FinanceStatusRow[] = [
    "draft",
    "sent",
    "paid",
    "cancelled",
  ].map((status) => ({
    status,
    count: statusBreakdownBase.get(status)?.count ?? 0,
    total_amount: statusBreakdownBase.get(status)?.total_amount ?? 0,
  }));
  statusBreakdown.push({
    status: "overdue",
    count: overdueInvoices.length,
    total_amount: overdueTotal,
  });

  const monthRows = new Map<
    string,
    { invoice_count: number; invoiced_total: number; collected_total: number }
  >();
  for (const invoice of invoices) {
    const key = monthKeyFromDate(invoice.created_at);
    const entry = monthRows.get(key) ?? {
      invoice_count: 0,
      invoiced_total: 0,
      collected_total: 0,
    };
    entry.invoice_count += 1;
    entry.invoiced_total +=
      invoice.status === "cancelled" ? 0 : Number(invoice.total_amount ?? 0);
    entry.collected_total += Number(invoice.paid_amount ?? 0);
    monthRows.set(key, entry);
  }

  const monthlyTrend = createMonthRange(query.start_date, query.end_date).map(
    (month) => {
      const row = monthRows.get(month);
      return {
        month,
        month_label: formatMonthLabel(month),
        invoice_count: row?.invoice_count ?? 0,
        invoiced_total: row?.invoiced_total ?? 0,
        collected_total: row?.collected_total ?? 0,
      };
    },
  );

  const topClientsMap = new Map<
    string,
    {
      client_id: string;
      client_name: string;
      invoice_count: number;
      total_billed: number;
      outstanding_total: number;
      last_invoice_at: string | null;
    }
  >();
  for (const invoice of invoices) {
    if (!invoice.client_id || !invoice.client_name) {
      continue;
    }

    const current = topClientsMap.get(invoice.client_id) ?? {
      client_id: invoice.client_id,
      client_name: invoice.client_name,
      invoice_count: 0,
      total_billed: 0,
      outstanding_total: 0,
      last_invoice_at: null,
    };

    current.invoice_count += 1;
    current.total_billed +=
      invoice.status === "cancelled" ? 0 : Number(invoice.total_amount ?? 0);
    current.outstanding_total += Number(invoice.balance_due ?? 0);
    current.last_invoice_at =
      !current.last_invoice_at ||
      new Date(invoice.created_at).getTime() >
        new Date(current.last_invoice_at).getTime()
        ? invoice.created_at
        : current.last_invoice_at;
    topClientsMap.set(invoice.client_id, current);
  }

  const topClients = [...topClientsMap.values()]
    .sort(
      (left, right) =>
        right.total_billed - left.total_billed ||
        right.invoice_count - left.invoice_count,
    )
    .slice(0, 5);

  return {
    summary: {
      client_count: hasActiveReportFilter(query)
        ? filteredClientIds.size
        : Number(totalClientCountRow?.count ?? 0),
      invoice_count: invoices.length,
      template_count: Number(templateCountRow?.count ?? 0),
      total_invoiced: totalInvoiced,
      total_collected: totalCollected,
      outstanding_total: outstandingTotal,
      overdue_total: overdueTotal,
      average_invoice_value:
        nonCancelledInvoices.length > 0
          ? totalInvoiced / nonCancelledInvoices.length
          : 0,
      paid_invoice_count: invoices.filter((invoice) => invoice.status === "paid")
        .length,
      sent_invoice_count: invoices.filter((invoice) => invoice.status === "sent")
        .length,
      draft_invoice_count: invoices.filter((invoice) => invoice.status === "draft")
        .length,
    },
    status_breakdown: statusBreakdown,
    monthly_trend: monthlyTrend,
    top_clients: topClients,
    recent_invoices: invoices.slice(0, 8),
  };
};

const escapeCsvCell = (value: string | number | boolean | null | undefined) => {
  const stringValue = value == null ? "" : String(value);
  return stringValue.includes(",") ||
    stringValue.includes('"') ||
    stringValue.includes("\n")
    ? `"${stringValue.replace(/"/g, '""')}"`
    : stringValue;
};

export const buildFinanceReportCsv = (
  accountId: string,
  query: FinanceReportQuery = {},
) => {
  const invoices = fetchInvoiceList(accountId, {
    client_id: query.client_id,
    start_date: query.start_date,
    end_date: query.end_date,
    status: query.status,
    sortBy: "created_at",
    sortDir: "desc",
  });

  const headers = [
    "invoice_number",
    "client_name",
    "status",
    "delivery_status",
    "currency",
    "total_amount",
    "paid_amount",
    "balance_due",
    "due_date",
    "created_at",
    "last_sent_at",
  ];

  const rows = invoices.map((invoice) =>
    [
      invoice.invoice_number,
      invoice.client_name,
      invoice.status,
      invoice.delivery_status,
      invoice.currency,
      invoice.total_amount,
      invoice.paid_amount,
      invoice.balance_due,
      invoice.due_date,
      invoice.created_at,
      invoice.last_sent_at,
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [headers.join(","), ...rows].join("\n");
};
