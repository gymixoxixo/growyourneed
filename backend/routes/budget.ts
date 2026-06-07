import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminBudgetCreatePayload,
  AdminBudgetRecord,
  AdminBudgetUpdatePayload,
} from "../../shared/admin-budget";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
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
  if (value === undefined) return undefined;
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

function getBudgetItem(id: string, schoolId: string) {
  return db
    .prepare(`SELECT ${COLS} FROM budget WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as AdminBudgetRecord | undefined;
}

router.get(
  "/",
  validate(budgetListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const fiscal_year =
      typeof req.query.fiscal_year === "string"
        ? req.query.fiscal_year.trim()
        : "";
    const department =
      typeof req.query.department === "string"
        ? req.query.department.trim()
        : "";
    const status =
      typeof req.query.status === "string" ? req.query.status : "";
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
    const data = db.prepare(query).all(...params) as AdminBudgetRecord[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(budgetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getBudgetItem(req.params.id, schoolId);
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
    db.prepare(
      "INSERT INTO budget (id, department, category, allocated, spent, fiscal_year, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      department.trim(),
      normalizeOptionalText(category) ?? null,
      allocated,
      spent ?? 0,
      fiscal_year.trim(),
      status ?? "active",
      schoolId,
    );
    const budget = getBudgetItem(id, schoolId);
    if (!budget) throw new AppError("Budget item could not be loaded", 500);
    res.status(201).json({ status: "success", data: budget });
  }),
);

router.put(
  "/:id",
  validate(budgetUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getBudgetItem(req.params.id, schoolId);
    if (!existing) throw new AppError("Budget item not found", 404);
    const { department, category, allocated, spent, fiscal_year, status } =
      req.body as Omit<AdminBudgetUpdatePayload, "id">;
    db.prepare(
      "UPDATE budget SET department = ?, category = ?, allocated = ?, spent = ?, fiscal_year = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      nextRequiredText(department, existing.department),
      nextOptionalText(category, existing.category),
      allocated ?? existing.allocated,
      spent ?? existing.spent,
      nextRequiredText(fiscal_year, existing.fiscal_year),
      status ?? existing.status,
      req.params.id,
      schoolId,
    );
    const data = getBudgetItem(req.params.id, schoolId);
    if (!data) throw new AppError("Budget item could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(budgetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getBudgetItem(req.params.id, schoolId);
    if (!existing) throw new AppError("Budget item not found", 404);
    db.prepare("DELETE FROM budget WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
