import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import type { BackupRow } from "../types/db-rows";
import { AppError } from "../utils/error-handler";
import {
  schoolDataExportTables,
  type SchoolDataExportRow,
  type SchoolDataSnapshot,
  type SchoolDataTableDefinition,
} from "../../shared/data-management";

const BACKUP_DIR = path.join(process.cwd(), "backups");
const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface SqliteNameRow {
  name: string;
}

export const SCHOOL_DATA_BACKUP_DIR = BACKUP_DIR;

function quoteIdentifier(identifier: string): string {
  if (!IDENTIFIER_PATTERN.test(identifier)) {
    throw new AppError(`Invalid export identifier: ${identifier}`, 500);
  }

  return `"${identifier}"`;
}

function ensureTableContract(table: SchoolDataTableDefinition): void {
  const existingTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table.name) as SqliteNameRow | undefined;

  if (!existingTable) {
    throw new AppError(`Export table unavailable: ${table.name}`, 500);
  }

  const existingColumns = new Set(
    (
      db
        .prepare("SELECT name FROM pragma_table_info(?)")
        .all(table.name) as SqliteNameRow[]
    ).map((row) => row.name),
  );

  const missingColumn = table.columns.find(
    (column) => !existingColumns.has(column),
  );
  if (missingColumn) {
    throw new AppError(
      `Export column unavailable: ${table.name}.${missingColumn}`,
      500,
    );
  }
}

function readTableRows(
  table: SchoolDataTableDefinition,
  schoolId: string,
): SchoolDataExportRow[] {
  ensureTableContract(table);

  const columns = table.columns.map(quoteIdentifier).join(", ");
  const tableName = quoteIdentifier(table.name);
  const schoolIdColumn = quoteIdentifier(table.schoolIdColumn);

  return db
    .prepare(`SELECT ${columns} FROM ${tableName} WHERE ${schoolIdColumn} = ?`)
    .all(schoolId) as SchoolDataExportRow[];
}

export function buildSchoolDataSnapshot(schoolId: string): SchoolDataSnapshot {
  const tables: SchoolDataSnapshot["tables"] = {};
  let rowCount = 0;

  for (const table of schoolDataExportTables) {
    const rows = readTableRows(table, schoolId);
    tables[table.name] = rows;
    rowCount += rows.length;
  }

  return {
    schema_version: 1,
    school_id: schoolId,
    generated_at: new Date().toISOString(),
    table_count: schoolDataExportTables.length,
    row_count: rowCount,
    tables,
  };
}

export function serializeSchoolDataSnapshot(
  snapshot: SchoolDataSnapshot,
): string {
  return JSON.stringify(snapshot, null, 2);
}

export function ensureBackupDirectory(): void {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

export function resolveBackupPath(fileName: string): string {
  if (fileName.includes("/") || fileName.includes("\\") || fileName === "") {
    throw new AppError("Invalid backup file path", 500);
  }

  return path.join(BACKUP_DIR, fileName);
}

export function createSchoolDataBackup(input: {
  schoolId: string;
  userId: string;
}): BackupRow {
  const id = uuidv4();
  const snapshot = buildSchoolDataSnapshot(input.schoolId);
  const jsonData = serializeSchoolDataSnapshot(snapshot);
  const sizeBytes = Buffer.byteLength(jsonData, "utf-8");
  const filename = `backup_${input.schoolId}_${Date.now()}.json`;

  ensureBackupDirectory();
  fs.writeFileSync(resolveBackupPath(filename), jsonData, "utf-8");

  db.transaction(() => {
    db.prepare(
      "INSERT INTO backups (id, name, type, file_path, size_bytes, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      "Full Backup",
      "full",
      filename,
      sizeBytes,
      "completed",
      input.schoolId,
    );

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      input.userId,
      "BACKUP_CREATED",
      "BACKUP",
      id,
      `Full backup created with ${snapshot.table_count} tables and ${snapshot.row_count} rows`,
      input.schoolId,
    );
  })();

  const backup = db
    .prepare(
      "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE id = ? AND school_id = ?",
    )
    .get(id, input.schoolId) as BackupRow | undefined;

  if (!backup) {
    throw new AppError("Backup was created but could not be loaded", 500);
  }

  return backup;
}
