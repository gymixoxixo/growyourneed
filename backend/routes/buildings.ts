import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminBuilding,
  AdminBuildingCreatePayload,
  AdminBuildingUpdatePayload,
} from "../../shared/admin-physical-ops";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  buildingCreateSchema,
  buildingIdSchema,
  buildingListSchema,
  buildingUpdateSchema,
} from "../validations";

const COLS =
  "id, name, code, address, floors, year_built, area_sqft, building_type, status, contact_name, contact_phone, contact_email, description, school_id, created_at, updated_at";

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

function getBuilding(id: string, schoolId: string) {
  return db
    .prepare(`SELECT ${COLS} FROM buildings WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as AdminBuilding | undefined;
}

router.get(
  "/",
  validate(buildingListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const buildingType =
      typeof req.query.building_type === "string"
        ? req.query.building_type
        : "";
    const status =
      typeof req.query.status === "string" ? req.query.status : "";

    let query = `SELECT ${COLS} FROM buildings WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];

    if (buildingType) {
      query += " AND building_type = ?";
      params.push(buildingType);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }

    query += " ORDER BY name ASC";
    const data = db.prepare(query).all(...params) as AdminBuilding[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(buildingIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getBuilding(req.params.id, schoolId);
    if (!data) throw new AppError("Building not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(buildingCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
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
    } = req.body as AdminBuildingCreatePayload;
    const id = uuidv4();

    db.prepare(
      `INSERT INTO buildings (
         id, name, code, address, floors, year_built, area_sqft,
         building_type, status, contact_name, contact_phone, contact_email,
         description, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name.trim(),
      normalizeOptionalText(code) ?? null,
      normalizeOptionalText(address) ?? null,
      floors ?? 1,
      year_built ?? null,
      area_sqft ?? null,
      building_type ?? "academic",
      status ?? "active",
      normalizeOptionalText(contact_name) ?? null,
      normalizeOptionalText(contact_phone) ?? null,
      normalizeOptionalText(contact_email) ?? null,
      normalizeOptionalText(description) ?? null,
      schoolId,
    );

    const building = getBuilding(id, schoolId);
    if (!building) throw new AppError("Building could not be loaded", 500);
    res.status(201).json({ status: "success", data: building });
  }),
);

router.put(
  "/:id",
  validate(buildingUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getBuilding(req.params.id, schoolId);
    if (!existing) throw new AppError("Building not found", 404);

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
    } = req.body as Omit<AdminBuildingUpdatePayload, "id">;

    db.prepare(
      `UPDATE buildings SET
         name = ?,
         code = ?,
         address = ?,
         floors = ?,
         year_built = ?,
         area_sqft = ?,
         building_type = ?,
         status = ?,
         contact_name = ?,
         contact_phone = ?,
         contact_email = ?,
         description = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextRequiredText(name, existing.name),
      nextOptionalText(code, existing.code),
      nextOptionalText(address, existing.address),
      floors ?? existing.floors,
      year_built ?? existing.year_built,
      area_sqft ?? existing.area_sqft,
      building_type ?? existing.building_type,
      status ?? existing.status,
      nextOptionalText(contact_name, existing.contact_name),
      nextOptionalText(contact_phone, existing.contact_phone),
      nextOptionalText(contact_email, existing.contact_email),
      nextOptionalText(description, existing.description),
      req.params.id,
      schoolId,
    );

    const data = getBuilding(req.params.id, schoolId);
    if (!data) throw new AppError("Building could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(buildingIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getBuilding(req.params.id, schoolId);
    if (!existing) throw new AppError("Building not found", 404);

    db.prepare("DELETE FROM buildings WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
