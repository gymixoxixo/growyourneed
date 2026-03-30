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
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `i.id, i.invoice_number, i.type, i.student_id,
  s.name AS student_name, i.vendor_name, i.amount, i.status,
  i.due_date, i.description, i.school_id, i.created_at, i.updated_at`;

const router = Router();
router.use(protect);

// GET /api/parent/fees — invoices for all children of this parent
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        "SELECT id FROM students WHERE parent_email = ? AND school_id = ?",
      )
      .all(req.user.email, req.user.school_id) as { id: string }[];

    if (children.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = children.map(() => "?").join(", ");
    const ids = children.map((c) => c.id);

    const fees = db
      .prepare(
        `SELECT ${COLS}
         FROM invoices i
         LEFT JOIN students s ON i.student_id = s.id
         WHERE i.student_id IN (${placeholders}) AND i.school_id = ?
         ORDER BY i.due_date ASC`,
      )
      .all(...ids, req.user.school_id) as InvoiceRow[];

    res.json({ status: "success", data: fees });
  }),
);

export default router;
