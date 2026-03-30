import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { facilitySchema } from "../validations";

const COLS =
  "id, name, type, capacity, location, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const type =
      typeof req.query.type === "string" ? req.query.type : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM facilities WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (type) {
      query += " AND type = ?";
      params.push(type);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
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
      .prepare(`SELECT ${COLS} FROM facilities WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Facility not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(facilitySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, type, capacity, location, status } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO facilities (id, name, type, capacity, location, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      name,
      type || null,
      capacity || 0,
      location || null,
      status || "available",
      req.user.school_id,
    );
    const facility = db
      .prepare(`SELECT ${COLS} FROM facilities WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: facility });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(facilitySchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM facilities WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Facility not found", 404));
    const { name, type, capacity, location, status } = req.body;
    db.prepare(
      "UPDATE facilities SET name = ?, type = ?, capacity = ?, location = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      name,
      type || null,
      capacity || 0,
      location || null,
      status || "available",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM facilities WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM facilities WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Facility not found", 404));
    db.prepare("DELETE FROM facilities WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Facility deleted" });
  }),
);

export default router;
