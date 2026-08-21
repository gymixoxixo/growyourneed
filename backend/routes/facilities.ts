import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminFacility,
  AdminFacilityCreatePayload,
  AdminFacilityUpdatePayload,
} from "../../shared/admin-physical-ops";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  facilityCreateSchema,
  facilityIdSchema,
  facilityListSchema,
  facilityUpdateSchema,
} from "../validations";

const COLS = "id, name, type, capacity, location, status, school_id, created_at, updated_at";

type NumericValue = number | string;

interface DbAdminFacility extends Omit<AdminFacility, "capacity"> {
  capacity: NumericValue | null;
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

function toNullableNumber(value: NumericValue | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeFacility(row: DbAdminFacility): AdminFacility {
  return {
    ...row,
    capacity: toNullableNumber(row.capacity),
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

async function getFacility(id: string, schoolId: string): Promise<AdminFacility | undefined> {
  const row = await qGet<DbAdminFacility>(
    `SELECT ${COLS} FROM facilities WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeFacility(row) : undefined;
}

router.get(
  "/",
  validate(facilityListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const type = typeof req.query.type === "string" ? req.query.type.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";

    let query = `SELECT ${COLS} FROM facilities WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];

    if (type) {
      query += " AND type = ?";
      params.push(type);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }

    query += " ORDER BY name ASC";
    const data = (await qAll<DbAdminFacility>(query, params)).map(normalizeFacility);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(facilityIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getFacility(req.params.id, schoolId);
    if (!data) throw new AppError("Facility not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(facilityCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, type, capacity, location, status } = req.body as AdminFacilityCreatePayload;
    const id = uuidv4();

    await qRun(
      `INSERT INTO facilities (
         id, name, type, capacity, location, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        name.trim(),
        normalizeOptionalText(type) ?? null,
        capacity ?? 0,
        normalizeOptionalText(location) ?? null,
        status ?? "available",
        schoolId,
      ],
    );

    const facility = await getFacility(id, schoolId);
    if (!facility) throw new AppError("Facility could not be loaded", 500);
    res.status(201).json({ status: "success", data: facility });
  }),
);

router.put(
  "/:id",
  validate(facilityUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getFacility(req.params.id, schoolId);
    if (!existing) throw new AppError("Facility not found", 404);

    const { name, type, capacity, location, status } = req.body as Omit<
      AdminFacilityUpdatePayload,
      "id"
    >;

    await qRun(
      `UPDATE facilities SET
         name = ?,
         type = ?,
         capacity = ?,
         location = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextRequiredText(name, existing.name),
        nextOptionalText(type, existing.type),
        capacity ?? existing.capacity,
        nextOptionalText(location, existing.location),
        status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getFacility(req.params.id, schoolId);
    if (!data) throw new AppError("Facility could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(facilityIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getFacility(req.params.id, schoolId);
    if (!existing) throw new AppError("Facility not found", 404);

    await qRun("DELETE FROM facilities WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
