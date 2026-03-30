import { Response, Router } from "express";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type {
  BackupRow,
  CountCntRow,
  DbSizeRow,
  GenericRow,
  JournalModeRow,
} from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";
import { dataKeyValueSchema } from "../validations";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare("SELECT key, value, school_id FROM settings WHERE school_id = ?")
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(dataKeyValueSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { key, value } = req.body;
    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    ).run(key, value, req.user.school_id);
    res.json({ status: "success" });
  }),
);

// ── Database stats endpoint ───────────────────────────────────

router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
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
          .get(req.user.school_id) as CountCntRow | undefined
      )?.cnt || 0;
    const journalMode =
      (db.prepare("PRAGMA journal_mode").get() as JournalModeRow | undefined)
        ?.journal_mode || "unknown";
    const dbSizeResult = db
      .prepare(
        "SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()",
      )
      .get() as DbSizeRow | undefined;
    const dbSize = dbSizeResult?.size || 0;

    res.json({
      status: "success",
      data: {
        engine: "SQLite",
        journal_mode: journalMode.toUpperCase(),
        table_count: tableCount,
        settings_count: settingsCount,
        db_size_bytes: dbSize,
        multi_tenant: true,
      },
    });
  }),
);

// ── Backup endpoints ──────────────────────────────────────────

const BACKUP_DIR = path.join(process.cwd(), "backups");

router.get(
  "/backups",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const backups = db
      .prepare(
        "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE school_id = ? ORDER BY created_at DESC",
      )
      .all(req.user.school_id);
    res.json({ status: "success", data: backups });
  }),
);

router.post(
  "/backups",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const id = uuidv4();
    const schoolId = req.user.school_id;

    // Collect all school data from core tables
    const tables = [
      "users",
      "students",
      "documents",
      "invoices",
      "courses",
      "grades",
      "attendance",
      "assignments",
      "classes",
      "inquiries",
      "applications",
      "payroll",
      "leave_requests",
      "inventory",
      "transportation",
      "facilities",
      "buildings",
      "announcements",
      "kpis",
      "milestones",
      "settings",
      "messages",
      "certificates",
      "audit_logs",
      "recruitment",
      "objectives",
      "badges",
      "budget",
      "schedule",
      "enrollments",
      "invitations",
      "custom_reports",
      "skills",
      "wellness_records",
      "study_plans",
      "collaboration_rooms",
    ];

    const snapshot: Record<string, GenericRow[]> = {};
    for (const table of tables) {
      try {
        // SELECT * is intentional for full backup — table names from hardcoded allowlist above
        snapshot[table] = db
          .prepare(`SELECT * FROM ${table} WHERE school_id = ?`)
          .all(schoolId) as GenericRow[];
      } catch (_) {
        /* Table may not exist yet — skip gracefully */
      }
    }

    if (!fs.existsSync(BACKUP_DIR))
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const filename = `backup_${schoolId}_${Date.now()}.json`;
    const filePath = path.join(BACKUP_DIR, filename);
    const jsonData = JSON.stringify(snapshot, null, 2);
    fs.writeFileSync(filePath, jsonData, "utf-8");

    const sizeBytes = Buffer.byteLength(jsonData, "utf-8");

    db.prepare(
      "INSERT INTO backups (id, name, type, file_path, size_bytes, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      "Full Backup",
      "full",
      filename,
      sizeBytes,
      "completed",
      schoolId,
    );

    // Log the backup action
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(uuidv4(), req.user.id, "BACKUP_CREATED", "BACKUP", id, schoolId);

    const backup = db
      .prepare(
        "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE id = ?",
      )
      .get(id) as BackupRow | undefined;
    res.status(201).json({ status: "success", data: backup });
  }),
);

router.get(
  "/backups/:id/download",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const backup = db
      .prepare(
        "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as BackupRow | undefined;
    if (!backup) {
      res.status(404).json({ status: "error", message: "Backup not found" });
      return;
    }

    const filePath = path.join(BACKUP_DIR, backup.file_path);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ status: "error", message: "Backup file missing" });
      return;
    }

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${backup.file_path}"`,
    );
    fs.createReadStream(filePath).pipe(res);
  }),
);

// Delete a backup
router.delete(
  "/backups/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const backup = db
      .prepare(
        "SELECT id, file_path FROM backups WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | Pick<BackupRow, "id" | "file_path">
      | undefined;
    if (!backup) {
      res.status(404).json({ status: "error", message: "Backup not found" });
      return;
    }

    // Delete file from disk
    const filePath = path.join(BACKUP_DIR, backup.file_path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    db.prepare("DELETE FROM backups WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "BACKUP_DELETED",
      "BACKUP",
      req.params.id,
      req.user.school_id,
    );

    res.json({ status: "success", message: "Backup deleted" });
  }),
);

// ── Export all school data as JSON ────────────────────────────

router.get(
  "/export-all",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = req.user.school_id;
    const tables = [
      "users",
      "students",
      "documents",
      "invoices",
      "courses",
      "grades",
      "attendance",
      "assignments",
      "classes",
      "inquiries",
      "applications",
      "payroll",
      "leave_requests",
      "inventory",
      "transportation",
      "facilities",
      "buildings",
      "announcements",
      "kpis",
      "milestones",
      "settings",
      "messages",
      "certificates",
      "audit_logs",
      "recruitment",
      "objectives",
      "badges",
      "budget",
      "schedule",
      "enrollments",
      "invitations",
    ];

    const snapshot: Record<string, GenericRow[]> = {};
    for (const table of tables) {
      try {
        // SELECT * is intentional for full export — table names from hardcoded allowlist above
        snapshot[table] = db
          .prepare(`SELECT * FROM ${table} WHERE school_id = ?`)
          .all(schoolId) as GenericRow[];
      } catch (_) {
        /* Table may not exist — skip gracefully */
      }
    }

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "EXPORT",
      "ALL",
      "Full school data export",
      schoolId,
    );

    const jsonData = JSON.stringify(snapshot, null, 2);
    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="school-data-export.json"',
    );
    res.send(jsonData);
  }),
);

// ── Integration status endpoint ───────────────────────────────

router.get(
  "/integrations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const integrations = [];

    // Firebase — check if env vars are configured
    integrations.push({
      name: "JWT Auth",
      connected: true,
      lastSync: "Active",
    });

    // Ollama AI — ping the service
    let ollamaConnected = false;
    try {
      const ollamaUrl = process.env.OLLAMA_URL || "http://localhost:11434";
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const resp = await fetch(`${ollamaUrl}/api/tags`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      ollamaConnected = resp.ok;
    } catch {
      /* not reachable */
    }
    integrations.push({
      name: "Ollama AI",
      connected: ollamaConnected,
      lastSync: ollamaConnected ? "Online" : "Offline",
    });

    // Gemini AI — check if API key is set
    const geminiConfigured = !!process.env.GEMINI_API_KEY;
    integrations.push({
      name: "Gemini AI",
      connected: geminiConfigured,
      lastSync: geminiConfigured ? "Active" : "Not configured",
    });

    // Database — always connected (SQLite is embedded)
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

    res.json({ status: "success", data: integrations });
  }),
);

export default router;
