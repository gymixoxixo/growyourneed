import { v4 as uuidv4 } from "uuid";
import type {
  PaymentProviderId,
  PaymentReconciliationRow,
  PaymentStatusSnapshot,
} from "../../../shared/payments";
import { knex, qAll, qGet, qRun } from "../../db-query";

type PaymentMethod = PaymentStatusSnapshot["method"];
type PaymentStatus = PaymentStatusSnapshot["status"];
type PaymentLedgerStatusRow = PaymentStatusSnapshot & { school_id: string };

interface InvoicePaymentStateRow {
  id: string;
  invoice_number: string;
  student_id: string | null;
  amount: number | string;
  status: "paid" | "pending" | "overdue" | "cancelled";
  due_date: string | null;
}

interface PaymentTotalRow {
  paid_amount: number | string | null;
}

interface DbPaymentStatusRow extends Omit<PaymentLedgerStatusRow, "amount" | "refund_amount"> {
  amount: number | string;
  refund_amount: number | string | null;
}

interface ProviderPaymentUpdateRow {
  id: string;
  invoice_id: string | null;
  school_id: string;
  amount: number | string;
  refund_provider_id: string | null;
}

type DbPaymentReconciliationRow = Omit<PaymentReconciliationRow, "amount" | "refund_amount"> & {
  amount: number | string;
  refund_amount: number | string | null;
};

type PaymentStatusRow = PaymentLedgerStatusRow;

const PAYMENT_STATUS_COLUMNS = `
  id,
  invoice_id,
  student_id,
  amount,
  currency,
  method,
  status,
  gateway_ref,
  provider,
  provider_payment_id,
  refund_amount,
  refund_reason,
  refund_provider_id,
  checkout_url,
  refunded_at,
  processed_at,
  school_id,
  created_at,
  updated_at
`;

const toNumber = (value: number | string | null | undefined): number => {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? numericValue : 0;
};

const normalizePaymentStatusRow = (
  row: DbPaymentStatusRow | undefined,
): PaymentStatusRow | undefined =>
  row
    ? {
        ...row,
        amount: toNumber(row.amount),
        refund_amount: toNumber(row.refund_amount),
      }
    : undefined;

const normalizeReconciliationRow = (row: DbPaymentReconciliationRow): PaymentReconciliationRow => ({
  ...row,
  amount: toNumber(row.amount),
  refund_amount: toNumber(row.refund_amount),
});

function calculateInvoiceStatus(invoice: InvoicePaymentStateRow, paidAmount: number) {
  if (invoice.status === "cancelled") {
    return "cancelled" as const;
  }

  if (paidAmount >= toNumber(invoice.amount)) {
    return "paid" as const;
  }

  if (invoice.due_date) {
    const dueDate = new Date(invoice.due_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!Number.isNaN(dueDate.getTime()) && dueDate < today) {
      return "overdue" as const;
    }
  }

  return "pending" as const;
}

export async function refreshInvoicePaymentStatus(invoiceId: string, schoolId: string) {
  const invoice = await qGet<InvoicePaymentStateRow>(
    `SELECT id, invoice_number, student_id, amount, status, due_date
     FROM invoices
     WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
    [invoiceId, schoolId],
  );

  if (!invoice) {
    return null;
  }

  const total = await qGet<PaymentTotalRow>(
    `SELECT COALESCE(SUM(amount), 0) AS paid_amount
     FROM payment_transactions
     WHERE invoice_id = ? AND school_id = ? AND status = 'completed'`,
    [invoiceId, schoolId],
  );
  const nextStatus = calculateInvoiceStatus(invoice, toNumber(total?.paid_amount));

  if (nextStatus !== invoice.status) {
    await qRun(
      "UPDATE invoices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [nextStatus, invoiceId, schoolId],
    );
  }

  return nextStatus;
}

export async function getPaymentStatusSnapshot(paymentId: string, schoolId: string) {
  return normalizePaymentStatusRow(
    await qGet<DbPaymentStatusRow>(
      `SELECT ${PAYMENT_STATUS_COLUMNS}
       FROM payment_transactions
       WHERE id = ? AND school_id = ?`,
      [paymentId, schoolId],
    ),
  );
}

export async function getPaymentStatusSnapshotById(paymentId: string) {
  return normalizePaymentStatusRow(
    await qGet<DbPaymentStatusRow>(
      `SELECT ${PAYMENT_STATUS_COLUMNS}
       FROM payment_transactions
       WHERE id = ?`,
      [paymentId],
    ),
  );
}

export async function findReusablePendingCheckout(input: {
  invoiceId: string;
  schoolId: string;
  provider: PaymentProviderId;
}) {
  return normalizePaymentStatusRow(
    await qGet<DbPaymentStatusRow>(
      `SELECT ${PAYMENT_STATUS_COLUMNS}
       FROM payment_transactions
       WHERE invoice_id = ?
         AND school_id = ?
         AND provider = ?
         AND status = 'pending'
         AND checkout_url IS NOT NULL
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [input.invoiceId, input.schoolId, input.provider],
    ),
  );
}

