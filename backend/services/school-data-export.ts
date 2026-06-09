import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import {
  type SchoolDataExportRow,
  type SchoolDataExportValue,
  type SchoolDataSnapshot,
  type SchoolDataTableDefinition,
  schoolDataExportTables,
} from "../../shared/data-management";
import { knex, qGet } from "../db-query";
import type { BackupRow } from "../types/db-rows";
import { AppError } from "../utils/error-handler";
import logger from "../utils/logger";

const BACKUP_DIR = path.join(process.cwd(), "backups");
const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const SCHOOL_DATA_BACKUP_DIR = BACKUP_DIR;

function assertSafeIdentifier(identifier: string): void {
  if (!IDENTIFIER_PATTERN.test(identifier)) {
    throw new AppError(`Invalid export identifier: ${identifier}`, 500);
  }
}

function ensureSafeTableDefinition(table: SchoolDataTableDefinition): void {
  assertSafeIdentifier(table.name);
  assertSafeIdentifier(table.schoolIdColumn);

  for (const column of table.columns) {
    assertSafeIdentifier(column);
  }
}

async function ensureTableContract(table: SchoolDataTableDefinition): Promise<void> {
  ensureSafeTableDefinition(table);

  const tableExists = await knex.schema.hasTable(table.name);
  if (!tableExists) {
    throw new AppError(`Export table unavailable: ${table.name}`, 500);
  }

  const existingColumns = new Set(Object.keys(await knex(table.name).columnInfo()));
  const missingColumn = table.columns.find((column) => !existingColumns.has(column));

  if (missingColumn) {
    throw new AppError(`Export column unavailable: ${table.name}.${missingColumn}`, 500);
  }
}

function normalizeExportValue(value: unknown): SchoolDataExportValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (Buffer.isBuffer(value)) {
    return value.toString("base64");
  }

  const serialized = JSON.stringify(value);
  return serialized ?? String(value);
}

function normalizeExportRow(
  row: Record<string, unknown>,
  columns: readonly string[],
): SchoolDataExportRow {
  const normalized: SchoolDataExportRow = {};

  for (const column of columns) {
    normalized[column] = normalizeExportValue(row[column]);
  }

  return normalized;
}

async function readTableRows(
  table: SchoolDataTableDefinition,
  schoolId: string,
): Promise<SchoolDataExportRow[]> {
  await ensureTableContract(table);

  const rows = await knex(table.name)
    .select([...table.columns])
    .where(table.schoolIdColumn, schoolId);
  return rows.map((row) => normalizeExportRow(row as Record<string, unknown>, table.columns));
}

export async function buildSchoolDataSnapshot(schoolId: string): Promise<SchoolDataSnapshot> {
  const tables: SchoolDataSnapshot["tables"] = {};
  let rowCount = 0;

  for (const table of schoolDataExportTables) {
    const rows = await readTableRows(table, schoolId);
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

export function serializeSchoolDataSnapshot(snapshot: SchoolDataSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

export async function ensureBackupDirectory(): Promise<void> {
  await fs.promises.mkdir(BACKUP_DIR, { recursive: true });
}

export function resolveBackupPath(fileName: string): string {
  if (fileName.includes("/") || fileName.includes("\\") || fileName === "") {
    throw new AppError("Invalid backup file path", 500);
  }

  return path.join(BACKUP_DIR, fileName);
}

async function deleteBackupFileIfPresent(fileName: string): Promise<void> {
  try {
    await fs.promises.unlink(resolveBackupPath(fileName));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return;
    }

    throw error;
  }
}

export async function createSchoolDataBackup(input: {
  schoolId: string;
  userId: string;
}): Promise<BackupRow> {
  const id = uuidv4();
  const snapshot = await buildSchoolDataSnapshot(input.schoolId);
  const jsonData = serializeSchoolDataSnapshot(snapshot);
  const sizeBytes = Buffer.byteLength(jsonData, "utf-8");
  const filename = `backup_${input.schoolId}_${Date.now()}.json`;

  await ensureBackupDirectory();
  await fs.promises.writeFile(resolveBackupPath(filename), jsonData, "utf-8");

  try {
    await knex.transaction(async (trx) => {
      await trx("backups").insert({
        id,
        name: "Full Backup",
        type: "full",
        file_path: filename,
        size_bytes: sizeBytes,
        status: "completed",
        school_id: input.schoolId,
      });

      await trx("audit_logs").insert({
        id: uuidv4(),
        user_id: input.userId,
        action: "BACKUP_CREATED",
        entity_type: "BACKUP",
        entity_id: id,
        details: `Full backup created with ${snapshot.table_count} tables and ${snapshot.row_count} rows`,
        school_id: input.schoolId,
      });
    });
  } catch (error) {
    try {
      await deleteBackupFileIfPresent(filename);
    } catch (cleanupError) {
      logger.warn("School data backup cleanup failed after metadata persistence error", {
        error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        fileName: filename,
      });
    }

    throw error;
  }

  const backup = await qGet<BackupRow>(
    "SELECT id, name, type, file_path, size_bytes, status, school_id, created_at FROM backups WHERE id = ? AND school_id = ?",
    [id, input.schoolId],
  );

  if (!backup) {
    throw new AppError("Backup was created but could not be loaded", 500);
  }

  return backup;
}
