import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { paymentRecordSchema } from "../../validations";

type PaymentMethod = "card" | "ach" | "cash" | "check" | "other";
type PaymentStatus = "pending" | "completed" | "failed" | "refunded";
type InvoiceStatus = "paid" | "pending" | "overdue" | "cancelled";

interface PaymentRow {
  id: string;
  invoice_id: string | null;
  student_id: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  school_id: string;
  created_at: string;
}

interface RecordPaymentBody {
  student_id: string;
  invoice_id?: string;
  amount: number;
  currency?: string;
  method: PaymentMethod;
  gateway_ref?: string;
  is_autopay?: boolean;
}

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

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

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

// GET /api/admin/payments — all transactions
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, method, student_id } = req.query as {
      status?: string;
      method?: string;
      student_id?: string;
    };
    let sql = `SELECT p.*, s.name AS student_name FROM payment_transactions p
               JOIN students s ON s.id = p.student_id
               WHERE p.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (status) {
      sql += ` AND p.status = ?`;
      params.push(status);
    }
    if (method) {
      sql += ` AND p.method = ?`;
      params.push(method);
    }
    if (student_id) {
      sql += ` AND p.student_id = ?`;
      params.push(student_id);
    }
    sql += ` ORDER BY p.created_at DESC`;
    const transactions = db.prepare(sql).all(...params);
    res.json({ status: "success", data: transactions });
  }),
);

// GET /api/admin/payments/summary — revenue stats
router.get(
  "/summary",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const summary = db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) AS total_collected,
           SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS total_pending,
           COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed_count,
           COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed_count,
           COUNT(*) AS total_transactions
         FROM payment_transactions WHERE school_id = ?`,
      )
      .get(req.user.school_id);
    res.json({ status: "success", data: summary });
  }),
);

// POST /api/admin/payments — record a manual payment
router.post(
  "/",
  restrictTo("admin", "staff"),
  validate(paymentRecordSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      invoice_id,
      amount,
      currency,
      method,
      gateway_ref,
      is_autopay,
    } = req.body as RecordPaymentBody;

    const student = db
      .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
      .get(student_id, req.user.school_id) as StudentIdentityRow | undefined;
    if (!student) {
      throw new AppError("Student not found", 404);
    }

    let linkedInvoice: InvoicePaymentStateRow | undefined;
    if (invoice_id) {
      linkedInvoice = db
        .prepare(
          `SELECT id, invoice_number, student_id, amount, status, due_date
           FROM invoices
           WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
        )
        .get(invoice_id, req.user.school_id) as
        | InvoicePaymentStateRow
        | undefined;
      if (!linkedInvoice) {
        throw new AppError("Invoice not found", 404);
      }
      if (linkedInvoice.student_id !== student_id) {
        throw new AppError("Invoice does not belong to the selected student", 400);
      }
      if (linkedInvoice.status === "cancelled") {
        throw new AppError("Cancelled invoices cannot accept payments", 400);
      }
    }

    const id = uuidv4();
    const normalizedCurrency = currency?.toUpperCase() ?? "USD";
    const updateStatus = db.transaction(() => {
      db.prepare(
        `INSERT INTO payment_transactions (
           id, invoice_id, student_id, amount, currency, method, status,
           gateway_ref, processed_at, is_autopay, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP, ?, ?)`,
      ).run(
        id,
        invoice_id ?? null,
        student_id,
        amount,
        normalizedCurrency,
        method,
        gateway_ref ?? null,
        is_autopay ? 1 : 0,
        req.user.school_id,
      );

      return invoice_id
        ? refreshInvoicePaymentStatus(invoice_id, req.user.school_id)
        : null;
    });
    const invoiceStatus = updateStatus();

    const tx = db
      .prepare(
        `SELECT id, invoice_id, student_id, amount, currency, method, status, gateway_ref, processed_at, is_autopay, school_id, created_at FROM payment_transactions WHERE id = ?`,
      )
      .get(id) as PaymentRow;
    emitToSchool(req.user.school_id, "payment:created", {
      id: tx.id,
      invoice_id: tx.invoice_id,
      student_id: tx.student_id,
      amount: tx.amount,
      currency: tx.currency,
      method: tx.method,
      status: tx.status,
      action: "created",
    });
    if (tx.invoice_id) {
      emitToSchool(req.user.school_id, "invoice:updated", {
        id: tx.invoice_id,
        student_id: tx.student_id,
        amount: linkedInvoice?.amount ?? amount,
        status: invoiceStatus ?? linkedInvoice?.status ?? "pending",
        action: "payment_applied",
      });
    }
    res.status(201).json({ status: "success", data: tx });
  }),
);

// PATCH /api/admin/payments/:id/refund
router.patch(
  "/:id/refund",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const tx = db
      .prepare(
        `SELECT id, invoice_id, student_id, amount, currency, method, status, gateway_ref, processed_at, is_autopay, school_id, created_at FROM payment_transactions WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as PaymentRow | undefined;
    if (!tx) throw new AppError("Transaction not found", 404);
    if (tx.status !== "completed")
      throw new AppError("Only completed transactions can be refunded", 400);
    const refundPayment = db.transaction(() => {
      db.prepare("UPDATE payment_transactions SET status = 'refunded' WHERE id = ?").run(
        req.params.id,
      );
      return tx.invoice_id
        ? refreshInvoicePaymentStatus(tx.invoice_id, req.user.school_id)
        : null;
    });
    const invoiceStatus = refundPayment();
    emitToSchool(req.user.school_id, "payment:refunded", {
      id: tx.id,
      invoice_id: tx.invoice_id,
      student_id: tx.student_id,
      amount: tx.amount,
      currency: tx.currency,
      method: tx.method,
      status: "refunded",
      action: "refunded",
    });
    if (tx.invoice_id) {
      emitToSchool(req.user.school_id, "invoice:updated", {
        id: tx.invoice_id,
        student_id: tx.student_id,
        amount: tx.amount,
        status: invoiceStatus ?? "pending",
        action: "payment_refunded",
      });
    }
    res.json({ status: "success", data: null });
  }),
);

export default router;
