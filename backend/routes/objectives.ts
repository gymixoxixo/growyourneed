import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminObjective,
  AdminObjectiveCreatePayload,
  AdminObjectiveStatus,
  AdminObjectiveUpdatePayload,
} from "../../shared/admin-strategic-goals";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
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
  return Object.prototype.hasOwnProperty.call(value, key);
}

function assertOwnerInSchool(
  ownerId: string | null | undefined,
  schoolId: string,
) {
  if (!ownerId) return;
  const owner = db
    .prepare("SELECT id FROM users WHERE id = ? AND school_id = ?")
    .get(ownerId, schoolId) as OwnerRow | undefined;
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
      typeof req.query.status === "string"
        ? (req.query.status as AdminObjectiveStatus)
        : undefined;
    let query = `SELECT ${COLS} FROM objectives WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params) as AdminObjective[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(objectiveIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminObjective | undefined;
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
    assertOwnerInSchool(payload.owner_id, schoolId);
    const id = uuidv4();
    db.prepare(
      "INSERT INTO objectives (id, title, description, target_date, status, progress, owner_id, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      payload.title.trim(),
      textOrNull(payload.description),
      textOrNull(payload.target_date),
      payload.status ?? "active",
      payload.progress ?? 0,
      payload.owner_id ?? null,
      schoolId,
    );
    const objective = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(id, schoolId) as AdminObjective;
    res.status(201).json({ status: "success", data: objective });
  }),
);

router.put(
  "/:id",
  validate(objectiveUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminObjective | undefined;
    if (!existing) return next(new AppError("Objective not found", 404));
    const payload = req.body as ObjectiveUpdateBody;
    assertOwnerInSchool(payload.owner_id, schoolId);
    db.prepare(
      `UPDATE objectives
       SET title = ?,
           description = ?,
           target_date = ?,
           status = ?,
           progress = ?,
           owner_id = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      payload.title !== undefined ? payload.title.trim() : existing.title,
      hasField(payload, "description")
        ? textOrNull(payload.description)
        : existing.description,
      hasField(payload, "target_date")
        ? textOrNull(payload.target_date)
        : existing.target_date,
      payload.status ?? existing.status,
      payload.progress ?? existing.progress,
      hasField(payload, "owner_id")
        ? (payload.owner_id ?? null)
        : existing.owner_id,
      req.params.id,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM objectives WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminObjective;
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(objectiveIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare("SELECT id FROM objectives WHERE id = ? AND school_id = ?")
      .get(req.params.id, schoolId) as { id: string } | undefined;
    if (!existing) return next(new AppError("Objective not found", 404));
    db.prepare("DELETE FROM objectives WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
