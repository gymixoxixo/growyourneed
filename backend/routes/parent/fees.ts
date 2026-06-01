import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface InvoiceRow {
  id: string;
  invoice_number: string;
  type: string;
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: string;
  due_date: string | null;
  description: string | null;
  paid_amount: number;
  balance_due: number;
  payment_count: number;
  last_payment_amount: number | null;
  last_payment_currency: string | null;
  last_payment_method: string | null;
  last_payment_status: string | null;
  last_payment_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface PaymentRow {
  id: string;
  invoice_id: string | null;
  invoice_number: string | null;
  student_id: string;
  student_name: string | null;
  amount: number;
  currency: string;
  method: string;
  status: string;
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  school_id: string;
  created_at: string;
}

interface ParentChildIdRow {
  id: string;
}

const PAYMENT_TOTAL_SQL = `COALESCE((
    SELECT SUM(p.amount)
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
  ), 0)`;

const COLS = `i.id, i.invoice_number, i.type, i.student_id,
  s.name AS student_name, i.vendor_name, i.amount, i.status,
  i.due_date, i.description,
  ${PAYMENT_TOTAL_SQL} AS paid_amount,
  CASE
    WHEN i.amount - ${PAYMENT_TOTAL_SQL} < 0 THEN 0
    ELSE i.amount - ${PAYMENT_TOTAL_SQL}
  END AS balance_due,
  (
    SELECT COUNT(*)
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
  ) AS payment_count,
  (
    SELECT p.amount
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_amount,
  (
    SELECT p.currency
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_currency,
  (
    SELECT p.method
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_method,
  (
    SELECT p.status
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_status,
  (
    SELECT COALESCE(p.processed_at, p.created_at)
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_at,
  i.school_id, i.created_at, i.updated_at`;

const PAYMENT_COLS = `p.id, p.invoice_id, i.invoice_number, p.student_id,
  s.name AS student_name, p.amount, p.currency, p.method, p.status,
  p.gateway_ref, p.processed_at, p.is_autopay, p.school_id, p.created_at`;

const router = Router();
router.use(protect);

function getParentChildIds(email: string, schoolId: string): string[] {
  return (
    db
      .prepare("SELECT id FROM students WHERE parent_email = ? AND school_id = ?")
      .all(email, schoolId) as ParentChildIdRow[]
  ).map((child) => child.id);
}

// GET /api/parent/fees - invoices for all children of this parent.
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const ids = getParentChildIds(req.user.email, req.user.school_id);

    if (ids.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = ids.map(() => "?").join(", ");
    const fees = db
      .prepare(
        `SELECT ${COLS}
         FROM invoices i
         LEFT JOIN students s ON i.student_id = s.id
         WHERE i.student_id IN (${placeholders}) AND i.school_id = ?
           AND i.deleted_at IS NULL
         ORDER BY i.due_date ASC`,
      )
      .all(...ids, req.user.school_id) as InvoiceRow[];

    res.json({ status: "success", data: fees });
  }),
);

// GET /api/parent/fees/payments - payment transactions for linked children.
router.get(
  "/payments",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const ids = getParentChildIds(req.user.email, req.user.school_id);

    if (ids.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = ids.map(() => "?").join(", ");
    const payments = db
      .prepare(
        `SELECT ${PAYMENT_COLS}
         FROM payment_transactions p
         JOIN students s ON s.id = p.student_id AND s.school_id = p.school_id
         LEFT JOIN invoices i ON i.id = p.invoice_id AND i.school_id = p.school_id
         WHERE p.student_id IN (${placeholders}) AND p.school_id = ?
         ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
           datetime(p.created_at) DESC,
           p.id DESC`,
      )
      .all(...ids, req.user.school_id) as PaymentRow[];

    res.json({ status: "success", data: payments });
  }),
);

export default router;
