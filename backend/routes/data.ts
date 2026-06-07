import { Response, Router } from "express";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  createSchoolDataBackup,
  resolveBackupPath,
  serializeSchoolDataSnapshot,
  buildSchoolDataSnapshot,
} from "../services/school-data-export";
import type {
  BackupRow,
  CountCntRow,
  DbSizeRow,
  JournalModeRow,
} from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import {
  dataBackupParamsSchema,
  dataEmptyRequestSchema,
  dataKeyValueSchema,
} from "../validations";
import type {
  BackupCreateResponse,
  BackupDeleteResponse,
  BackupListResponse,
  DataManagementDbStatsResponse,
  DbStats,
  IntegrationStatus,
  IntegrationStatusListResponse,
  SchoolDataSettingRow,
  SchoolDataSettingInput,
  SchoolDataSettingsResponse,
  SchoolDataSettingUpsertResponse,
} from "../../shared/data-management";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }

  return req.user.school_id;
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
    const data = db
      .prepare("SELECT key, value, school_id FROM settings WHERE school_id = ?")
      .all(schoolId) as SchoolDataSettingRow[];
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
    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    ).run(key, value, schoolId);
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
    const tableCount =
      (
        db
          .prepare(
            "SELECT count(*) as cnt FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
          )
          .get() as CountCntRow | undefined
      )?.cnt || 0;
    const settingsCount =
      (
        db
          .prepare("SELECT count(*) as cnt FROM settings WHERE school_id = ?")
          .get(schoolId) as CountCntRow | undefined
      )?.cnt || 0;
    const journalMode =
      (db.prepare("PRAGMA journal_mode").get() as JournalModeRow | undefined)
        ?.journal_mode || "unavailable";
    const dbSizeResult = db
      .prepare(
        "SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()",
      )
      .get() as DbSizeRow | undefined;
    const dbSize = dbSizeResult?.size || 0;

    const stats: DbStats = {
      engine: "SQLite",
      journal_mode: journalMode.toUpperCase(),
      table_count: tableCount,
      settings_count: settingsCount,
      db_size_bytes: dbSize,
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
    const backups = db
      .prepare(
        "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE school_id = ? ORDER BY created_at DESC",
      )
      .all(schoolId) as BackupRow[];
    const response: BackupListResponse = { status: "success", data: backups };
    res.json(response);
  }),
);

router.post(
  "/backups",
  validate(dataEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const backup = createSchoolDataBackup({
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
    const backup = db
      .prepare(
        "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, schoolId) as BackupRow | undefined;
    if (!backup) {
      throw new AppError("Backup not found", 404);
    }

    const filePath = resolveBackupPath(backup.file_path);
    if (!fs.existsSync(filePath)) {
      throw new AppError("Backup file missing", 404);
    }

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${backup.file_path}"`,
    );
    fs.createReadStream(filePath).pipe(res);
  }),
);

router.delete(
  "/backups/:id",
  validate(dataBackupParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const backup = db
      .prepare(
        "SELECT id, file_path FROM backups WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, schoolId) as
      | Pick<BackupRow, "id" | "file_path">
      | undefined;
    if (!backup) {
      throw new AppError("Backup not found", 404);
    }

    const filePath = resolveBackupPath(backup.file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    db.prepare("DELETE FROM backups WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "BACKUP_DELETED",
      "BACKUP",
      req.params.id,
      schoolId,
    );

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
    const snapshot = buildSchoolDataSnapshot(schoolId);

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "EXPORT",
      "ALL",
      `Full school data export with ${snapshot.table_count} tables and ${snapshot.row_count} rows`,
      schoolId,
    );

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="school-data-export.json"',
    );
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

    const geminiConfigured = !!process.env.GEMINI_API_KEY;
    integrations.push({
      name: "Gemini AI",
      connected: geminiConfigured,
      lastSync: geminiConfigured ? "Active" : "Not configured",
    });

    const tableCount =
      (
        db
          .prepare(
            "SELECT count(*) as cnt FROM sqlite_master WHERE type='table'",
          )
          .get() as CountCntRow | undefined
      )?.cnt || 0;
    integrations.push({
      name: "SQLite Database",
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
