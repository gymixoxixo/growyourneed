import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { kpiSchema } from "../validations";

const COLS =
  "id, name, value, target, unit, category, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    let query = `SELECT ${COLS} FROM kpis WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    query += " ORDER BY name ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("KPI not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(kpiSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, value, target, unit, category } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO kpis (id, name, value, target, unit, category, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      name,
      value || 0,
      target || 0,
      unit || null,
      category || null,
      req.user.school_id,
    );
    const kpi = db.prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`).get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: kpi });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(kpiSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM kpis WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("KPI not found", 404));
    const { name, value, target, unit, category } = req.body;
    db.prepare(
      "UPDATE kpis SET name = ?, value = ?, target = ?, unit = ?, category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      name,
      value || 0,
      target || 0,
      unit || null,
      category || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM kpis WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM kpis WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("KPI not found", 404));
    db.prepare("DELETE FROM kpis WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "KPI deleted" });
  }),
);

export default router;
