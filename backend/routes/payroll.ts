import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type { AdminPayrollRecord, AdminPayrollStatus } from "../../shared/admin-payroll";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  payrollIdSchema,
  payrollListSchema,
  payrollSchema,
  payrollUpdateSchema,
} from "../validations";

type PayrollListQuery = NonNullable<z.infer<typeof payrollListSchema>["query"]>;
type PayrollBody = z.infer<typeof payrollSchema>["body"];
type PayrollUpdateBody = z.infer<typeof payrollUpdateSchema>["body"];

interface PayrollUserRow {
  id: string;
}

const PAYROLL_COLUMNS =
  "p.id, p.user_id, COALESCE(u.name, NULL) as employee_name, COALESCE(u.email, NULL) as employee_email, p.amount, p.status, p.pay_period, p.pay_date, p.deductions, p.net_amount, p.school_id, p.created_at, p.updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function parseListQuery(req: AuthRequest): PayrollListQuery {
  return (
    payrollListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parsePayrollBody(req: AuthRequest): PayrollBody {
  return payrollSchema.parse({
    params: {},
    query: req.query,
    body: req.body,
  }).body;
}

function parsePayrollUpdateBody(req: AuthRequest): PayrollUpdateBody {
  return payrollUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalDate(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalDate(value: string | undefined, fallback: string | null): string | null {
  if (value === undefined) return fallback;
  return normalizeOptionalDate(value);
}

function calculateNetAmount(amount: number, deductions: number | undefined) {
  return amount - (deductions ?? 0);
}

async function getPayrollRecord(
  id: string,
  schoolId: string,
): Promise<AdminPayrollRecord | undefined> {
  return qGet<AdminPayrollRecord>(
    `SELECT ${PAYROLL_COLUMNS}
       FROM payroll p
       LEFT JOIN users u ON p.user_id = u.id AND u.school_id = p.school_id
       WHERE p.id = ? AND p.school_id = ? AND p.deleted_at IS NULL`,
    [id, schoolId],
  );
}

async function ensurePayrollUser(userId: string, schoolId: string): Promise<void> {
  const user = await qGet<PayrollUserRow>(
    "SELECT id FROM users WHERE id = ? AND school_id = ? AND is_active = 1",
    [userId, schoolId],
  );
  if (!user) {
    throw new AppError("Payroll user not found for this school", 404);
  }
}

async function writeAuditLog(params: {
  actorId: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  entityId: string;
  details: string;
  schoolId: string;
}): Promise<void> {
  await qRun(
    `INSERT INTO audit_logs (
       id, user_id, action, entity_type, entity_id, details, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      params.actorId,
      params.action,
      "PAYROLL",
      params.entityId,
      params.details,
      params.schoolId,
    ],
  );
}

router.get(
  "/",
  validate(payrollListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 25;
    const offset = (page - 1) * limit;

    let whereClause = "WHERE p.school_id = ? AND p.deleted_at IS NULL";
    const params: Array<string | number> = [schoolId];

    if (filters.status) {
      whereClause += " AND p.status = ?";
      params.push(filters.status);
    }

    if (filters.pay_period) {
      whereClause += " AND p.pay_period = ?";
      params.push(filters.pay_period);
    }

    if (filters.user_id) {
      whereClause += " AND p.user_id = ?";
      params.push(filters.user_id);
    }

    if (filters.search) {
      whereClause +=
        " AND (LOWER(p.user_id) LIKE LOWER(?) OR LOWER(p.pay_period) LIKE LOWER(?) OR LOWER(COALESCE(u.name, '')) LIKE LOWER(?) OR LOWER(COALESCE(u.email, '')) LIKE LOWER(?))";
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count
         FROM payroll p
         LEFT JOIN users u ON p.user_id = u.id AND u.school_id = p.school_id
         ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count ?? 0);

    const data = await qAll<AdminPayrollRecord>(
      `SELECT ${PAYROLL_COLUMNS}
         FROM payroll p
         LEFT JOIN users u ON p.user_id = u.id AND u.school_id = p.school_id
         ${whereClause}
         ORDER BY p.created_at DESC
         LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }),
);

router.get(
  "/:id",
  validate(payrollIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getPayrollRecord(req.params.id, schoolId);
    if (!data) throw new AppError("Payroll record not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(payrollSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parsePayrollBody(req);
    await ensurePayrollUser(body.user_id, schoolId);

    const id = uuidv4();
    const deductions = body.deductions ?? 0;
    const status: AdminPayrollStatus = body.status ?? "pending";
    const netAmount = calculateNetAmount(body.amount, body.deductions);

    await qRun(
      `INSERT INTO payroll (
         id, user_id, amount, status, pay_period, pay_date, deductions,
         net_amount, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.user_id,
        body.amount,
        status,
        body.pay_period,
        normalizeOptionalDate(body.pay_date),
        deductions,
        netAmount,
        schoolId,
      ],
    );

    await writeAuditLog({
      actorId: req.user.id,
      action: "CREATE",
      entityId: id,
      details: `Created payroll for user ${body.user_id}`,
      schoolId,
    });

    const data = await getPayrollRecord(id, schoolId);
    if (!data) throw new AppError("Created payroll record could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(payrollUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getPayrollRecord(req.params.id, schoolId);
    if (!existing) throw new AppError("Payroll record not found", 404);

    const body = parsePayrollUpdateBody(req);
    const userId = body.user_id ?? existing.user_id;
    await ensurePayrollUser(userId, schoolId);

    const amount = body.amount ?? existing.amount;
    const deductions = body.deductions ?? existing.deductions ?? 0;
    const status: AdminPayrollStatus = body.status ?? existing.status;
    const payPeriod = body.pay_period ?? existing.pay_period;
    const payDate = nextOptionalDate(body.pay_date, existing.pay_date);
    const netAmount = calculateNetAmount(amount, deductions);

    await qRun(
      `UPDATE payroll
       SET user_id = ?,
           amount = ?,
           status = ?,
           pay_period = ?,
           pay_date = ?,
           deductions = ?,
           net_amount = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
      [userId, amount, status, payPeriod, payDate, deductions, netAmount, req.params.id, schoolId],
    );

    await writeAuditLog({
      actorId: req.user.id,
      action: "UPDATE",
      entityId: req.params.id,
      details: `Updated payroll record ${req.params.id}`,
      schoolId,
    });

    const data = await getPayrollRecord(req.params.id, schoolId);
    if (!data) throw new AppError("Updated payroll record could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(payrollIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getPayrollRecord(req.params.id, schoolId);
    if (!existing) throw new AppError("Payroll record not found", 404);

    await qRun(
      `UPDATE payroll
       SET deleted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ? AND deleted_at IS NULL`,
      [req.params.id, schoolId],
    );

    await writeAuditLog({
      actorId: req.user.id,
      action: "DELETE",
      entityId: req.params.id,
      details: `Deleted payroll record ${req.params.id}`,
      schoolId,
    });

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
