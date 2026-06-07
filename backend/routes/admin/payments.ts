import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminPaymentFilters,
  AdminPaymentRecordPayload,
  AdminPaymentStatus,
  AdminPaymentSummary,
  AdminPaymentTransaction,
} from "../../../shared/admin-payments";
import { adminPaymentDefaultCurrency } from "../../../shared/admin-payments";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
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
  amount: number;
  status: InvoiceStatus;
  due_date: string | null;
}

interface PaymentTotalRow {
  paid_amount: number | null;
}

const PAYMENT_COLUMNS =
  "p.id, p.invoice_id, i.invoice_number, p.student_id, s.name AS student_name, p.amount, p.currency, p.method, p.status, p.gateway_ref, p.processed_at, p.is_autopay, p.school_id, p.created_at";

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

function calculateInvoiceStatus(
  invoice: InvoicePaymentStateRow,
  paidAmount: number,
): InvoiceStatus {
  if (invoice.status === "cancelled") {
    return "cancelled";
  }

  if (paidAmount >= invoice.amount) {
    return "paid";
  }

  if (invoice.due_date) {
    const dueDate = new Date(invoice.due_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!Number.isNaN(dueDate.getTime()) && dueDate < today) {
      return "overdue";
    }
  }

  return "pending";
}

function refreshInvoicePaymentStatus(
  invoiceId: string,
  schoolId: string,
): InvoiceStatus | null {
  const invoice = db
    .prepare(
      `SELECT id, invoice_number, student_id, amount, status, due_date
       FROM invoices
       WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
    )
    .get(invoiceId, schoolId) as InvoicePaymentStateRow | undefined;

  if (!invoice) {
    return null;
  }

  const total = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS paid_amount
       FROM payment_transactions
       WHERE invoice_id = ? AND school_id = ? AND status = 'completed'`,
    )
    .get(invoiceId, schoolId) as PaymentTotalRow | undefined;
  const paidAmount = Number(total?.paid_amount ?? 0);
  const nextStatus = calculateInvoiceStatus(invoice, paidAmount);

  if (nextStatus !== invoice.status) {
    db.prepare(
      "UPDATE invoices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(nextStatus, invoiceId, schoolId);
  }

  return nextStatus;
}

function getPaymentTransaction(
  id: string,
  schoolId: string,
): AdminPaymentTransaction | undefined {
  return db
    .prepare(
      `SELECT ${PAYMENT_COLUMNS}
       FROM payment_transactions p
       LEFT JOIN students s ON s.id = p.student_id AND s.school_id = p.school_id
       LEFT JOIN invoices i ON i.id = p.invoice_id AND i.school_id = p.school_id
       WHERE p.id = ? AND p.school_id = ?`,
    )
    .get(id, schoolId) as AdminPaymentTransaction | undefined;
}

function requirePaymentTransaction(
  id: string,
  schoolId: string,
): AdminPaymentTransaction {
  const transaction = getPaymentTransaction(id, schoolId);
  if (!transaction) {
    throw new AppError("Transaction not found", 404);
  }
  return transaction;
}

function requireStudent(studentId: string, schoolId: string): StudentIdentityRow {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as StudentIdentityRow | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

function getInvoiceForPayment(
  invoiceId: string,
  schoolId: string,
): InvoicePaymentStateRow | undefined {
  return db
    .prepare(
      `SELECT id, invoice_number, student_id, amount, status, due_date
       FROM invoices
       WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
    )
    .get(invoiceId, schoolId) as InvoicePaymentStateRow | undefined;
}

router.get(
  "/",
  validate(paymentListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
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
    const data = db.prepare(sql).all(...params) as AdminPaymentTransaction[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/summary",
  validate(paymentSummarySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) AS total_collected,
           COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS total_pending,
           COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed_count,
           COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed_count,
           COUNT(*) AS total_transactions
         FROM payment_transactions
         WHERE school_id = ?`,
      )
      .get(schoolId) as AdminPaymentSummary;
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(paymentRecordSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminPaymentRecordPayload;

    requireStudent(payload.student_id, schoolId);

    let linkedInvoice: InvoicePaymentStateRow | undefined;
    if (payload.invoice_id) {
      linkedInvoice = getInvoiceForPayment(payload.invoice_id, schoolId);
      if (!linkedInvoice) {
        throw new AppError("Invoice not found", 404);
      }
      if (linkedInvoice.student_id !== payload.student_id) {
        throw new AppError("Invoice does not belong to the selected student", 400);
      }
      if (linkedInvoice.status === "cancelled") {
        throw new AppError("Cancelled invoices cannot accept payments", 400);
      }
    }

    const id = uuidv4();
    const invoiceStatus = db.transaction(() => {
      db.prepare(
        `INSERT INTO payment_transactions (
           id, invoice_id, student_id, amount, currency, method, status,
           gateway_ref, processed_at, is_autopay, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP, ?, ?)`,
      ).run(
        id,
        payload.invoice_id ?? null,
        payload.student_id,
        payload.amount,
        normalizeCurrency(payload.currency),
        payload.method,
        normalizeOptionalText(payload.gateway_ref),
        payload.is_autopay ? 1 : 0,
        schoolId,
      );

      return payload.invoice_id
        ? refreshInvoicePaymentStatus(payload.invoice_id, schoolId)
        : null;
    })();

    const data = requirePaymentTransaction(id, schoolId);
    emitToSchool(schoolId, "payment:created", {
      id: data.id,
      invoice_id: data.invoice_id,
      student_id: data.student_id,
      amount: data.amount,
      currency: data.currency,
      method: data.method,
      status: data.status,
      action: "created",
    });
    if (data.invoice_id) {
      emitToSchool(schoolId, "invoice:updated", {
        id: data.invoice_id,
        student_id: data.student_id,
        amount: linkedInvoice?.amount ?? data.amount,
        status: invoiceStatus ?? linkedInvoice?.status ?? "pending",
        action: "payment_applied",
      });
    }
    res.status(201).json({ status: "success", data });
  }),
);

router.patch(
  "/:id/refund",
  validate(paymentRefundSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const tx = requirePaymentTransaction(req.params.id, schoolId);
    if (tx.status !== "completed") {
      throw new AppError("Only completed transactions can be refunded", 400);
    }

    const invoiceStatus = db.transaction(() => {
      db.prepare(
        `UPDATE payment_transactions
         SET status = 'refunded'
         WHERE id = ? AND school_id = ?`,
      ).run(req.params.id, schoolId);
      return tx.invoice_id
        ? refreshInvoicePaymentStatus(tx.invoice_id, schoolId)
        : null;
    })();

    const data = requirePaymentTransaction(req.params.id, schoolId);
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
        status: invoiceStatus ?? "pending",
        action: "payment_refunded",
      });
    }
    res.json({ status: "success", data });
  }),
);

export default router;
