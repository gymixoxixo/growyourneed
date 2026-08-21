import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminMilestone,
  AdminMilestoneCreatePayload,
  AdminMilestoneStatus,
  AdminMilestoneUpdatePayload,
} from "../../shared/admin-strategic-goals";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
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
  return Object.hasOwn(value, key);
}

async function getMilestone(id: string, schoolId: string): Promise<AdminMilestone | undefined> {
  return qGet<AdminMilestone>(`SELECT ${COLS} FROM milestones WHERE id = ? AND school_id = ?`, [
    id,
    schoolId,
  ]);
}

async function assertObjectiveInSchool(objectiveId: string | null | undefined, schoolId: string) {
  if (!objectiveId) return;
  const objective = await qGet<ObjectiveRow>(
    "SELECT id FROM objectives WHERE id = ? AND school_id = ?",
    [objectiveId, schoolId],
  );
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
      typeof req.query.status === "string" ? (req.query.status as AdminMilestoneStatus) : undefined;
    const objective_id =
      typeof req.query.objective_id === "string" ? req.query.objective_id : undefined;
    await assertObjectiveInSchool(objective_id, schoolId);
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
    const data = await qAll<AdminMilestone>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(milestoneIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = await getMilestone(req.params.id, schoolId);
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
    await assertObjectiveInSchool(payload.objective_id, schoolId);
    const id = uuidv4();
    await qRun(
      "INSERT INTO milestones (id, title, description, due_date, status, objective_id, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        payload.title.trim(),
        textOrNull(payload.description),
        textOrNull(payload.due_date),
        payload.status ?? "pending",
        payload.objective_id ?? null,
        schoolId,
      ],
    );
    const milestone = await getMilestone(id, schoolId);
    if (!milestone) {
      throw new AppError("Created milestone could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: milestone });
  }),
);

router.put(
  "/:id",
  validate(milestoneUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await getMilestone(req.params.id, schoolId);
    if (!existing) return next(new AppError("Milestone not found", 404));
    const payload = req.body as MilestoneUpdateBody;
    await assertObjectiveInSchool(payload.objective_id, schoolId);
    await qRun(
      `UPDATE milestones
       SET title = ?,
           description = ?,
           due_date = ?,
           status = ?,
           objective_id = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        payload.title !== undefined ? payload.title.trim() : existing.title,
        hasField(payload, "description") ? textOrNull(payload.description) : existing.description,
        hasField(payload, "due_date") ? textOrNull(payload.due_date) : existing.due_date,
        payload.status ?? existing.status,
        hasField(payload, "objective_id") ? (payload.objective_id ?? null) : existing.objective_id,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getMilestone(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated milestone could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(milestoneIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<ObjectiveRow>(
      "SELECT id FROM milestones WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) return next(new AppError("Milestone not found", 404));
    await qRun("DELETE FROM milestones WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
