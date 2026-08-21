import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminKpi,
  AdminKpiCreatePayload,
  AdminKpiUpdatePayload,
} from "../../shared/admin-strategic-goals";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { kpiCreateSchema, kpiIdSchema, kpiListSchema, kpiUpdateSchema } from "../validations";

const COLS = "id, name, value, target, unit, category, school_id, created_at, updated_at";

type KpiUpdateBody = Omit<AdminKpiUpdatePayload, "id">;
type NumericValue = number | string | null;
type DbKpi = Omit<AdminKpi, "value" | "target"> & {
  value: NumericValue;
  target: NumericValue;
};
type IdentityRow = { id: string };

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function textOrNull(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function hasField<T extends object, K extends keyof T>(value: T, key: K) {
  return Object.hasOwn(value, key);
}

function toOptionalNumber(value: NumericValue): number | null {
  if (value === null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeKpi(row: DbKpi): AdminKpi {
  return {
    ...row,
    value: toOptionalNumber(row.value),
    target: toOptionalNumber(row.target),
  };
}

function normalizeOptionalKpi(row: DbKpi | undefined): AdminKpi | undefined {
  return row ? normalizeKpi(row) : undefined;
}

async function getKpi(id: string, schoolId: string): Promise<AdminKpi | undefined> {
  return normalizeOptionalKpi(
    await qGet<DbKpi>(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`, [id, schoolId]),
  );
}

router.get(
  "/",
  validate(kpiListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    let query = `SELECT ${COLS} FROM kpis WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    query += " ORDER BY name ASC";
    const rows = await qAll<DbKpi>(query, params);
    const data = rows.map(normalizeKpi);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(kpiIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = await getKpi(req.params.id, schoolId);
    if (!data) return next(new AppError("KPI not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(kpiCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminKpiCreatePayload;
    const id = uuidv4();
    await qRun(
      "INSERT INTO kpis (id, name, value, target, unit, category, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        payload.name.trim(),
        payload.value ?? 0,
        payload.target ?? 0,
        textOrNull(payload.unit),
        textOrNull(payload.category),
        schoolId,
      ],
    );
    const kpi = await getKpi(id, schoolId);
    if (!kpi) {
      throw new AppError("Created KPI could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: kpi });
  }),
);

router.put(
  "/:id",
  validate(kpiUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await getKpi(req.params.id, schoolId);
    if (!existing) return next(new AppError("KPI not found", 404));
    const payload = req.body as KpiUpdateBody;
    await qRun(
      `UPDATE kpis
       SET name = ?,
           value = ?,
           target = ?,
           unit = ?,
           category = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        payload.name !== undefined ? payload.name.trim() : existing.name,
        payload.value ?? existing.value,
        payload.target ?? existing.target,
        hasField(payload, "unit") ? textOrNull(payload.unit) : existing.unit,
        hasField(payload, "category") ? textOrNull(payload.category) : existing.category,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getKpi(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated KPI could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(kpiIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<IdentityRow>("SELECT id FROM kpis WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    if (!existing) return next(new AppError("KPI not found", 404));
    await qRun("DELETE FROM kpis WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
