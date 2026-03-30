import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { PLATFORM_MODULE_CATALOG } from "../services/module-catalog";
import { AppError, catchAsync } from "../utils/error-handler";
import { moduleConfigUpdateSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

interface ModuleConfigRow {
  id: string;
  module_key: string;
  is_enabled: number;
  config_json: string;
  school_id: string;
  updated_at: string;
}

function parseRow(row: ModuleConfigRow) {
  return {
    module_key: row.module_key,
    is_enabled: row.is_enabled === 1,
    config_json: (() => {
      try {
        return JSON.parse(row.config_json) as Record<string, unknown>;
      } catch {
        return {};
      }
    })(),
    updated_at: row.updated_at,
  };
}

// GET / — list all modules with their enabled state
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT module_key, is_enabled, config_json, updated_at FROM module_config WHERE school_id = ?",
      )
      .all(req.user.school_id) as ModuleConfigRow[];

    const configMap = new Map(rows.map((r) => [r.module_key, parseRow(r)]));

    const result = PLATFORM_MODULE_CATALOG.map((mod) => {
      const saved = configMap.get(mod.key);
      return {
        ...mod,
        is_enabled: saved ? saved.is_enabled : true, // default enabled
        config_json: saved ? saved.config_json : {},
        updated_at: saved?.updated_at ?? null,
      };
    });

    res.json({ status: "success", data: result });
  }),
);

// PUT /:key — update module enabled state and config
router.put(
  "/:key",
  validate(moduleConfigUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { key } = req.params;
    const moduleExists = PLATFORM_MODULE_CATALOG.find((m) => m.key === key);
    if (!moduleExists) throw new AppError("Unknown module key", 404);

    const { is_enabled, config_json } = req.body as {
      is_enabled: boolean;
      config_json: Record<string, unknown>;
    };

    const existing = db
      .prepare(
        "SELECT id FROM module_config WHERE module_key = ? AND school_id = ?",
      )
      .get(key, req.user.school_id);

    if (existing) {
      db.prepare(
        `UPDATE module_config
         SET is_enabled = ?, config_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE module_key = ? AND school_id = ?`,
      ).run(
        is_enabled ? 1 : 0,
        JSON.stringify(config_json ?? {}),
        key,
        req.user.school_id,
      );
    } else {
      db.prepare(
        `INSERT INTO module_config (id, module_key, is_enabled, config_json, school_id)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(
        uuidv4(),
        key,
        is_enabled ? 1 : 0,
        JSON.stringify(config_json ?? {}),
        req.user.school_id,
      );
    }

    const updated = db
      .prepare(
        "SELECT module_key, is_enabled, config_json, updated_at FROM module_config WHERE module_key = ? AND school_id = ?",
      )
      .get(key, req.user.school_id) as ModuleConfigRow;

    res.json({
      status: "success",
      data: { ...moduleExists, ...parseRow(updated) },
    });
  }),
);

export default router;
