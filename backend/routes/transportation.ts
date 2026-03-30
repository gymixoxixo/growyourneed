import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { transportationSchema } from "../validations";

const COLS =
  "id, route_name, driver_name, vehicle_number, capacity, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM transportation WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY route_name ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM transportation WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Transportation route not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(transportationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { route_name, driver_name, vehicle_number, capacity, status } =
      req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO transportation (id, route_name, driver_name, vehicle_number, capacity, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      route_name,
      driver_name || null,
      vehicle_number || null,
      capacity || 0,
      status || "active",
      req.user.school_id,
    );
    const record = db
      .prepare(`SELECT ${COLS} FROM transportation WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(transportationSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM transportation WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing)
      return next(new AppError("Transportation route not found", 404));
    const { route_name, driver_name, vehicle_number, capacity, status } =
      req.body;
    db.prepare(
      "UPDATE transportation SET route_name = ?, driver_name = ?, vehicle_number = ?, capacity = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      route_name,
      driver_name || null,
      vehicle_number || null,
      capacity || 0,
      status || "active",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM transportation WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM transportation WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing)
      return next(new AppError("Transportation route not found", 404));
    db.prepare("DELETE FROM transportation WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Transportation route deleted" });
  }),
);

export default router;
