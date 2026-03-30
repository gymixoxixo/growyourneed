import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { paymentRecordSchema } from "../../validations";

interface PaymentRow {
  id: string;
  invoice_id: string | null;
  student_id: string;
  amount: number;
  currency: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  status: "pending" | "completed" | "failed" | "refunded";
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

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
    } = req.body as {
      student_id: string;
      invoice_id?: string;
      amount: number;
      currency?: string;
      method: string;
      gateway_ref?: string;
      is_autopay?: boolean;
    };
    if (!student_id || !amount || !method)
      throw new AppError("student_id, amount, method are required", 400);
    const validMethods = ["card", "ach", "cash", "check", "other"];
    if (!validMethods.includes(method))
      throw new AppError("Invalid method", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO payment_transactions (id, invoice_id, student_id, amount, currency, method, status, gateway_ref, processed_at, is_autopay, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP, ?, ?)`,
    ).run(
      id,
      invoice_id ?? null,
      student_id,
      amount,
      currency ?? "USD",
      method,
      gateway_ref ?? null,
      is_autopay ? 1 : 0,
      req.user.school_id,
    );

    // Update invoice if linked
    if (invoice_id) {
      db.prepare(
        `UPDATE invoices SET status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
      ).run(invoice_id, req.user.school_id);
    }

    const tx = db
      .prepare(
        `SELECT id, invoice_id, student_id, amount, currency, method, status, gateway_ref, processed_at, is_autopay, school_id, created_at FROM payment_transactions WHERE id = ?`,
      )
      .get(id) as PaymentRow;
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
    db.prepare(
      `UPDATE payment_transactions SET status = 'refunded' WHERE id = ?`,
    ).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
