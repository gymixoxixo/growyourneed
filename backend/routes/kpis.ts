import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminKpi,
  AdminKpiCreatePayload,
  AdminKpiUpdatePayload,
} from "../../shared/admin-strategic-goals";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  kpiCreateSchema,
  kpiIdSchema,
  kpiListSchema,
  kpiUpdateSchema,
} from "../validations";

const COLS =
  "id, name, value, target, unit, category, school_id, created_at, updated_at";

type KpiUpdateBody = Omit<AdminKpiUpdatePayload, "id">;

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
  return Object.prototype.hasOwnProperty.call(value, key);
}

router.get(
  "/",
  validate(kpiListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    let query = `SELECT ${COLS} FROM kpis WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    query += " ORDER BY name ASC";
    const data = db.prepare(query).all(...params) as AdminKpi[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(kpiIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminKpi | undefined;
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
    db.prepare(
      "INSERT INTO kpis (id, name, value, target, unit, category, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      payload.name.trim(),
      payload.value ?? 0,
      payload.target ?? 0,
      textOrNull(payload.unit),
      textOrNull(payload.category),
      schoolId,
    );
    const kpi = db
      .prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`)
      .get(id, schoolId) as AdminKpi;
    res.status(201).json({ status: "success", data: kpi });
  }),
);

router.put(
  "/:id",
  validate(kpiUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminKpi | undefined;
    if (!existing) return next(new AppError("KPI not found", 404));
    const payload = req.body as KpiUpdateBody;
    db.prepare(
      `UPDATE kpis
       SET name = ?,
           value = ?,
           target = ?,
           unit = ?,
           category = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      payload.name !== undefined ? payload.name.trim() : existing.name,
      payload.value ?? existing.value,
      payload.target ?? existing.target,
      hasField(payload, "unit") ? textOrNull(payload.unit) : existing.unit,
      hasField(payload, "category")
        ? textOrNull(payload.category)
        : existing.category,
      req.params.id,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminKpi;
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(kpiIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare("SELECT id FROM kpis WHERE id = ? AND school_id = ?")
      .get(req.params.id, schoolId) as { id: string } | undefined;
    if (!existing) return next(new AppError("KPI not found", 404));
    db.prepare("DELETE FROM kpis WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
