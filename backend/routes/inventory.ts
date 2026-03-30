import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { inventorySchema } from "../validations";

const COLS =
  "id, item_name, category, quantity, minimum_quantity, unit, location, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${COLS} FROM inventory WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND item_name LIKE ?";
      params.push(`%${search}%`);
    }
    query += " ORDER BY item_name ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM inventory WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Inventory item not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(inventorySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      item_name,
      category,
      quantity,
      minimum_quantity,
      unit,
      location,
      status,
    } = req.body;
    const id = uuidv4();
    const autoStatus =
      status ||
      ((quantity || 0) <= (minimum_quantity || 0)
        ? (quantity || 0) === 0
          ? "out-of-stock"
          : "low-stock"
        : "in-stock");
    db.prepare(
      "INSERT INTO inventory (id, item_name, category, quantity, minimum_quantity, unit, location, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      item_name,
      category || null,
      quantity || 0,
      minimum_quantity || 0,
      unit || null,
      location || null,
      autoStatus,
      req.user.school_id,
    );
    const item = db
      .prepare(`SELECT ${COLS} FROM inventory WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: item });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(inventorySchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM inventory WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Inventory item not found", 404));
    const {
      item_name,
      category,
      quantity,
      minimum_quantity,
      unit,
      location,
      status,
    } = req.body;
    const autoStatus =
      status ||
      ((quantity || 0) <= (minimum_quantity || 0)
        ? (quantity || 0) === 0
          ? "out-of-stock"
          : "low-stock"
        : "in-stock");
    db.prepare(
      "UPDATE inventory SET item_name = ?, category = ?, quantity = ?, minimum_quantity = ?, unit = ?, location = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      item_name,
      category || null,
      quantity || 0,
      minimum_quantity || 0,
      unit || null,
      location || null,
      autoStatus,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM inventory WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM inventory WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Inventory item not found", 404));
    db.prepare("DELETE FROM inventory WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Inventory item deleted" });
  }),
);

export default router;
