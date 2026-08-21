import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminGradingStandardsConfig,
  AdminGradingStandardsConfigCreatePayload,
  AdminGradingStandardsConfigUpdatePayload,
} from "../../../shared/admin-standards-config";
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  standardsConfigCreateSchema,
  standardsConfigIdSchema,
  standardsConfigListSchema,
  standardsConfigUpdateSchema,
} from "../../validations";

const CONFIG_COLUMNS =
  "id, name, levels_json, description, is_default, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped standards config access required", 403);
  }
  return req.user.school_id;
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

async function getConfig(
  id: string,
  schoolId: string,
): Promise<AdminGradingStandardsConfig | undefined> {
  return qGet<AdminGradingStandardsConfig>(
    `SELECT ${CONFIG_COLUMNS}
     FROM grading_standards_config
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

async function fetchConfig(id: string, schoolId: string): Promise<AdminGradingStandardsConfig> {
  const config = await getConfig(id, schoolId);
  if (!config) {
    throw new AppError("Config not found", 404);
  }
  return config;
}

function normalizeLevels(levels: AdminGradingStandardsConfigCreatePayload["levels"]) {
  return levels.map((level) => {
    const color = normalizeOptionalText(level.color);
    return {
      label: level.label.trim(),
      min_score: level.min_score,
      max_score: level.max_score,
      ...(color ? { color } : {}),
    };
  });
}

router.get(
  "/",
  validate(standardsConfigListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const configs = await qAll<AdminGradingStandardsConfig>(
      `SELECT ${CONFIG_COLUMNS}
       FROM grading_standards_config
       WHERE school_id = ?
       ORDER BY is_default DESC, created_at DESC`,
      [schoolId],
    );
    res.json({ status: "success", data: configs });
  }),
);

router.post(
  "/",
  validate(standardsConfigCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, levels, description, is_default } =
      req.body as AdminGradingStandardsConfigCreatePayload;
    const id = uuidv4();

    await knex.transaction(async (trx) => {
      if (is_default) {
        await trx.raw(
          `UPDATE grading_standards_config
           SET is_default = 0,
               updated_at = CURRENT_TIMESTAMP
           WHERE school_id = ?`,
          [schoolId],
        );
      }
      await trx.raw(
        `INSERT INTO grading_standards_config (
           id,
           name,
           levels_json,
           description,
           is_default,
           school_id
         ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          name.trim(),
          JSON.stringify(normalizeLevels(levels)),
          normalizeOptionalText(description) ?? null,
          is_default ? 1 : 0,
          schoolId,
        ],
      );
    });

    res.status(201).json({
      status: "success",
      data: await fetchConfig(id, schoolId),
    });
  }),
);

router.put(
  "/:id",
  validate(standardsConfigUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await fetchConfig(req.params.id, schoolId);
    const { name, levels, description, is_default } = req.body as Omit<
      AdminGradingStandardsConfigUpdatePayload,
      "id"
    >;

    await knex.transaction(async (trx) => {
      if (is_default) {
        await trx.raw(
          `UPDATE grading_standards_config
           SET is_default = 0,
               updated_at = CURRENT_TIMESTAMP
           WHERE school_id = ?`,
          [schoolId],
        );
      }
      await trx.raw(
        `UPDATE grading_standards_config SET
           name = ?,
           levels_json = ?,
           description = ?,
           is_default = ?,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [
          name === undefined ? existing.name : name.trim(),
          levels === undefined ? existing.levels_json : JSON.stringify(normalizeLevels(levels)),
          nextOptionalText(description, existing.description),
          is_default === undefined ? existing.is_default : is_default ? 1 : 0,
          existing.id,
          schoolId,
        ],
      );
    });

    res.json({
      status: "success",
      data: await fetchConfig(existing.id, schoolId),
    });
  }),
);

router.delete(
  "/:id",
  validate(standardsConfigIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await fetchConfig(req.params.id, schoolId);
    await qRun(
      `DELETE FROM grading_standards_config
       WHERE id = ? AND school_id = ?`,
      [existing.id, schoolId],
    );
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

export default router;
