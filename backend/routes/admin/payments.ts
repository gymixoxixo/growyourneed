import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminPaymentFilters,
  AdminPaymentListResponse,
  AdminPaymentRecordPayload,
  AdminPaymentSummary,
  AdminPaymentSummaryResponse,
  AdminPaymentTransaction,
  AdminPaymentTransactionResponse,
} from "../../../shared/admin-payments";
import { adminPaymentDefaultCurrency } from "../../../shared/admin-payments";
import {
  isPaymentProviderId,
  type PaymentReconciliationResponse,
  type PaymentRefundRequest,
} from "../../../shared/payments";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  listPaymentReconciliationRows,
  markPaymentRefunded,
  refreshInvoicePaymentStatus,
} from "../../services/payments/ledger";
import { refundProviderPayment } from "../../services/payments/providers";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  paymentListSchema,
  paymentRecordSchema,
  paymentRefundSchema,
  paymentSummarySchema,
} from "../../validations";

type InvoiceStatus = "paid" | "pending" | "overdue" | "cancelled";

interface StudentIdentityRow {
  id: string;
}

interface InvoicePaymentStateRow {
  id: string;
  invoice_number: string;
  student_id: string | null;
  amount: number | string;
  status: InvoiceStatus;
  due_date: string | null;
}

type DbAdminPaymentTransaction = Omit<
  AdminPaymentTransaction,
  "amount" | "refund_amount" | "is_autopay"
> & {
  amount: number | string;
  refund_amount: number | string | null;
  is_autopay: number | string | boolean | null;
};

type DbAdminPaymentSummary = {
  [K in keyof AdminPaymentSummary]: number | string | null;
};

const PAYMENT_COLUMNS =
  "p.id, p.invoice_id, i.invoice_number, p.student_id, s.name AS student_name, p.amount, p.currency, p.method, p.status, p.gateway_ref, p.provider, p.provider_payment_id, p.refund_amount, p.refund_reason, p.refund_provider_id, p.checkout_url, p.processed_at, p.refunded_at, p.is_autopay, p.school_id, p.created_at, p.updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeCurrency(value: string | undefined): string {
  return (value ?? adminPaymentDefaultCurrency).trim().toUpperCase();
}

function toNumber(value: number | string | null | undefined): number {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function normalizeAutopay(value: number | string | boolean | null | undefined): number {
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }

  return toNumber(value) > 0 ? 1 : 0;
}

function normalizePaymentTransaction(row: DbAdminPaymentTransaction): AdminPaymentTransaction {
  return {
    ...row,
    amount: toNumber(row.amount),
    refund_amount: toNumber(row.refund_amount),
    is_autopay: normalizeAutopay(row.is_autopay),
  };
}

function normalizeOptionalPaymentTransaction(
  row: DbAdminPaymentTransaction | undefined,
): AdminPaymentTransaction | undefined {
  return row ? normalizePaymentTransaction(row) : undefined;
}

function normalizePaymentSummary(row: DbAdminPaymentSummary | undefined): AdminPaymentSummary {
  return {
    total_collected: toNumber(row?.total_collected),
    total_pending: toNumber(row?.total_pending),
    completed_count: toNumber(row?.completed_count),
    failed_count: toNumber(row?.failed_count),
    total_transactions: toNumber(row?.total_transactions),
  };
}

async function getPaymentTransaction(id: string, schoolId: string) {
  return normalizeOptionalPaymentTransaction(
    await qGet<DbAdminPaymentTransaction>(
      `SELECT ${PAYMENT_COLUMNS}
       FROM payment_transactions p
       LEFT JOIN students s ON s.id = p.student_id AND s.school_id = p.school_id
       LEFT JOIN invoices i ON i.id = p.invoice_id AND i.school_id = p.school_id
       WHERE p.id = ? AND p.school_id = ?`,
      [id, schoolId],
    ),
  );
}

async function requirePaymentTransaction(
  id: string,
  schoolId: string,
): Promise<AdminPaymentTransaction> {
  const transaction = await getPaymentTransaction(id, schoolId);
  if (!transaction) {
    throw new AppError("Transaction not found", 404);
  }
  return transaction;
}

