import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAsset,
  AdminAssetAssignPayload,
  AdminAssetCategoryCount,
  AdminAssetCreatePayload,
  AdminAssetStats,
  AdminAssetUpdatePayload,
} from "../../shared/admin-assets";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  assetAssignSchema,
  assetIdSchema,
  assetListSchema,
  assetSchema,
  assetStatsSchema,
  assetUpdateSchema,
} from "../validations";

const ASSET_COLUMNS =
  "id, name, asset_tag, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_expiry, condition, assigned_to, assigned_to_name, location, status, notes, school_id, created_at, updated_at";

interface CountRow {
  count: number;
}

interface TotalValueRow {
  total: number;
}

interface UserNameRow {
  name: string | null;
}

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

function nullableDate(value: string | undefined) {
  return normalizeOptionalText(value);
}

function getAsset(id: string, schoolId: string) {
  return db
    .prepare(`SELECT ${ASSET_COLUMNS} FROM assets WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as AdminAsset | undefined;
}

function ensureSameSchoolUser(userId: string, schoolId: string) {
  const user = db
    .prepare("SELECT name FROM users WHERE id = ? AND school_id = ?")
    .get(userId, schoolId) as UserNameRow | undefined;

  if (!user) {
    throw new AppError("Asset assignee not found for this school", 404);
  }

  return user;
}

function countAssets(schoolId: string, status?: string) {
  if (status) {
    return (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM assets WHERE school_id = ? AND status = ?",
        )
        .get(schoolId, status) as CountRow
    ).count;
  }

  return (
    db
      .prepare("SELECT COUNT(*) as count FROM assets WHERE school_id = ?")
      .get(schoolId) as CountRow
  ).count;
}

router.get(
  "/",
  validate(assetListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const category =
      typeof req.query.category === "string" ? req.query.category : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const condition =
      typeof req.query.condition === "string" ? req.query.condition : "";
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    let sql = `SELECT ${ASSET_COLUMNS} FROM assets WHERE school_id = ?`;
    const params: string[] = [schoolId];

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
    if (search) {
      sql +=
        " AND (name LIKE ? OR COALESCE(asset_tag, '') LIKE ? OR COALESCE(serial_number, '') LIKE ? OR COALESCE(location, '') LIKE ?)";
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    sql += " ORDER BY created_at DESC";
    const data = db.prepare(sql).all(...params) as AdminAsset[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/stats/summary",
  validate(assetStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const totalValue = db
      .prepare(
        "SELECT COALESCE(SUM(purchase_cost), 0) as total FROM assets WHERE school_id = ?",
      )
      .get(schoolId) as TotalValueRow;
    const byCategory = db
      .prepare(
        "SELECT category, COUNT(*) as count FROM assets WHERE school_id = ? GROUP BY category ORDER BY category ASC",
      )
      .all(schoolId) as AdminAssetCategoryCount[];

    const data: AdminAssetStats = {
      total: countAssets(schoolId),
      assigned: countAssets(schoolId, "assigned"),
      available: countAssets(schoolId, "available"),
      maintenance: countAssets(schoolId, "maintenance"),
      retired: countAssets(schoolId, "retired"),
      lost: countAssets(schoolId, "lost"),
      total_value: totalValue.total,
      by_category: byCategory,
    };

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(assetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(assetSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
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
      location,
      status,
      notes,
    } = req.body as AdminAssetCreatePayload;

    const id = uuidv4();
    db.prepare(
      `INSERT INTO assets (
         id, name, asset_tag, category, brand, model, serial_number,
         purchase_date, purchase_cost, warranty_expiry, condition, location,
         status, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name.trim(),
      normalizeOptionalText(asset_tag) ?? null,
      category,
      normalizeOptionalText(brand) ?? null,
      normalizeOptionalText(model) ?? null,
      normalizeOptionalText(serial_number) ?? null,
      nullableDate(purchase_date) ?? null,
      purchase_cost ?? null,
      nullableDate(warranty_expiry) ?? null,
      condition ?? "good",
      normalizeOptionalText(location) ?? null,
      status ?? "available",
      normalizeOptionalText(notes) ?? null,
      schoolId,
    );

    const asset = getAsset(id, schoolId);
    if (!asset) throw new AppError("Asset could not be loaded", 500);
    res.status(201).json({ status: "success", data: asset });
  }),
);

router.put(
  "/:id",
  validate(assetUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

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
      location,
      status,
      notes,
    } = req.body as Omit<AdminAssetUpdatePayload, "id">;

    db.prepare(
      `UPDATE assets SET
         name = ?,
         asset_tag = ?,
         category = ?,
         brand = ?,
         model = ?,
         serial_number = ?,
         purchase_date = ?,
         purchase_cost = ?,
         warranty_expiry = ?,
         condition = ?,
         location = ?,
         status = ?,
         notes = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextRequiredText(name, existing.name),
      nextOptionalText(asset_tag, existing.asset_tag),
      category ?? existing.category,
      nextOptionalText(brand, existing.brand),
      nextOptionalText(model, existing.model),
      nextOptionalText(serial_number, existing.serial_number),
      nextOptionalText(purchase_date, existing.purchase_date),
      purchase_cost ?? existing.purchase_cost,
      nextOptionalText(warranty_expiry, existing.warranty_expiry),
      condition ?? existing.condition,
      nextOptionalText(location, existing.location),
      status ?? existing.status,
      nextOptionalText(notes, existing.notes),
      req.params.id,
      schoolId,
    );

    const data = getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/assign",
  validate(assetAssignSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

    const { assigned_to, assigned_to_name, location } =
      req.body as Omit<AdminAssetAssignPayload, "id">;
    ensureSameSchoolUser(assigned_to, schoolId);

    db.prepare(
      `UPDATE assets SET
         assigned_to = ?,
         assigned_to_name = ?,
         location = ?,
         status = 'assigned',
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      assigned_to,
      assigned_to_name.trim(),
      nextOptionalText(location, existing.location),
      req.params.id,
      schoolId,
    );

    const data = getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/unassign",
  validate(assetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

    db.prepare(
      `UPDATE assets SET
         assigned_to = NULL,
         assigned_to_name = NULL,
         status = 'available',
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, schoolId);

    const data = getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(assetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

    db.prepare("DELETE FROM assets WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