export async function createPendingPaymentIntent(input: {
  invoiceId: string;
  studentId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  provider: PaymentProviderId;
  schoolId: string;
}) {
  const id = uuidv4();
  await qRun(
    `INSERT INTO payment_transactions (
       id,
       invoice_id,
       student_id,
       amount,
       currency,
       method,
       status,
       provider,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [
      id,
      input.invoiceId,
      input.studentId,
      input.amount,
      input.currency,
      input.method,
      input.provider,
      input.schoolId,
    ],
  );

  return id;
}

export async function attachCheckoutSession(input: {
  paymentId: string;
  schoolId: string;
  providerPaymentId: string;
  checkoutUrl: string;
  providerPayload: string;
}) {
  await qRun(
    `UPDATE payment_transactions
     SET provider_payment_id = ?,
         gateway_ref = ?,
         checkout_url = ?,
         provider_payload = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND school_id = ?`,
    [
      input.providerPaymentId,
      input.providerPaymentId,
      input.checkoutUrl,
      input.providerPayload,
      input.paymentId,
      input.schoolId,
    ],
  );

  return getPaymentStatusSnapshot(input.paymentId, input.schoolId);
}

export async function markPaymentIntentFailed(input: {
  paymentId: string;
  schoolId: string;
  providerPayload: string;
}) {
  await qRun(
    `UPDATE payment_transactions
     SET status = 'failed',
         provider_payload = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND school_id = ? AND status = 'pending'`,
    [input.providerPayload, input.paymentId, input.schoolId],
  );
}

export async function markPaymentRefunded(input: {
  paymentId: string;
  schoolId?: string;
  refundAmount: number;
  refundReason: string | null;
  refundProviderId: string | null;
  refundPayload: string | null;
}) {
  const row = input.schoolId
    ? await getPaymentStatusSnapshot(input.paymentId, input.schoolId)
    : await getPaymentStatusSnapshotById(input.paymentId);

  if (!row) {
    return null;
  }

  await qRun(
    `UPDATE payment_transactions
     SET status = 'refunded',
         refund_amount = ?,
         refund_reason = ?,
         refund_provider_id = ?,
         refund_payload = ?,
         refunded_at = CURRENT_TIMESTAMP,
         processed_at = COALESCE(processed_at, CURRENT_TIMESTAMP),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?
       AND school_id = ?
       AND status = 'completed'`,
    [
      input.refundAmount,
      input.refundReason,
      input.refundProviderId,
      input.refundPayload,
      row.id,
      row.school_id,
    ],
  );

  if (row.invoice_id) {
    await refreshInvoicePaymentStatus(row.invoice_id, row.school_id);
  }

  return getPaymentStatusSnapshot(row.id, row.school_id);
}

export async function applyProviderPaymentStatus(input: {
  paymentId: string;
  provider: PaymentProviderId;
  status: PaymentStatus;
  providerPaymentId?: string | null;
  providerRefundId?: string | null;
  refundAmount?: number | null;
  providerPayload?: string | null;
  expectedSchoolId?: string | null;
  expectedStudentId?: string | null;
}) {
  const lookupFilters = ["id = ?", "provider = ?"];
  const lookupParams: unknown[] = [input.paymentId, input.provider];
  if (input.expectedSchoolId) {
    lookupFilters.push("school_id = ?");
    lookupParams.push(input.expectedSchoolId);
  }
  if (input.expectedStudentId) {
    lookupFilters.push("student_id = ?");
    lookupParams.push(input.expectedStudentId);
  }

  const row = await qGet<ProviderPaymentUpdateRow>(
    `SELECT id, invoice_id, school_id, amount, refund_provider_id
     FROM payment_transactions
     WHERE ${lookupFilters.join(" AND ")}`,
    lookupParams,
  );

  if (!row) {
    return null;
  }

  const updates: Record<string, unknown> = {
    status: input.status,
    updated_at: knex.fn.now(),
  };
  if (input.providerPaymentId) {
    updates.gateway_ref = input.providerPaymentId;
    if (input.status !== "refunded") {
      updates.provider_payment_id = input.providerPaymentId;
    }
  }
  if (input.providerPayload) {
    updates.provider_payload = input.providerPayload;
  }
  if (["completed", "failed", "refunded"].includes(input.status)) {
    updates.processed_at = knex.fn.now();
  }
  if (input.status === "refunded") {
    updates.refund_provider_id =
      input.providerRefundId ?? row.refund_provider_id ?? input.providerPaymentId ?? null;
    updates.refund_amount = input.refundAmount ?? toNumber(row.amount);
    if (input.providerPayload) {
      updates.refund_payload = input.providerPayload;
    }
    updates.refunded_at = knex.fn.now();
  }

  await knex("payment_transactions")
    .where({ id: input.paymentId, provider: input.provider })
    .update(updates);

  if (row.invoice_id) {
    await refreshInvoicePaymentStatus(row.invoice_id, row.school_id);
  }

  return getPaymentStatusSnapshot(row.id, row.school_id);
}

export async function listPaymentReconciliationRows(input: { schoolId?: string; limit: number }) {
  const baseSql = `SELECT
      p.id,
      p.provider,
      p.invoice_id,
      i.invoice_number,
      p.student_id,
      s.name AS student_name,
      p.school_id,
      p.amount,
      p.currency,
      p.method,
      p.status,
      p.gateway_ref,
      p.refund_amount,
      p.refund_reason,
      p.refund_provider_id,
      p.processed_at,
      p.refunded_at,
      p.created_at,
      p.updated_at
    FROM payment_transactions p
    LEFT JOIN students s ON s.id = p.student_id AND s.school_id = p.school_id
    LEFT JOIN invoices i ON i.id = p.invoice_id AND i.school_id = p.school_id`;

  if (input.schoolId) {
    const rows = await qAll<DbPaymentReconciliationRow>(
      `${baseSql}
         WHERE p.school_id = ?
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT ?`,
      [input.schoolId, input.limit],
    );
    return rows.map(normalizeReconciliationRow);
  }

  const rows = await qAll<DbPaymentReconciliationRow>(
    `${baseSql}
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT ?`,
    [input.limit],
  );
  return rows.map(normalizeReconciliationRow);
}
