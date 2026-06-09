import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  BackupCreateResponse,
  BackupDeleteResponse,
  BackupListResponse,
  DataManagementDbStatsResponse,
  DbStats,
  IntegrationStatus,
  IntegrationStatusListResponse,
  SchoolDataSettingInput,
  SchoolDataSettingRow,
  SchoolDataSettingsResponse,
  SchoolDataSettingUpsertResponse,
} from "../../shared/data-management";
import { knex, qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  getDatabaseEngine,
  getDatabaseJournalMode,
  getDatabaseSizeBytes,
  getDatabaseTableCount,
} from "../services/database-metadata";
import {
  buildSchoolDataSnapshot,
  createSchoolDataBackup,
  resolveBackupPath,
  serializeSchoolDataSnapshot,
} from "../services/school-data-export";
import { listSchoolSettings, upsertSchoolSetting } from "../services/school-settings";
import type { BackupRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import { dataBackupParamsSchema, dataEmptyRequestSchema, dataKeyValueSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

interface CountValueRow {
  cnt: number | string;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }

  return req.user.school_id;
}

async function getSchoolSettingsCount(schoolId: string): Promise<number> {
  const row = await qGet<CountValueRow>(
    "SELECT count(*) as cnt FROM settings WHERE school_id = ?",
    [schoolId],
  );
  return Number(row?.cnt ?? 0);
}

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(filePath, fs.constants.R_OK);
    return true;
  } catch (error) {
    if (isMissingFileError(error)) {
      return false;
    }

    throw error;
  }
}

async function deleteFileIfPresent(filePath: string): Promise<void> {
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (isMissingFileError(error)) {
      return;
    }

    throw error;
  }
}

async function checkOllamaIntegration(): Promise<boolean> {
  const ollamaUrl = process.env.OLLAMA_URL || "http://localhost:11434";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);

  try {
    const resp = await fetch(`${ollamaUrl}/api/tags`, {
      signal: controller.signal,
    });
    return resp.ok;
  } catch (error) {
    logger.debug("Data management Ollama integration check failed", { error });
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

router.get(
  "/",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data: SchoolDataSettingRow[] = await listSchoolSettings(schoolId);
    const response: SchoolDataSettingsResponse = { status: "success", data };
    res.json(response);
  }),
);

router.post(
  "/",
  validate(dataKeyValueSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { key, value } = req.body as SchoolDataSettingInput;
    await upsertSchoolSetting(schoolId, key, value);
    const response: SchoolDataSettingUpsertResponse = {
      status: "success",
      data: { key, school_id: schoolId },
    };
    res.json(response);
  }),
);

router.get(
  "/stats",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);

    const stats: DbStats = {
      engine: getDatabaseEngine(),
      journal_mode: await getDatabaseJournalMode(),
      table_count: await getDatabaseTableCount(),
      settings_count: await getSchoolSettingsCount(schoolId),
      db_size_bytes: await getDatabaseSizeBytes(),
      multi_tenant: true,
    };

    const response: DataManagementDbStatsResponse = {
      status: "success",
      data: stats,
    };
    res.json(response);
  }),
);

router.get(
  "/backups",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const backups = await qAll<BackupRow>(
      "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE school_id = ? ORDER BY created_at DESC",
      [schoolId],
    );
    const response: BackupListResponse = { status: "success", data: backups };
    res.json(response);
  }),
);

router.post(
  "/backups",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const backup = await createSchoolDataBackup({
      schoolId,
      userId: req.user.id,
    });
    const response: BackupCreateResponse = { status: "success", data: backup };
    res.status(201).json(response);
  }),
);

router.get(
  "/backups/:id/download",
  validate(dataBackupParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const backup = await qGet<BackupRow>(
      "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!backup) {
      throw new AppError("Backup not found", 404);
    }

    const filePath = resolveBackupPath(backup.file_path);
    if (!(await fileExists(filePath))) {
      throw new AppError("Backup file missing", 404);
    }

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="${backup.file_path}"`);
    await pipeline(fs.createReadStream(filePath), res);
  }),
);

router.delete(
  "/backups/:id",
  validate(dataBackupParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const backup = await qGet<Pick<BackupRow, "id" | "file_path">>(
      "SELECT id, file_path FROM backups WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!backup) {
      throw new AppError("Backup not found", 404);
    }

    const filePath = resolveBackupPath(backup.file_path);
    await deleteFileIfPresent(filePath);

    await knex.transaction(async (trx) => {
      await trx("backups").where({ id: req.params.id, school_id: schoolId }).delete();
      await trx("audit_logs").insert({
        id: uuidv4(),
        user_id: req.user.id,
        action: "BACKUP_DELETED",
        entity_type: "BACKUP",
        entity_id: req.params.id,
        school_id: schoolId,
      });
    });

    const response: BackupDeleteResponse = {
      status: "success",
      data: { id: req.params.id },
    };
    res.json(response);
  }),
);

router.get(
  "/export-all",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const snapshot = await buildSchoolDataSnapshot(schoolId);

    await knex("audit_logs").insert({
      id: uuidv4(),
      user_id: req.user.id,
      action: "EXPORT",
      entity_type: "ALL",
      details: `Full school data export with ${snapshot.table_count} tables and ${snapshot.row_count} rows`,
      school_id: schoolId,
    });

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", 'attachment; filename="school-data-export.json"');
    res.send(serializeSchoolDataSnapshot(snapshot));
  }),
);

router.get(
  "/integrations",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireSchoolId(req);
    const integrations: IntegrationStatus[] = [
      {
        name: "JWT Auth",
        connected: true,
        lastSync: "Active",
      },
    ];

    const ollamaConnected = await checkOllamaIntegration();
    integrations.push({
      name: "Ollama AI",
      connected: ollamaConnected,
      lastSync: ollamaConnected ? "Online" : "Offline",
    });

    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
    integrations.push({
      name: "Gemini AI",
      connected: geminiConfigured,
      lastSync: geminiConfigured ? "Active" : "Not configured",
    });

    const tableCount = await getDatabaseTableCount();
    integrations.push({
      name: `${getDatabaseEngine()} Database`,
      connected: true,
      lastSync: `${tableCount} tables`,
    });

    const response: IntegrationStatusListResponse = {
      status: "success",
      data: integrations,
    };
    res.json(response);
  }),
);

export default router;
