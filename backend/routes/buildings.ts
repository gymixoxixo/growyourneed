import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { buildingSchema } from "../validations";

const COLS =
  "id, name, code, address, floors, year_built, area_sqft, building_type, status, contact_name, contact_phone, contact_email, description, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const building_type =
      typeof req.query.building_type === "string"
        ? req.query.building_type
        : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM buildings WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (building_type) {
      query += " AND building_type = ?";
      params.push(building_type);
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
      .prepare(`SELECT ${COLS} FROM buildings WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Building not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(buildingSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      code,
      address,
      floors,
      year_built,
      area_sqft,
      building_type,
      status,
      contact_name,
      contact_phone,
      contact_email,
      description,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO buildings (id, name, code, address, floors, year_built, area_sqft, building_type, status, contact_name, contact_phone, contact_email, description, school_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      code || null,
      address || null,
      floors || 1,
      year_built || null,
      area_sqft || null,
      building_type || "academic",
      status || "active",
      contact_name || null,
      contact_phone || null,
      contact_email || null,
      description || null,
      req.user.school_id,
    );
    const building = db
      .prepare(`SELECT ${COLS} FROM buildings WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: building });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(buildingSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM buildings WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Building not found", 404));
    const {
      name,
      code,
      address,
      floors,
      year_built,
      area_sqft,
      building_type,
      status,
      contact_name,
      contact_phone,
      contact_email,
      description,
    } = req.body;
    db.prepare(
      `UPDATE buildings SET name = ?, code = ?, address = ?, floors = ?, year_built = ?, area_sqft = ?, building_type = ?, status = ?, contact_name = ?, contact_phone = ?, contact_email = ?, description = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND school_id = ?`,
    ).run(
      name,
      code || null,
      address || null,
      floors || 1,
      year_built || null,
      area_sqft || null,
      building_type || "academic",
      status || "active",
      contact_name || null,
      contact_phone || null,
      contact_email || null,
      description || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM buildings WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM buildings WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Building not found", 404));
    db.prepare("DELETE FROM buildings WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Building deleted" });
  }),
);

export default router;
