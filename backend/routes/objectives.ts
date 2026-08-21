import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminObjective,
  AdminObjectiveCreatePayload,
  AdminObjectiveStatus,
  AdminObjectiveUpdatePayload,
} from "../../shared/admin-strategic-goals";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  objectiveCreateSchema,
  objectiveIdSchema,
  objectiveListSchema,
  objectiveUpdateSchema,
} from "../validations";

const COLS =
  "id, title, description, target_date, status, progress, owner_id, school_id, created_at, updated_at";

type ObjectiveUpdateBody = Omit<AdminObjectiveUpdatePayload, "id">;
type OwnerRow = { id: string };
type NumericValue = number | string;
type DbObjective = Omit<AdminObjective, "progress"> & {
  progress: NumericValue;
};

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function textOrNull(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function hasField<T extends object, K extends keyof T>(value: T, key: K) {
  return Object.hasOwn(value, key);
}

function toNumber(value: NumericValue): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeObjective(row: DbObjective): AdminObjective {
  return {
    ...row,
    progress: toNumber(row.progress),
  };
}

function normalizeOptionalObjective(row: DbObjective | undefined): AdminObjective | undefined {
  return row ? normalizeObjective(row) : undefined;
}

async function getObjective(id: string, schoolId: string): Promise<AdminObjective | undefined> {
  return normalizeOptionalObjective(
    await qGet<DbObjective>(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`, [
      id,
      schoolId,
    ]),
  );
}

async function assertOwnerInSchool(ownerId: string | null | undefined, schoolId: string) {
  if (!ownerId) return;
  const owner = await qGet<OwnerRow>("SELECT id FROM users WHERE id = ? AND school_id = ?", [
    ownerId,
    schoolId,
  ]);
  if (!owner) {
    throw new AppError("Objective owner not found", 404);
  }
}

router.get(
  "/",
  validate(objectiveListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string" ? (req.query.status as AdminObjectiveStatus) : undefined;
    let query = `SELECT ${COLS} FROM objectives WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const rows = await qAll<DbObjective>(query, params);
    const data = rows.map(normalizeObjective);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(objectiveIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = await getObjective(req.params.id, schoolId);
    if (!data) return next(new AppError("Objective not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(objectiveCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminObjectiveCreatePayload;
    await assertOwnerInSchool(payload.owner_id, schoolId);
    const id = uuidv4();
    await qRun(
      "INSERT INTO objectives (id, title, description, target_date, status, progress, owner_id, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        payload.title.trim(),
        textOrNull(payload.description),
        textOrNull(payload.target_date),
        payload.status ?? "active",
        payload.progress ?? 0,
        payload.owner_id ?? null,
        schoolId,
      ],
    );
    const objective = await getObjective(id, schoolId);
    if (!objective) {
      throw new AppError("Created objective could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: objective });
  }),
);

router.put(
  "/:id",
  validate(objectiveUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await getObjective(req.params.id, schoolId);
    if (!existing) return next(new AppError("Objective not found", 404));
    const payload = req.body as ObjectiveUpdateBody;
    await assertOwnerInSchool(payload.owner_id, schoolId);
    await qRun(
      `UPDATE objectives
       SET title = ?,
           description = ?,
           target_date = ?,
           status = ?,
           progress = ?,
           owner_id = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        payload.title !== undefined ? payload.title.trim() : existing.title,
        hasField(payload, "description") ? textOrNull(payload.description) : existing.description,
        hasField(payload, "target_date") ? textOrNull(payload.target_date) : existing.target_date,
        payload.status ?? existing.status,
        payload.progress ?? existing.progress,
        hasField(payload, "owner_id") ? (payload.owner_id ?? null) : existing.owner_id,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getObjective(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated objective could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(objectiveIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<OwnerRow>(
      "SELECT id FROM objectives WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) return next(new AppError("Objective not found", 404));
    await qRun("DELETE FROM objectives WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
