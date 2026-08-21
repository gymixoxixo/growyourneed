import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminBudgetCreatePayload,
  AdminBudgetRecord,
  AdminBudgetUpdatePayload,
} from "../../shared/admin-budget";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  budgetCreateSchema,
  budgetIdSchema,
  budgetListSchema,
  budgetUpdateSchema,
} from "../validations";

const COLS =
  "id, department, category, allocated, spent, fiscal_year, status, school_id, created_at, updated_at";

type DbBudgetRecord = Omit<AdminBudgetRecord, "allocated" | "spent"> & {
  allocated: number | string;
  spent: number | string;
};

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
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

function nextRequiredText(value: string | undefined, fallback: string) {
  return value === undefined ? fallback : value.trim();
}

function toNumber(value: number | string): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeBudgetRecord(row: DbBudgetRecord): AdminBudgetRecord {
  return {
    ...row,
    allocated: toNumber(row.allocated),
    spent: toNumber(row.spent),
  };
}

function normalizeOptionalBudgetRecord(
  row: DbBudgetRecord | undefined,
): AdminBudgetRecord | undefined {
  return row ? normalizeBudgetRecord(row) : undefined;
}

async function getBudgetItem(id: string, schoolId: string): Promise<AdminBudgetRecord | undefined> {
  return normalizeOptionalBudgetRecord(
    await qGet<DbBudgetRecord>(`SELECT ${COLS} FROM budget WHERE id = ? AND school_id = ?`, [
      id,
      schoolId,
    ]),
  );
}

router.get(
  "/",
  validate(budgetListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const fiscal_year =
      typeof req.query.fiscal_year === "string" ? req.query.fiscal_year.trim() : "";
    const department = typeof req.query.department === "string" ? req.query.department.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    let query = `SELECT ${COLS} FROM budget WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (fiscal_year) {
      query += " AND fiscal_year = ?";
      params.push(fiscal_year);
    }
    if (department) {
      query += " AND department = ?";
      params.push(department);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const rows = await qAll<DbBudgetRecord>(query, params);
    const data = rows.map(normalizeBudgetRecord);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(budgetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getBudgetItem(req.params.id, schoolId);
    if (!data) throw new AppError("Budget item not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(budgetCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { department, category, allocated, spent, fiscal_year, status } =
      req.body as AdminBudgetCreatePayload;
    const id = uuidv4();
    await qRun(
      "INSERT INTO budget (id, department, category, allocated, spent, fiscal_year, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        department.trim(),
        normalizeOptionalText(category) ?? null,
        allocated,
        spent ?? 0,
        fiscal_year.trim(),
        status ?? "active",
        schoolId,
      ],
    );
    const budget = await getBudgetItem(id, schoolId);
    if (!budget) throw new AppError("Budget item could not be loaded", 500);
    res.status(201).json({ status: "success", data: budget });
  }),
);

router.put(
  "/:id",
  validate(budgetUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getBudgetItem(req.params.id, schoolId);
    if (!existing) throw new AppError("Budget item not found", 404);
    const { department, category, allocated, spent, fiscal_year, status } = req.body as Omit<
      AdminBudgetUpdatePayload,
      "id"
    >;
    await qRun(
      "UPDATE budget SET department = ?, category = ?, allocated = ?, spent = ?, fiscal_year = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        nextRequiredText(department, existing.department),
        nextOptionalText(category, existing.category),
        allocated ?? existing.allocated,
        spent ?? existing.spent,
        nextRequiredText(fiscal_year, existing.fiscal_year),
        status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getBudgetItem(req.params.id, schoolId);
    if (!data) throw new AppError("Budget item could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(budgetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getBudgetItem(req.params.id, schoolId);
    if (!existing) throw new AppError("Budget item not found", 404);
    await qRun("DELETE FROM budget WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
