import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminMilestone,
  AdminMilestoneCreatePayload,
  AdminMilestoneStatus,
  AdminMilestoneUpdatePayload,
} from "../../shared/admin-strategic-goals";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  milestoneCreateSchema,
  milestoneIdSchema,
  milestoneListSchema,
  milestoneUpdateSchema,
} from "../validations";

const COLS =
  "id, objective_id, title, description, due_date, status, school_id, created_at, updated_at";

type MilestoneUpdateBody = Omit<AdminMilestoneUpdatePayload, "id">;
type ObjectiveRow = { id: string };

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

function assertObjectiveInSchool(
  objectiveId: string | null | undefined,
  schoolId: string,
) {
  if (!objectiveId) return;
  const objective = db
    .prepare("SELECT id FROM objectives WHERE id = ? AND school_id = ?")
    .get(objectiveId, schoolId) as ObjectiveRow | undefined;
  if (!objective) {
    throw new AppError("Objective not found", 404);
  }
}

router.get(
  "/",
  validate(milestoneListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminMilestoneStatus)
        : undefined;
    const objective_id =
      typeof req.query.objective_id === "string"
        ? req.query.objective_id
        : undefined;
    assertObjectiveInSchool(objective_id, schoolId);
    let query = `SELECT ${COLS} FROM milestones WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (objective_id) {
      query += " AND objective_id = ?";
      params.push(objective_id);
    }
    query += " ORDER BY due_date ASC";
    const data = db.prepare(query).all(...params) as AdminMilestone[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(milestoneIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminMilestone | undefined;
    if (!data) return next(new AppError("Milestone not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(milestoneCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminMilestoneCreatePayload;
    assertObjectiveInSchool(payload.objective_id, schoolId);
    const id = uuidv4();
    db.prepare(
      "INSERT INTO milestones (id, title, description, due_date, status, objective_id, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      payload.title.trim(),
      textOrNull(payload.description),
      textOrNull(payload.due_date),
      payload.status ?? "pending",
      payload.objective_id ?? null,
      schoolId,
    );
    const milestone = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(id, schoolId) as AdminMilestone;
    res.status(201).json({ status: "success", data: milestone });
  }),
);

router.put(
  "/:id",
  validate(milestoneUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminMilestone | undefined;
    if (!existing) return next(new AppError("Milestone not found", 404));
    const payload = req.body as MilestoneUpdateBody;
    assertObjectiveInSchool(payload.objective_id, schoolId);
    db.prepare(
      `UPDATE milestones
       SET title = ?,
           description = ?,
           due_date = ?,
           status = ?,
           objective_id = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      payload.title !== undefined ? payload.title.trim() : existing.title,
      hasField(payload, "description")
        ? textOrNull(payload.description)
        : existing.description,
      hasField(payload, "due_date")
        ? textOrNull(payload.due_date)
        : existing.due_date,
      payload.status ?? existing.status,
      hasField(payload, "objective_id")
        ? (payload.objective_id ?? null)
        : existing.objective_id,
      req.params.id,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminMilestone;
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(milestoneIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare("SELECT id FROM milestones WHERE id = ? AND school_id = ?")
      .get(req.params.id, schoolId) as { id: string } | undefined;
    if (!existing) return next(new AppError("Milestone not found", 404));
    db.prepare("DELETE FROM milestones WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
