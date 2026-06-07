import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminInvoice,
  AdminInvoiceCreatePayload,
  AdminInvoiceStatus,
  AdminInvoiceType,
  AdminInvoiceUpdatePayload,
} from "../../shared/admin-invoices";
import {
  adminInvoiceDefaultLimit,
  adminInvoiceDefaultPage,
  adminInvoiceMaxLimit,
} from "../../shared/admin-invoices";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import type { CountRow, InvoiceCountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { invoiceOverdueSms, invoicePaidSms, sendSms } from "../utils/sms";
import { dispatchWebhook } from "../utils/webhook-delivery";
import {
  invoiceCreateSchema,
  invoiceIdSchema,
  invoiceListSchema,
  invoiceUpdateSchema,
} from "../validations";

interface StudentParentRow {
  id: string;
  parent_phone: string | null;
}

interface InvoiceStatusRow {
  invoice_number: string;
  amount: number;
  due_date: string;
  status: AdminInvoiceStatus;
  student_id: string | null;
}

interface InvoiceIdentityRow {
  id: string;
  invoice_number: string;
  student_id: string | null;
  status: AdminInvoiceStatus;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

const JOIN_COLS =
  "i.id, i.invoice_number, i.type, i.student_id, i.vendor_name, i.amount, i.status, i.due_date, i.description, i.school_id, i.created_at, i.updated_at, s.name as student_name";

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function queryString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function queryNumber(value: unknown, fallback: number) {
  if (typeof value !== "string") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function logAsyncFailure(context: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`${context}: ${message}`);
}

async function generateInvoiceNumber(schoolId: string): Promise<string> {
  const year = new Date().getFullYear();
  const row = await qGet<InvoiceCountRow>(
    "SELECT COUNT(*) as count FROM invoices WHERE school_id = ? AND invoice_number LIKE ?",
    [schoolId, `INV-${year}-%`],
  );
  const seq = ((row?.count || 0) + 1).toString().padStart(4, "0");
  return `INV-${year}-${seq}`;
}

async function getInvoice(id: string, schoolId: string) {
  return qGet<AdminInvoice>(
    `SELECT ${JOIN_COLS}
       FROM invoices i
       LEFT JOIN students s ON i.student_id = s.id AND s.school_id = i.school_id
      WHERE i.id = ? AND i.school_id = ? AND i.deleted_at IS NULL`,
    [id, schoolId],
  );
}

async function getSameSchoolStudent(studentId: string, schoolId: string) {
  return qGet<StudentParentRow>(
    "SELECT id, parent_phone FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
}

async function requireSameSchoolStudent(studentId: string, schoolId: string) {
  const student = await getSameSchoolStudent(studentId, schoolId);
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

function validateInvoiceOwnershipShape(
  type: AdminInvoiceType,
  studentId: string | null,
  vendorName: string | null,
) {
  if (type === "sent" && !studentId) {
    throw new AppError("Student is required for sent invoices", 400);
  }
  if (type === "received" && !vendorName) {
    throw new AppError("Vendor name is required for received invoices", 400);
  }
}

async function notifyInvoiceStatus(
  schoolId: string,
  invoiceId: string,
  status: AdminInvoiceStatus,
) {
  if (status !== "paid" && status !== "overdue") return;

  dispatchWebhook(
    schoolId,
    status === "paid" ? "invoice.paid" : "invoice.overdue",
    { id: invoiceId, status },
  ).catch((error: unknown) =>
    logAsyncFailure("Invoice status webhook delivery failed", error),
  );

  const invoiceRow = await qGet<InvoiceStatusRow>(
    "SELECT invoice_number, amount, due_date, status, student_id FROM invoices WHERE id = ? AND school_id = ?",
    [invoiceId, schoolId],
  );
  if (!invoiceRow?.student_id) return;

  const student = await getSameSchoolStudent(invoiceRow.student_id, schoolId);
  if (!student?.parent_phone) return;

  const message =
    status === "paid"
      ? invoicePaidSms(invoiceRow.invoice_number, invoiceRow.amount)
      : invoiceOverdueSms(
          invoiceRow.invoice_number,
          invoiceRow.amount,
          invoiceRow.due_date,
        );
  sendSms(student.parent_phone, message).catch((error: unknown) =>
    logAsyncFailure("Invoice status SMS delivery failed", error),
  );
}

router.get(
  "/",
  validate(invoiceListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status = queryString(req.query.status);
    const studentId = queryString(req.query.student_id);
    const type = queryString(req.query.type);
    const page = Math.max(
      adminInvoiceDefaultPage,
      queryNumber(req.query.page, adminInvoiceDefaultPage),
    );
    const limit = Math.min(
      Math.max(1, queryNumber(req.query.limit, adminInvoiceDefaultLimit)),
      adminInvoiceMaxLimit,
    );
    const offset = (page - 1) * limit;

    const params: (string | number)[] = [schoolId];
    let whereClause = "WHERE i.school_id = ? AND i.deleted_at IS NULL";
    if (status) {
      whereClause += " AND i.status = ?";
      params.push(status);
    }
    if (studentId) {
      whereClause += " AND i.student_id = ?";
      params.push(studentId);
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
    const data = await qAll<AdminInvoice>(
      `SELECT ${JOIN_COLS}
         FROM invoices i
         LEFT JOIN students s ON i.student_id = s.id AND s.school_id = i.school_id
        ${whereClause}
        ORDER BY i.created_at DESC
        LIMIT ? OFFSET ?`,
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
  validate(invoiceIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getInvoice(req.params.id, schoolId);
    if (!data) throw new AppError("Invoice not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(invoiceCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      type,
      student_id,
      vendor_name,
      amount,
      status,
      due_date,
      description,
    } = req.body as AdminInvoiceCreatePayload;
    const nextType = type ?? "sent";
    const nextStudentId = nextType === "sent" ? student_id ?? null : null;
    const nextVendorName =
      nextType === "received" ? normalizeOptionalText(vendor_name) ?? null : null;
    validateInvoiceOwnershipShape(nextType, nextStudentId, nextVendorName);
    if (nextStudentId) {
      await requireSameSchoolStudent(nextStudentId, schoolId);
    }

    const id = uuidv4();
    const invoiceNumber = await generateInvoiceNumber(schoolId);
    const nextStatus = status ?? "pending";
    await qRun(
      `INSERT INTO invoices (
         id, invoice_number, type, student_id, vendor_name, amount, status,
         due_date, description, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        invoiceNumber,
        nextType,
        nextStudentId,
        nextVendorName,
        amount,
        nextStatus,
        due_date.trim(),
        normalizeOptionalText(description) ?? null,
        schoolId,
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
        `Created invoice ${invoiceNumber}`,
        schoolId,
      ],
    );

    const invoice = await getInvoice(id, schoolId);
    if (!invoice) throw new AppError("Invoice could not be loaded", 500);

    emitToSchool(schoolId, "invoice:created", {
      id,
      invoice_number: invoiceNumber,
      amount,
      status: nextStatus,
      action: "created",
    });
    dispatchWebhook(schoolId, "invoice.created", {
      id,
      invoice_number: invoiceNumber,
      amount,
      status: nextStatus,
    }).catch((error: unknown) =>
      logAsyncFailure("Invoice created webhook delivery failed", error),
    );
    res.status(201).json({ status: "success", data: invoice });
  }),
);

router.put(
  "/:id",
  validate(invoiceUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getInvoice(req.params.id, schoolId);
    if (!existing) throw new AppError("Invoice not found", 404);

    const {
      type,
      student_id,
      vendor_name,
      amount,
      status,
      due_date,
      description,
    } = req.body as Omit<AdminInvoiceUpdatePayload, "id">;
    const nextType = type ?? existing.type;
    const nextStudentId =
      nextType === "sent" ? student_id ?? existing.student_id : null;
    const nextVendorName =
      nextType === "received"
        ? nextOptionalText(vendor_name, existing.vendor_name)
        : null;
    validateInvoiceOwnershipShape(nextType, nextStudentId, nextVendorName);
    if (nextStudentId) {
      await requireSameSchoolStudent(nextStudentId, schoolId);
    }

    const nextStatus = status ?? existing.status;
    await qRun(
      `UPDATE invoices
          SET type = ?,
              student_id = ?,
              vendor_name = ?,
              amount = ?,
              status = ?,
              due_date = ?,
              description = ?,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
      [
        nextType,
        nextStudentId,
        nextVendorName,
        amount ?? existing.amount,
        nextStatus,
        due_date?.trim() ?? existing.due_date,
        nextOptionalText(description, existing.description),
        req.params.id,
        schoolId,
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
        schoolId,
      ],
    );
    const data = await getInvoice(req.params.id, schoolId);
    if (!data) throw new AppError("Invoice could not be loaded", 500);

    emitToSchool(schoolId, "invoice:updated", {
      id: req.params.id,
      student_id: data.student_id,
      amount: data.amount,
      status: data.status,
      action: "updated",
    });
    if (status) {
      await notifyInvoiceStatus(schoolId, req.params.id, nextStatus);
    }

    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(invoiceIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<InvoiceIdentityRow>(
      "SELECT id, invoice_number, student_id, status FROM invoices WHERE id = ? AND school_id = ? AND deleted_at IS NULL",
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("Invoice not found", 404);
    await qRun(
      "UPDATE invoices SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ? AND deleted_at IS NULL",
      [req.params.id, schoolId],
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
        schoolId,
      ],
    );
    emitToSchool(schoolId, "invoice:deleted", {
      id: existing.id,
      invoice_number: existing.invoice_number,
      student_id: existing.student_id,
      status: existing.status,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
