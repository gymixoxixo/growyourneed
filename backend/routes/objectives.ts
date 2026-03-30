import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { objectiveSchema } from "../validations";

const COLS =
  "id, title, description, target_date, status, progress, owner_id, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM objectives WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Objective not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(objectiveSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, description, target_date, status, progress } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO objectives (id, title, description, target_date, status, progress, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      title,
      description || null,
      target_date || null,
      status || "active",
      progress || 0,
      req.user.school_id,
    );
    const objective = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: objective });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(objectiveSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM objectives WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Objective not found", 404));
    const { title, description, target_date, status, progress } = req.body;
    db.prepare(
      "UPDATE objectives SET title = ?, description = ?, target_date = ?, status = ?, progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      title,
      description || null,
      target_date || null,
      status || "active",
      progress || 0,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM objectives WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Objective not found", 404));
    db.prepare("DELETE FROM objectives WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Objective deleted" });
  }),
);

export default router;
