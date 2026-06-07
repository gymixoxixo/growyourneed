import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminInventoryCreatePayload,
  AdminInventoryItem,
  AdminInventoryStatus,
  AdminInventoryUpdatePayload,
} from "../../shared/admin-physical-ops";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  inventoryCreateSchema,
  inventoryIdSchema,
  inventoryListSchema,
  inventoryUpdateSchema,
} from "../validations";

const COLS =
  "id, item_name, category, quantity, minimum_quantity, unit, location, status, school_id, created_at, updated_at";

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

function deriveInventoryStatus(
  quantity: number,
  minimumQuantity: number,
): AdminInventoryStatus {
  if (quantity <= minimumQuantity) {
    return quantity === 0 ? "out-of-stock" : "low-stock";
  }
  return "in-stock";
}

function getInventoryItem(id: string, schoolId: string) {
  return db
    .prepare(`SELECT ${COLS} FROM inventory WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as AdminInventoryItem | undefined;
}

router.get(
  "/",
  validate(inventoryListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status : "";
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    let query = `SELECT ${COLS} FROM inventory WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];

    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (item_name LIKE ? OR COALESCE(category, '') LIKE ?)";
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern);
    }

    query += " ORDER BY item_name ASC";
    const data = db.prepare(query).all(...params) as AdminInventoryItem[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(inventoryIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getInventoryItem(req.params.id, schoolId);
    if (!data) throw new AppError("Inventory item not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(inventoryCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      item_name,
      category,
      quantity,
      minimum_quantity,
      unit,
      location,
      status,
    } = req.body as AdminInventoryCreatePayload;

    const id = uuidv4();
    const nextQuantity = quantity ?? 0;
    const nextMinimumQuantity = minimum_quantity ?? 0;
    const nextStatus =
      status ?? deriveInventoryStatus(nextQuantity, nextMinimumQuantity);

    db.prepare(
      `INSERT INTO inventory (
         id, item_name, category, quantity, minimum_quantity, unit, location,
         status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      item_name.trim(),
      normalizeOptionalText(category) ?? null,
      nextQuantity,
      nextMinimumQuantity,
      normalizeOptionalText(unit) ?? null,
      normalizeOptionalText(location) ?? null,
      nextStatus,
      schoolId,
    );

    const item = getInventoryItem(id, schoolId);
    if (!item) throw new AppError("Inventory item could not be loaded", 500);
    res.status(201).json({ status: "success", data: item });
  }),
);

router.put(
  "/:id",
  validate(inventoryUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInventoryItem(req.params.id, schoolId);
    if (!existing) throw new AppError("Inventory item not found", 404);

    const {
      item_name,
      category,
      quantity,
      minimum_quantity,
      unit,
      location,
      status,
    } = req.body as Omit<AdminInventoryUpdatePayload, "id">;

    const nextQuantity = quantity ?? existing.quantity;
    const nextMinimumQuantity =
      minimum_quantity ?? existing.minimum_quantity;
    const stockChanged =
      quantity !== undefined || minimum_quantity !== undefined;
    const nextStatus =
      status ??
      (stockChanged
        ? deriveInventoryStatus(nextQuantity, nextMinimumQuantity)
        : existing.status);

    db.prepare(
      `UPDATE inventory SET
         item_name = ?,
         category = ?,
         quantity = ?,
         minimum_quantity = ?,
         unit = ?,
         location = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextRequiredText(item_name, existing.item_name),
      nextOptionalText(category, existing.category),
      nextQuantity,
      nextMinimumQuantity,
      nextOptionalText(unit, existing.unit),
      nextOptionalText(location, existing.location),
      nextStatus,
      req.params.id,
      schoolId,
    );

    const data = getInventoryItem(req.params.id, schoolId);
    if (!data) throw new AppError("Inventory item could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(inventoryIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInventoryItem(req.params.id, schoolId);
    if (!existing) throw new AppError("Inventory item not found", 404);

    db.prepare("DELETE FROM inventory WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
