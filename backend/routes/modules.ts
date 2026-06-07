import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { moduleConfigReadSchema, moduleConfigUpdateSchema } from "../validations";
import {
  isPlatformModuleKey,
  platformModuleCatalog,
  type ModuleConfig,
  type ModuleConfigJson,
  type ModuleConfigValue,
  type ModuleConfigListResponse,
  type ModuleConfigResponse,
  type PlatformModuleCatalogItem,
  type UpdateModuleConfigPayload,
} from "../../shared/modules";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

interface ModuleConfigRow {
  module_key: string;
  is_enabled: number;
  config_json: string;
  updated_at: string | null;
}

interface ExistingModuleConfigRow {
  id: string;
  module_key: string;
  is_enabled: number;
  config_json: string;
  updated_at: string | null;
}

const moduleCatalogByKey = new Map(
  platformModuleCatalog.map((module) => [module.key, module]),
);

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }

  return req.user.school_id;
}

function parseConfigJson(row: ModuleConfigRow): ModuleConfigJson {
  let parsed: ModuleConfigValue;

  try {
    parsed = JSON.parse(row.config_json) as ModuleConfigValue;
  } catch {
    throw new AppError(
      `Stored module configuration is invalid for ${row.module_key}`,
      500,
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new AppError(
      `Stored module configuration must be an object for ${row.module_key}`,
      500,
    );
  }

  return parsed as ModuleConfigJson;
}

function toModuleConfig(
  catalogItem: PlatformModuleCatalogItem,
  row?: ModuleConfigRow,
): ModuleConfig {
  if (!row) {
    return {
      ...catalogItem,
      is_enabled: true,
      config_json: {},
      updated_at: null,
    };
  }

  return {
    ...catalogItem,
    is_enabled: row.is_enabled === 1,
    config_json: parseConfigJson(row),
    updated_at: row.updated_at,
  };
}

function findCatalogItem(key: string): PlatformModuleCatalogItem | undefined {
  if (!isPlatformModuleKey(key)) {
    return undefined;
  }

  return moduleCatalogByKey.get(key);
}

router.get(
  "/",
  validate(moduleConfigReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = db
      .prepare(
        `SELECT module_key, is_enabled, config_json, updated_at
         FROM module_config
         WHERE school_id = ?`,
      )
      .all(schoolId) as ModuleConfigRow[];

    const configMap = new Map(rows.map((row) => [row.module_key, row]));
    const modules = platformModuleCatalog.map((module) =>
      toModuleConfig(module, configMap.get(module.key)),
    );

    const response: ModuleConfigListResponse = {
      status: "success",
      data: modules,
    };
    res.json(response);
  }),
);

router.put(
  "/:key",
  validate(moduleConfigUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const moduleKey = req.params.key;
    const catalogItem = findCatalogItem(moduleKey);

    if (!catalogItem) {
      throw new AppError("Unknown module key", 404);
    }

    const payload = req.body as UpdateModuleConfigPayload;
    const existing = db
      .prepare(
        `SELECT id, module_key, is_enabled, config_json, updated_at
         FROM module_config
         WHERE module_key = ? AND school_id = ?`,
      )
      .get(moduleKey, schoolId) as ExistingModuleConfigRow | undefined;
    const configJson = payload.config_json ?? (existing ? parseConfigJson(existing) : {});

    if (existing) {
      db.prepare(
        `UPDATE module_config
         SET is_enabled = ?, config_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE module_key = ? AND school_id = ?`,
      ).run(
        payload.is_enabled ? 1 : 0,
        JSON.stringify(configJson),
        moduleKey,
        schoolId,
      );
    } else {
      db.prepare(
        `INSERT INTO module_config (
           id,
           module_key,
           is_enabled,
           config_json,
           school_id
         )
         VALUES (?, ?, ?, ?, ?)`,
      ).run(
        uuidv4(),
        moduleKey,
        payload.is_enabled ? 1 : 0,
        JSON.stringify(configJson),
        schoolId,
      );
    }

    const updated = db
      .prepare(
        `SELECT module_key, is_enabled, config_json, updated_at
         FROM module_config
         WHERE module_key = ? AND school_id = ?`,
      )
      .get(moduleKey, schoolId) as ModuleConfigRow | undefined;

    if (!updated) {
      throw new AppError("Module configuration was not saved", 500);
    }

    const response: ModuleConfigResponse = {
      status: "success",
      data: toModuleConfig(catalogItem, updated),
    };
    res.json(response);
  }),
);

export default router;
