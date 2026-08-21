import { type Response, Router } from "express";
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
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import type { CountRow, InvoiceCountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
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

interface PreparedInvoiceCreate {
  id: string;
  invoiceNumber: string;
  type: AdminInvoiceType;
  studentId: string | null;
  vendorName: string | null;
  amount: number;
  status: AdminInvoiceStatus;
  dueDate: string;
  description: string | null;
}

interface PreparedInvoiceUpdate {
  type: AdminInvoiceType;
  studentId: string | null;
  vendorName: string | null;
  amount: number;
  status: AdminInvoiceStatus;
  dueDate: string;
  description: string | null;
}

interface InvoiceUpdateResult {
  schoolId: string;
  data: AdminInvoice;
  statusChanged: boolean;
  nextStatus: AdminInvoiceStatus;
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
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function logAsyncFailure(context: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  logger.warn(context, { error: message });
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

  dispatchWebhook(schoolId, status === "paid" ? "invoice.paid" : "invoice.overdue", {
    id: invoiceId,
    status,
  }).catch((error: unknown) => logAsyncFailure("Invoice status webhook delivery failed", error));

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
      : invoiceOverdueSms(invoiceRow.invoice_number, invoiceRow.amount, invoiceRow.due_date);
  sendSms(student.parent_phone, message).catch((error: unknown) =>
    logAsyncFailure("Invoice status SMS delivery failed", error),
  );
}

async function writeInvoiceAudit(params: {
  actorId: string;
  action: "CREATE" | "UPDATE" | "VOID";
  entityId: string;
  details: string;
  schoolId: string;
}) {
  await qRun(
    "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      uuidv4(),
      params.actorId,
      params.action,
      "INVOICE",
      params.entityId,
      params.details,
      params.schoolId,
    ],
  );
}

async function prepareInvoiceCreate(
  body: AdminInvoiceCreatePayload,
  schoolId: string,
): Promise<PreparedInvoiceCreate> {
  const nextType = body.type ?? "sent";
  const nextStudentId = nextType === "sent" ? (body.student_id ?? null) : null;
  const nextVendorName =
    nextType === "received" ? (normalizeOptionalText(body.vendor_name) ?? null) : null;
  validateInvoiceOwnershipShape(nextType, nextStudentId, nextVendorName);
  if (nextStudentId) {
    await requireSameSchoolStudent(nextStudentId, schoolId);
  }

  return {
    id: uuidv4(),
    invoiceNumber: await generateInvoiceNumber(schoolId),
    type: nextType,
    studentId: nextStudentId,
    vendorName: nextVendorName,
    amount: body.amount,
    status: body.status ?? "pending",
    dueDate: body.due_date.trim(),
    description: normalizeOptionalText(body.description) ?? null,
  };
}

async function insertInvoice(draft: PreparedInvoiceCreate, schoolId: string) {
  await qRun(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, vendor_name, amount, status,
       due_date, description, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      draft.id,
      draft.invoiceNumber,
      draft.type,
      draft.studentId,
      draft.vendorName,
      draft.amount,
      draft.status,
      draft.dueDate,
      draft.description,
      schoolId,
    ],
  );
}

function emitInvoiceCreated(schoolId: string, draft: PreparedInvoiceCreate) {
  emitToSchool(schoolId, "invoice:created", {
    id: draft.id,
    invoice_number: draft.invoiceNumber,
    amount: draft.amount,
    status: draft.status,
    action: "created",
  });
  dispatchWebhook(schoolId, "invoice.created", {
    id: draft.id,
    invoice_number: draft.invoiceNumber,
    amount: draft.amount,
    status: draft.status,
  }).catch((error: unknown) => logAsyncFailure("Invoice created webhook delivery failed", error));
}

async function createInvoice(
  req: AuthRequest,
): Promise<{ schoolId: string; invoice: AdminInvoice }> {
  const schoolId = requireSchoolId(req);
  const body = req.body as AdminInvoiceCreatePayload;
  const draft = await prepareInvoiceCreate(body, schoolId);
  await insertInvoice(draft, schoolId);
  await writeInvoiceAudit({
    actorId: req.user.id,
    action: "CREATE",
    entityId: draft.id,
    details: `Created invoice ${draft.invoiceNumber}`,
    schoolId,
  });

  const invoice = await getInvoice(draft.id, schoolId);
  if (!invoice) throw new AppError("Invoice could not be loaded", 500);
  emitInvoiceCreated(schoolId, draft);
  return { schoolId, invoice };
}

async function prepareInvoiceUpdate(
  body: Omit<AdminInvoiceUpdatePayload, "id">,
  existing: AdminInvoice,
  schoolId: string,
): Promise<PreparedInvoiceUpdate> {
  const nextType = body.type ?? existing.type;
  const nextStudentId = nextType === "sent" ? (body.student_id ?? existing.student_id) : null;
  const nextVendorName =
    nextType === "received" ? nextOptionalText(body.vendor_name, existing.vendor_name) : null;
  validateInvoiceOwnershipShape(nextType, nextStudentId, nextVendorName);
  if (nextStudentId) {
    await requireSameSchoolStudent(nextStudentId, schoolId);
  }

  return {
    type: nextType,
    studentId: nextStudentId,
    vendorName: nextVendorName,
    amount: body.amount ?? existing.amount,
    status: body.status ?? existing.status,
    dueDate: body.due_date?.trim() ?? existing.due_date,
    description: nextOptionalText(body.description, existing.description),
  };
}

async function updateInvoice(id: string, schoolId: string, draft: PreparedInvoiceUpdate) {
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
      draft.type,
      draft.studentId,
      draft.vendorName,
      draft.amount,
      draft.status,
      draft.dueDate,
      draft.description,
      id,
      schoolId,
    ],
  );
}

function emitInvoiceUpdated(schoolId: string, data: AdminInvoice) {
  emitToSchool(schoolId, "invoice:updated", {
    id: data.id,
    student_id: data.student_id,
    amount: data.amount,
    status: data.status,
    action: "updated",
  });
}

async function updateInvoiceForRequest(req: AuthRequest): Promise<InvoiceUpdateResult> {
  const schoolId = requireSchoolId(req);
  const existing = await getInvoice(req.params.id, schoolId);
  if (!existing) throw new AppError("Invoice not found", 404);

  const body = req.body as Omit<AdminInvoiceUpdatePayload, "id">;
  const draft = await prepareInvoiceUpdate(body, existing, schoolId);
  await updateInvoice(req.params.id, schoolId, draft);
  await writeInvoiceAudit({
    actorId: req.user.id,
    action: "UPDATE",
    entityId: req.params.id,
    details: `Updated invoice ${req.params.id}`,
    schoolId,
  });

  const data = await getInvoice(req.params.id, schoolId);
  if (!data) throw new AppError("Invoice could not be loaded", 500);
  emitInvoiceUpdated(schoolId, data);
  return {
    schoolId,
    data,
    statusChanged: body.status !== undefined,
    nextStatus: draft.status,
  };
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
    const { invoice } = await createInvoice(req);
    res.status(201).json({ status: "success", data: invoice });
  }),
);

router.put(
  "/:id",
  validate(invoiceUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const result = await updateInvoiceForRequest(req);
    if (result.statusChanged) {
      await notifyInvoiceStatus(result.schoolId, req.params.id, result.nextStatus);
    }

    res.json({ status: "success", data: result.data });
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
    await writeInvoiceAudit({
      actorId: req.user.id,
      action: "VOID",
      entityId: req.params.id,
      details: `Voided invoice ${req.params.id}`,
      schoolId,
    });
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
