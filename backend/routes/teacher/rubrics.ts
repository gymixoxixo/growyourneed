import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { knex, qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface RubricRow {
  id: string;
  title: string;
  name: string;
  description: string | null;
  teacher_id: string;
  is_shared: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface RubricCriterionRow {
  id: string;
  rubric_id: string;
  criterion: string;
  name: string;
  description: string;
  weight: number;
  max_points: number;
  levels_json: string;
  school_id: string;
}

interface RubricWithCriteria extends RubricRow {
  criteria: RubricCriterionRow[];
}

interface RubricCriterionPayload {
  criterion?: unknown;
  description?: unknown;
  levels_json?: unknown;
  max_points?: unknown;
  name?: unknown;
  weight?: unknown;
}

interface RubricPayload {
  criteria?: unknown;
  description?: unknown;
  is_shared?: unknown;
  name?: unknown;
  title?: unknown;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

const RUBRIC_COLUMNS = `id, title, title AS name, description, teacher_id, is_shared,
  school_id, created_at, updated_at`;

function requireRubricSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped rubric access required", 403);
  }
  return req.user.school_id;
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400);
  }
  return value.trim();
}

function optionalText(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return;
  if (value === null) return null;
  if (typeof value !== "string") throw new AppError(`${field} must be a string`, 400);
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalBoolean(value: unknown, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new AppError("is_shared must be a boolean", 400);
  return value ? 1 : 0;
}

function parseWeight(value: unknown): number {
  const parsed = value === undefined || value === null ? 1 : Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new AppError("criterion weight must be greater than 0", 400);
  }
  return parsed;
}

function normalizeLevelsJson(value: unknown): string {
  const raw = requiredText(value, "levels_json");
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("levels_json must be an array");
    return JSON.stringify(parsed);
  } catch {
    throw new AppError("levels_json must be valid JSON array text", 400);
  }
}

function parseCriteria(value: unknown): RubricCriterionPayload[] | undefined {
  if (value === undefined) return;
  if (!Array.isArray(value)) throw new AppError("criteria must be an array", 400);
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new AppError(`criteria[${index}] must be an object`, 400);
    }
    return item as RubricCriterionPayload;
  });
}

function normalizeCriterion(payload: RubricCriterionPayload, index: number) {
  const criterion = requiredText(payload.criterion ?? payload.name, `criteria[${index}].name`);
  const weight = parseWeight(payload.weight ?? payload.max_points);
  return {
    criterion,
    levels_json: normalizeLevelsJson(payload.levels_json),
    weight,
  };
}

function canReadRubric(req: AuthRequest, rubric: RubricRow): boolean {
  return req.user.role === "admin" || rubric.teacher_id === req.user.id || rubric.is_shared === 1;
}

function canMutateRubric(req: AuthRequest, rubric: RubricRow): boolean {
  return req.user.role === "admin" || rubric.teacher_id === req.user.id;
}

async function listRubrics(req: AuthRequest, schoolId: string): Promise<RubricRow[]> {
  if (req.user.role === "admin") {
    return qAll<RubricRow>(
      `SELECT ${RUBRIC_COLUMNS}
       FROM rubrics
       WHERE school_id = ?
       ORDER BY created_at DESC`,
      [schoolId],
    );
  }
  return qAll<RubricRow>(
    `SELECT ${RUBRIC_COLUMNS}
     FROM rubrics
     WHERE school_id = ?
       AND (teacher_id = ? OR is_shared = 1)
     ORDER BY created_at DESC`,
    [schoolId, req.user.id],
  );
}

async function getRubricRow(rubricId: string, schoolId: string): Promise<RubricRow> {
  const rubric = await qGet<RubricRow>(
    `SELECT ${RUBRIC_COLUMNS}
     FROM rubrics
     WHERE id = ?
       AND school_id = ?`,
    [rubricId, schoolId],
  );
  if (!rubric) throw new AppError("Rubric not found", 404);
  return rubric;
}

