import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { assetAssignSchema, assetSchema } from "../validations";

const COLS =
  "id, name, asset_tag, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_expiry, condition, assigned_to, assigned_to_name, location, status, notes, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all assets
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const condition =
      typeof req.query.condition === "string" ? req.query.condition : undefined;
    let sql = `SELECT ${COLS} FROM assets WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    if (condition) {
      sql += " AND condition = ?";
      params.push(condition);
    }
    sql += " ORDER BY created_at DESC";
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

// Stats (must be before /:id to avoid matching 'stats' as id)
router.get(
  "/stats/summary",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const total = db
      .prepare("SELECT COUNT(*) as cnt FROM assets WHERE school_id = ?")
      .get(req.user.school_id);
    const assigned = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM assets WHERE school_id = ? AND status='assigned'",
      )
      .get(req.user.school_id);
    const totalValue = db
      .prepare(
        "SELECT COALESCE(SUM(purchase_cost),0) as total FROM assets WHERE school_id = ?",
      )
      .get(req.user.school_id);
    const byCategory = db
      .prepare(
        "SELECT category, COUNT(*) as count FROM assets WHERE school_id = ? GROUP BY category",
      )
      .all(req.user.school_id);
    res.json({
      status: "success",
      data: {
        total: total.cnt,
        assigned: assigned.cnt,
        total_value: totalValue.total,
        by_category: byCategory,
      },
    });
  }),
);

// GET single
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(`SELECT ${COLS} FROM assets WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!row)
      return res
        .status(404)
        .json({ status: "error", message: "Asset not found" });
    res.json({ status: "success", data: row });
  }),
);

// POST create
router.post(
  "/",
  restrictTo("admin"),
  validate(assetSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      asset_tag,
      category,
      brand,
      model,
      serial_number,
      purchase_date,
      purchase_cost,
      warranty_expiry,
      condition,
      assigned_to,
      assigned_to_name,
      location,
      notes,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO assets (id, name, asset_tag, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_expiry, condition, assigned_to, assigned_to_name, location, notes, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      name,
      asset_tag || null,
      category,
      brand || null,
      model || null,
      serial_number || null,
      purchase_date || null,
      purchase_cost || null,
      warranty_expiry || null,
      condition || "good",
      assigned_to || null,
      assigned_to_name || null,
      location || null,
      notes || null,
      assigned_to ? "assigned" : "available",
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT update
router.put(
  "/:id",
  restrictTo("admin"),
  validate(assetSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      asset_tag,
      category,
      brand,
      model,
      serial_number,
      purchase_date,
      purchase_cost,
      warranty_expiry,
      condition,
      assigned_to,
      assigned_to_name,
      location,
      status,
      notes,
    } = req.body;
    db.prepare(
      `UPDATE assets SET name=COALESCE(?,name), asset_tag=COALESCE(?,asset_tag), category=COALESCE(?,category), brand=COALESCE(?,brand), model=COALESCE(?,model), serial_number=COALESCE(?,serial_number), purchase_date=COALESCE(?,purchase_date), purchase_cost=COALESCE(?,purchase_cost), warranty_expiry=COALESCE(?,warranty_expiry), condition=COALESCE(?,condition), assigned_to=COALESCE(?,assigned_to), assigned_to_name=COALESCE(?,assigned_to_name), location=COALESCE(?,location), status=COALESCE(?,status), notes=COALESCE(?,notes), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      name,
      asset_tag,
      category,
      brand,
      model,
      serial_number,
      purchase_date,
      purchase_cost,
      warranty_expiry,
      condition,
      assigned_to,
      assigned_to_name,
      location,
      status,
      notes,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// POST assign
router.post(
  "/:id/assign",
  restrictTo("admin"),
  validate(assetAssignSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { assigned_to, assigned_to_name, location } = req.body;
    db.prepare(
      `UPDATE assets SET assigned_to=?, assigned_to_name=?, location=COALESCE(?,location), status='assigned', updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      assigned_to,
      assigned_to_name,
      location,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// POST unassign
router.post(
  "/:id/unassign",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare(
      `UPDATE assets SET assigned_to=NULL, assigned_to_name=NULL, status='available', updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare("DELETE FROM assets WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
