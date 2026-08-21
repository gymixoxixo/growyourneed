import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAsset,
  AdminAssetAssignPayload,
  AdminAssetCategoryCount,
  AdminAssetCreatePayload,
  AdminAssetStats,
  AdminAssetStatus,
  AdminAssetUpdatePayload,
} from "../../shared/admin-assets";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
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
  count: NumericValue;
}

interface TotalValueRow {
  total: NumericValue | null;
}

interface UserNameRow {
  name: string | null;
}

type NumericValue = number | string;

interface DbAdminAsset extends Omit<AdminAsset, "purchase_cost"> {
  purchase_cost: NumericValue | null;
}

interface DbAdminAssetCategoryCount extends Omit<AdminAssetCategoryCount, "count"> {
  count: NumericValue;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: NumericValue | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeAsset(row: DbAdminAsset): AdminAsset {
  return {
    ...row,
    purchase_cost: row.purchase_cost === null ? null : toNumber(row.purchase_cost),
  };
}

function normalizeCategoryCount(row: DbAdminAssetCategoryCount): AdminAssetCategoryCount {
  return {
    category: row.category,
    count: toNumber(row.count),
  };
}

function normalizeOptionalText(value: string | undefined): string | null | undefined {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null): string | null {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function nextRequiredText(value: string | undefined, fallback: string): string {
  return value === undefined ? fallback : value.trim();
}

function nullableDate(value: string | undefined): string | null | undefined {
  return normalizeOptionalText(value);
}

async function getAsset(id: string, schoolId: string): Promise<AdminAsset | undefined> {
  const row = await qGet<DbAdminAsset>(
    `SELECT ${ASSET_COLUMNS} FROM assets WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeAsset(row) : undefined;
}

async function ensureSameSchoolUser(userId: string, schoolId: string): Promise<UserNameRow> {
  const user = await qGet<UserNameRow>("SELECT name FROM users WHERE id = ? AND school_id = ?", [
    userId,
    schoolId,
  ]);

  if (!user) {
    throw new AppError("Asset assignee not found for this school", 404);
  }

  return user;
}

async function countAssets(schoolId: string, status?: AdminAssetStatus): Promise<number> {
  if (status) {
    const row = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM assets WHERE school_id = ? AND status = ?",
      [schoolId, status],
    );
    return toNumber(row?.count);
  }

  const row = await qGet<CountRow>("SELECT COUNT(*) as count FROM assets WHERE school_id = ?", [
    schoolId,
  ]);
  return toNumber(row?.count);
}

router.get(
  "/",
  validate(assetListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const category = typeof req.query.category === "string" ? req.query.category : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const condition = typeof req.query.condition === "string" ? req.query.condition : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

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
    const data = (await qAll<DbAdminAsset>(sql, params)).map(normalizeAsset);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/stats/summary",
  validate(assetStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const [totalValue, byCategory, total, assigned, available, maintenance, retired, lost] =
      await Promise.all([
        qGet<TotalValueRow>(
          "SELECT COALESCE(SUM(purchase_cost), 0) as total FROM assets WHERE school_id = ?",
          [schoolId],
        ),
        qAll<DbAdminAssetCategoryCount>(
          "SELECT category, COUNT(*) as count FROM assets WHERE school_id = ? GROUP BY category ORDER BY category ASC",
          [schoolId],
        ),
        countAssets(schoolId),
        countAssets(schoolId, "assigned"),
        countAssets(schoolId, "available"),
        countAssets(schoolId, "maintenance"),
        countAssets(schoolId, "retired"),
        countAssets(schoolId, "lost"),
      ]);

    const data: AdminAssetStats = {
      total,
      assigned,
      available,
      maintenance,
      retired,
      lost,
      total_value: toNumber(totalValue?.total),
      by_category: byCategory.map(normalizeCategoryCount),
    };

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(assetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getAsset(req.params.id, schoolId);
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
    await qRun(
      `INSERT INTO assets (
         id, name, asset_tag, category, brand, model, serial_number,
         purchase_date, purchase_cost, warranty_expiry, condition, location,
         status, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
      ],
    );

    const asset = await getAsset(id, schoolId);
    if (!asset) throw new AppError("Asset could not be loaded", 500);
    res.status(201).json({ status: "success", data: asset });
  }),
);

router.put(
  "/:id",
  validate(assetUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAsset(req.params.id, schoolId);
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

    await qRun(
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
      [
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
      ],
    );

    const data = await getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/assign",
  validate(assetAssignSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

    const { assigned_to, assigned_to_name, location } = req.body as Omit<
      AdminAssetAssignPayload,
      "id"
    >;
    await ensureSameSchoolUser(assigned_to, schoolId);

    await qRun(
      `UPDATE assets SET
         assigned_to = ?,
         assigned_to_name = ?,
         location = ?,
         status = 'assigned',
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        assigned_to,
        assigned_to_name.trim(),
        nextOptionalText(location, existing.location),
        req.params.id,
        schoolId,
      ],
    );

    const data = await getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/unassign",
  validate(assetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

    await qRun(
      `UPDATE assets SET
         assigned_to = NULL,
         assigned_to_name = NULL,
         status = 'available',
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );

    const data = await getAsset(req.params.id, schoolId);
    if (!data) throw new AppError("Asset could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(assetIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAsset(req.params.id, schoolId);
    if (!existing) throw new AppError("Asset not found", 404);

    await qRun("DELETE FROM assets WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