async function getRubricCriteria(
  rubricId: string,
  schoolId: string,
): Promise<RubricCriterionRow[]> {
  return qAll<RubricCriterionRow>(
    `SELECT id, rubric_id, criterion, criterion AS name, '' AS description,
            weight, weight AS max_points, levels_json, school_id
     FROM rubric_criteria
     WHERE rubric_id = ?
       AND school_id = ?
     ORDER BY criterion ASC, id ASC`,
    [rubricId, schoolId],
  );
}

async function getRubricWithCriteria(
  req: AuthRequest,
  rubricId: string,
  schoolId: string,
): Promise<RubricWithCriteria> {
  const rubric = await getRubricRow(rubricId, schoolId);
  if (!canReadRubric(req, rubric)) throw new AppError("Rubric not found", 404);
  const criteria = await getRubricCriteria(rubricId, schoolId);
  return { ...rubric, criteria };
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireRubricSchoolId(req);
    const rubrics = await listRubrics(req, schoolId);
    res.json({ status: "success", data: rubrics });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireRubricSchoolId(req);
    const rubric = await getRubricWithCriteria(req, req.params.id, schoolId);
    res.json({ status: "success", data: rubric });
  }),
);

router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireRubricSchoolId(req);
    const payload = req.body as RubricPayload;
    const title = requiredText(payload.title ?? payload.name, "title");
    const description = optionalText(payload.description, "description") ?? null;
    const isShared = optionalBoolean(payload.is_shared, 0);
    const criteria = parseCriteria(payload.criteria);
    const id = uuidv4();

    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO rubrics (id, title, description, teacher_id, is_shared, school_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, title, description, req.user.id, isShared, schoolId],
      );
      for (const [index, criterionPayload] of (criteria ?? []).entries()) {
        const criterion = normalizeCriterion(criterionPayload, index);
        await trx.raw(
          `INSERT INTO rubric_criteria (id, rubric_id, criterion, weight, levels_json, school_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [uuidv4(), id, criterion.criterion, criterion.weight, criterion.levels_json, schoolId],
        );
      }
    });

    const rubric = await getRubricWithCriteria(req, id, schoolId);
    res.status(201).json({ status: "success", data: rubric });
  }),
);

router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireRubricSchoolId(req);
    const existing = await getRubricRow(req.params.id, schoolId);
    if (!canMutateRubric(req, existing)) throw new AppError("Rubric not found", 404);

    const payload = req.body as RubricPayload;
    const title =
      payload.title !== undefined || payload.name !== undefined
        ? requiredText(payload.title ?? payload.name, "title")
        : existing.title;
    const parsedDescription = optionalText(payload.description, "description");
    const description = parsedDescription === undefined ? existing.description : parsedDescription;
    const isShared = optionalBoolean(payload.is_shared, existing.is_shared);
    const criteria = parseCriteria(payload.criteria);

    await knex.transaction(async (trx) => {
      await trx.raw(
        `UPDATE rubrics
         SET title = ?, description = ?, is_shared = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND school_id = ?`,
        [title, description, isShared, req.params.id, schoolId],
      );
      if (criteria) {
        await trx.raw("DELETE FROM rubric_criteria WHERE rubric_id = ? AND school_id = ?", [
          req.params.id,
          schoolId,
        ]);
        for (const [index, criterionPayload] of criteria.entries()) {
          const criterion = normalizeCriterion(criterionPayload, index);
          await trx.raw(
            `INSERT INTO rubric_criteria (id, rubric_id, criterion, weight, levels_json, school_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              uuidv4(),
              req.params.id,
              criterion.criterion,
              criterion.weight,
              criterion.levels_json,
              schoolId,
            ],
          );
        }
      }
    });

    const rubric = await getRubricWithCriteria(req, req.params.id, schoolId);
    res.json({ status: "success", data: rubric });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireRubricSchoolId(req);
    const existing = await getRubricRow(req.params.id, schoolId);
    if (!canMutateRubric(req, existing)) throw new AppError("Rubric not found", 404);

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM rubric_criteria WHERE rubric_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      await trx.raw("DELETE FROM rubrics WHERE id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
    });

    res.json({ status: "success", data: null });
  }),
);

export default router;
