import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  standardsConfigCreateSchema,
  standardsConfigUpdateSchema,
} from "../../validations";

interface GradingConfigRow {
  id: string;
  name: string;
  levels_json: string;
  description: string | null;
  is_default: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

// GET /api/admin/standards-config
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const configs = db
      .prepare(
        `SELECT id, name, levels_json, description, is_default, school_id, created_at, updated_at FROM grading_standards_config WHERE school_id = ? ORDER BY is_default DESC, created_at DESC`,
      )
      .all(req.user.school_id) as GradingConfigRow[];
    res.json({ status: "success", data: configs });
  }),
);

// POST /api/admin/standards-config
router.post(
  "/",
  validate(standardsConfigCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, levels, description, is_default } = req.body as {
      name: string;
      levels: Array<{
        label: string;
        min_score: number;
        max_score: number;
        color: string;
      }>;
      description?: string;
      is_default?: boolean;
    };
    if (!name || !Array.isArray(levels) || levels.length === 0)
      throw new AppError("name and levels array are required", 400);

    if (is_default) {
      db.prepare(
        `UPDATE grading_standards_config SET is_default = 0 WHERE school_id = ?`,
      ).run(req.user.school_id);
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO grading_standards_config (id, name, levels_json, description, is_default, school_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      JSON.stringify(levels),
      description ?? null,
      is_default ? 1 : 0,
      req.user.school_id,
    );

    const config = db
      .prepare(
        `SELECT id, name, levels_json, description, is_default, school_id, created_at, updated_at FROM grading_standards_config WHERE id = ?`,
      )
      .get(id) as GradingConfigRow;
    res.status(201).json({ status: "success", data: config });
  }),
);

// PUT /api/admin/standards-config/:id
router.put(
  "/:id",
  validate(standardsConfigUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, name, levels_json, description, is_default, school_id, created_at, updated_at FROM grading_standards_config WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as GradingConfigRow | undefined;
    if (!existing) throw new AppError("Config not found", 404);

    const { name, levels, description, is_default } = req.body as {
      name?: string;
      levels?: unknown[];
      description?: string;
      is_default?: boolean;
    };

    if (is_default) {
      db.prepare(
        `UPDATE grading_standards_config SET is_default = 0 WHERE school_id = ?`,
      ).run(req.user.school_id);
    }

    db.prepare(
      `UPDATE grading_standards_config SET name = ?, levels_json = ?, description = ?, is_default = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      name ?? existing.name,
      levels !== undefined ? JSON.stringify(levels) : existing.levels_json,
      description ?? existing.description,
      is_default !== undefined ? (is_default ? 1 : 0) : existing.is_default,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/admin/standards-config/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM grading_standards_config WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Config not found", 404);
    db.prepare(`DELETE FROM grading_standards_config WHERE id = ?`).run(
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
