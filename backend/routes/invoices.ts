import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import type { CountRow, InvoiceCountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { invoiceOverdueSms, invoicePaidSms, sendSms } from "../utils/sms";
import { dispatchWebhook } from "../utils/webhook-delivery";
import { invoiceSchema } from "../validations";

interface StudentParentRow {
  parent_phone: string | null;
}

interface InvoiceStatusRow {
  invoice_number: string;
  amount: number;
  due_date: string;
  status: string;
  student_id: string | null;
}

interface InvoiceIdentityRow {
  id: string;
  invoice_number: string;
  student_id: string | null;
  status: string;
}

const router = Router();
router.use(protect);

// Generate invoice number like INV-2026-0001
async function generateInvoiceNumber(schoolId: string): Promise<string> {
  const year = new Date().getFullYear();
  const row = await qGet<InvoiceCountRow>(
    "SELECT COUNT(*) as count FROM invoices WHERE school_id = ? AND invoice_number LIKE ?",
    [schoolId, `INV-${year}-%`],
  );
  const seq = ((row?.count || 0) + 1).toString().padStart(4, "0");
  return `INV-${year}-${seq}`;
}

const COLS =
  "id, invoice_number, type, student_id, vendor_name, amount, status, due_date, description, school_id, created_at, updated_at";
const JOIN_COLS =
  "i.id, i.invoice_number, i.type, i.student_id, i.vendor_name, i.amount, i.status, i.due_date, i.description, i.school_id, i.created_at, i.updated_at, s.name as student_name";

/**
 * @openapi
 * /invoices:
 *   get:
 *     tags: [Finance]
 *     summary: List invoices (paginated, filterable)
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [pending, paid, overdue, cancelled] }
 *       - in: query
 *         name: student_id
 *         schema: { type: string, format: uuid }
 *       - in: query
 *         name: type
 *         schema: { type: string }
 *         description: Invoice type (tuition, fee, other)
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 25, maximum: 100 }
 *     responses:
 *       200:
 *         description: Paginated invoice list with student names joined
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status: { type: string, example: success }
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Invoice'
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *   post:
 *     tags: [Finance]
 *     summary: Create an invoice (admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount, due_date]
 *             properties:
 *               type: { type: string, example: tuition }
 *               student_id: { type: string, format: uuid }
 *               vendor_name: { type: string }
 *               amount: { type: number, example: 1500.00 }
 *               status: { type: string, enum: [pending, paid, overdue, cancelled], default: pending }
 *               due_date: { type: string, format: date }
 *               description: { type: string }
 *     responses:
 *       201:
 *         description: Invoice created with auto-generated invoice number
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const type =
      typeof req.query.type === "string" ? req.query.type : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    const params: (string | number)[] = [req.user.school_id];
    let whereClause = "WHERE i.school_id = ? AND i.deleted_at IS NULL";
    if (status) {
      whereClause += " AND i.status = ?";
      params.push(status);
    }
    if (student_id) {
      whereClause += " AND i.student_id = ?";
      params.push(student_id);
    }
    if (type) {
      whereClause += " AND i.type = ?";
      params.push(type);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM invoices i ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll(
      `SELECT ${JOIN_COLS} FROM invoices i LEFT JOIN students s ON i.student_id = s.id ${whereClause} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${JOIN_COLS} FROM invoices i LEFT JOIN students s ON i.student_id = s.id WHERE i.id = ? AND i.school_id = ? AND i.deleted_at IS NULL`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Invoice not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(invoiceSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      type,
      student_id,
      vendor_name,
      amount,
      status,
      due_date,
      description,
    } = req.body;
    const id = uuidv4();
    const invoice_number = await generateInvoiceNumber(req.user.school_id);
    await qRun(
      "INSERT INTO invoices (id, invoice_number, type, student_id, vendor_name, amount, status, due_date, description, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        invoice_number,
        type || "sent",
        student_id || null,
        vendor_name || null,
        amount,
        status || "pending",
        due_date,
        description || null,
        req.user.school_id,
      ],
    );
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "CREATE",
        "INVOICE",
        id,
        `Created invoice ${invoice_number}`,
        req.user.school_id,
      ],
    );
    const invoice = await qGet(
      `SELECT ${COLS} FROM invoices WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "invoice:created", {
      id,
      invoice_number,
      amount,
      status: status || "pending",
      action: "created",
    });
    dispatchWebhook(req.user.school_id, "invoice.created", {
      id,
      invoice_number,
      amount,
      status: status ?? "pending",
    }).catch(() => undefined);
    res.status(201).json({ status: "success", data: invoice });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(invoiceSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM invoices WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Invoice not found", 404));
    const { student_id, vendor_name, amount, status, due_date, description } =
      req.body;
    await qRun(
      "UPDATE invoices SET student_id = ?, vendor_name = ?, amount = ?, status = ?, due_date = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        student_id || null,
        vendor_name || null,
        amount,
        status || "pending",
        due_date,
        description || null,
        req.params.id,
        req.user.school_id,
      ],
    );
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "UPDATE",
        "INVOICE",
        req.params.id,
        `Updated invoice ${req.params.id}`,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM invoices WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "invoice:updated", {
      id: req.params.id,
      student_id: student_id || null,
      amount,
      status: status || "pending",
      action: "updated",
    });

    // Send SMS when invoice is marked paid or overdue (if linked to a student with a guardian phone)
    if (status === "paid" || status === "overdue") {
      dispatchWebhook(
        req.user.school_id,
        status === "paid" ? "invoice.paid" : "invoice.overdue",
        { id: req.params.id, status },
      ).catch(() => undefined);
      const invoiceRow = await qGet<InvoiceStatusRow>(
        "SELECT invoice_number, amount, due_date, status, student_id FROM invoices WHERE id = ? AND school_id = ?",
        [req.params.id, req.user.school_id],
      );
      if (invoiceRow?.student_id) {
        const student = await qGet<StudentParentRow>(
          "SELECT parent_phone FROM students WHERE id = ?",
          [invoiceRow.student_id],
        );
        if (student?.parent_phone) {
          const msg =
            status === "paid"
              ? invoicePaidSms(invoiceRow.invoice_number, invoiceRow.amount)
              : invoiceOverdueSms(
                  invoiceRow.invoice_number,
                  invoiceRow.amount,
                  invoiceRow.due_date,
                );
          sendSms(student.parent_phone, msg).catch(() => undefined);
        }
      }
    }

    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet<InvoiceIdentityRow>(
      "SELECT id, invoice_number, student_id, status FROM invoices WHERE id = ? AND school_id = ? AND deleted_at IS NULL",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Invoice not found", 404));
    await qRun(
      "UPDATE invoices SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "VOID",
        "INVOICE",
        req.params.id,
        `Voided invoice ${req.params.id}`,
        req.user.school_id,
      ],
    );
    emitToSchool(req.user.school_id, "invoice:deleted", {
      id: existing.id,
      invoice_number: existing.invoice_number,
      student_id: existing.student_id,
      status: existing.status,
      action: "deleted",
    });
    res.json({ status: "success", message: "Invoice voided" });
  }),
);

export default router;