async function requireStudent(studentId: string, schoolId: string): Promise<StudentIdentityRow> {
  const student = await qGet<StudentIdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

async function getInvoiceForPayment(invoiceId: string, schoolId: string) {
  return qGet<InvoicePaymentStateRow>(
    `SELECT id, invoice_number, student_id, amount, status, due_date
     FROM invoices
     WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
    [invoiceId, schoolId],
  );
}

function normalizeRefundReason(reason: string | undefined) {
  const trimmed = reason?.trim();
  return trimmed ? trimmed : null;
}

function getRefundAmount(tx: AdminPaymentTransaction, requestedAmount: number | undefined) {
  const amount = Number(requestedAmount ?? tx.amount);
  if (!(Number.isFinite(amount) && amount > 0)) {
    throw new AppError("Refund amount must be positive", 400);
  }

  if (amount !== Number(tx.amount)) {
    throw new AppError("Partial refunds are not supported by this payment ledger yet", 400);
  }

  return amount;
}

async function issueProviderRefundIfNeeded(input: {
  tx: AdminPaymentTransaction;
  amount: number;
  reason: string | null;
}) {
  if (!input.tx.provider) {
    return null;
  }

  if (!isPaymentProviderId(input.tx.provider)) {
    throw new AppError("Payment provider is not supported for refunds", 400);
  }

  if (!input.tx.provider_payment_id) {
    throw new AppError("Payment provider reference is missing for this transaction", 409);
  }

  return refundProviderPayment({
    provider: input.tx.provider,
    paymentId: input.tx.id,
    providerPaymentId: input.tx.provider_payment_id,
    amount: input.amount,
    currency: input.tx.currency,
    reason: input.reason,
  });
}

async function loadLinkedInvoiceForRecord(payload: AdminPaymentRecordPayload, schoolId: string) {
  if (!payload.invoice_id) {
    return;
  }

  const linkedInvoice = await getInvoiceForPayment(payload.invoice_id, schoolId);
  if (!linkedInvoice) {
    throw new AppError("Invoice not found", 404);
  }
  if (linkedInvoice.student_id !== payload.student_id) {
    throw new AppError("Invoice does not belong to the selected student", 400);
  }
  if (linkedInvoice.status === "cancelled") {
    throw new AppError("Cancelled invoices cannot accept payments", 400);
  }

  return linkedInvoice;
}

async function insertCompletedPaymentRecord(input: {
  id: string;
  payload: AdminPaymentRecordPayload;
  schoolId: string;
}) {
  await qRun(
    `INSERT INTO payment_transactions (
       id, invoice_id, student_id, amount, currency, method, status,
       gateway_ref, processed_at, is_autopay, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP, ?, ?)`,
    [
      input.id,
      input.payload.invoice_id ?? null,
      input.payload.student_id,
      input.payload.amount,
      normalizeCurrency(input.payload.currency),
      input.payload.method,
      normalizeOptionalText(input.payload.gateway_ref),
      input.payload.is_autopay ? 1 : 0,
      input.schoolId,
    ],
  );
}

function emitPaymentCreated(input: {
  schoolId: string;
  data: AdminPaymentTransaction;
  linkedInvoice: InvoicePaymentStateRow | undefined;
  invoiceStatus: InvoiceStatus | null;
}) {
  emitToSchool(input.schoolId, "payment:created", {
    id: input.data.id,
    invoice_id: input.data.invoice_id,
    student_id: input.data.student_id,
    amount: input.data.amount,
    currency: input.data.currency,
    method: input.data.method,
    status: input.data.status,
    action: "created",
  });

  if (!input.data.invoice_id) {
    return;
  }

  emitToSchool(input.schoolId, "invoice:updated", {
    id: input.data.invoice_id,
    student_id: input.data.student_id,
    amount: toNumber(input.linkedInvoice?.amount ?? input.data.amount),
    status: input.invoiceStatus ?? input.linkedInvoice?.status ?? "pending",
    action: "payment_applied",
  });
}

router.get(
  "/",
  validate(paymentListSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminPaymentListResponse>) => {
    const schoolId = requireSchoolId(req);
    const filters = req.query as AdminPaymentFilters;
    let sql = `SELECT ${PAYMENT_COLUMNS}
               FROM payment_transactions p
               LEFT JOIN students s ON s.id = p.student_id AND s.school_id = p.school_id
               LEFT JOIN invoices i ON i.id = p.invoice_id AND i.school_id = p.school_id
               WHERE p.school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      sql += " AND p.status = ?";
      params.push(filters.status);
    }
    if (filters.method) {
      sql += " AND p.method = ?";
      params.push(filters.method);
    }
    if (filters.student_id) {
      sql += " AND p.student_id = ?";
      params.push(filters.student_id);
    }

    sql += " ORDER BY p.created_at DESC";
    const rows = await qAll<DbAdminPaymentTransaction>(sql, params);
    const data = rows.map(normalizePaymentTransaction);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/summary",
  validate(paymentSummarySchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminPaymentSummaryResponse>) => {
    const schoolId = requireSchoolId(req);
    const data = normalizePaymentSummary(
      await qGet<DbAdminPaymentSummary>(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) AS total_collected,
           COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS total_pending,
           COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed_count,
           COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed_count,
           COUNT(*) AS total_transactions
         FROM payment_transactions
         WHERE school_id = ?`,
        [schoolId],
      ),
    );
    res.json({ status: "success", data });
  }),
);

router.get(
  "/reconciliation",
  validate(paymentSummarySchema),
  catchAsync(async (req: AuthRequest, res: Response<PaymentReconciliationResponse>) => {
    const schoolId = requireSchoolId(req);

    res.json({
      status: "success",
      data: await listPaymentReconciliationRows({ schoolId, limit: 250 }),
    });
  }),
);

router.post(
  "/",
  validate(paymentRecordSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminPaymentTransactionResponse>) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminPaymentRecordPayload;

    await requireStudent(payload.student_id, schoolId);
    const linkedInvoice = await loadLinkedInvoiceForRecord(payload, schoolId);

    const id = uuidv4();
    await insertCompletedPaymentRecord({ id, payload, schoolId });
    const invoiceStatus = payload.invoice_id
      ? await refreshInvoicePaymentStatus(payload.invoice_id, schoolId)
      : null;

    const data = await requirePaymentTransaction(id, schoolId);
    emitPaymentCreated({ schoolId, data, linkedInvoice, invoiceStatus });
    res.status(201).json({ status: "success", data });
  }),
);

router.patch(
  "/:id/refund",
  validate(paymentRefundSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminPaymentTransactionResponse>) => {
    const schoolId = requireSchoolId(req);
    const tx = await requirePaymentTransaction(req.params.id, schoolId);
    if (tx.status !== "completed") {
      throw new AppError("Only completed transactions can be refunded", 400);
    }
    const body = (req.body ?? {}) as Omit<PaymentRefundRequest, "payment_id">;
    const amount = getRefundAmount(tx, body.amount);
    const reason = normalizeRefundReason(body.reason);
    const providerRefund = await issueProviderRefundIfNeeded({ tx, amount, reason });

    await markPaymentRefunded({
      paymentId: tx.id,
      schoolId,
      refundAmount: amount,
      refundReason: reason,
      refundProviderId: providerRefund?.provider_refund_id ?? null,
      refundPayload: providerRefund?.rawPayload ?? null,
    });
    const refundedPayment = await getPaymentTransaction(req.params.id, schoolId);
    if (!refundedPayment) {
      throw new AppError("Transaction not found", 404);
    }
    const updatedInvoice = refundedPayment.invoice_id
      ? await getInvoiceForPayment(refundedPayment.invoice_id, schoolId)
      : undefined;

    const data = refundedPayment;
    emitToSchool(schoolId, "payment:refunded", {
      id: data.id,
      invoice_id: data.invoice_id,
      student_id: data.student_id,
      amount: data.amount,
      currency: data.currency,
      method: data.method,
      status: data.status,
      action: "refunded",
    });
    if (data.invoice_id) {
      emitToSchool(schoolId, "invoice:updated", {
        id: data.invoice_id,
        student_id: data.student_id,
        amount: data.amount,
        status: updatedInvoice?.status ?? "pending",
        action: "payment_refunded",
      });
    }
    res.json({ status: "success", data });
  }),
);

export default router;
