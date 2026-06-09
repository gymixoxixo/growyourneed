import type { Knex } from "knex";
import { knex, qAll } from "../db-query";

export interface SchoolSettingRow {
  key: string;
  value: string;
  school_id: string;
}

export interface SchoolSettingValueRow {
  key: string;
  value: string;
}

export interface SchoolSettingInput {
  key: string;
  value: string;
}

type SettingsExecutor = Knex | Knex.Transaction;

function escapeLikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function listSchoolSettings(schoolId: string): Promise<SchoolSettingRow[]> {
  return qAll<SchoolSettingRow>(
    "SELECT key, value, school_id FROM settings WHERE school_id = ? ORDER BY key ASC",
    [schoolId],
  );
}

export async function listSchoolSettingsByPrefix(
  schoolId: string,
  prefix: string,
): Promise<SchoolSettingValueRow[]> {
  return qAll<SchoolSettingValueRow>(
    "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ? ESCAPE '\\'",
    [schoolId, `${escapeLikePattern(prefix)}%`],
  );
}

export async function listSchoolSettingsByKeys(
  schoolId: string,
  keys: readonly string[],
): Promise<SchoolSettingValueRow[]> {
  if (keys.length === 0) {
    return [];
  }

  const placeholders = keys.map(() => "?").join(", ");
  return qAll<SchoolSettingValueRow>(
    `SELECT key, value FROM settings WHERE school_id = ? AND key IN (${placeholders})`,
    [schoolId, ...keys],
  );
}

export async function upsertSchoolSetting(
  schoolId: string,
  key: string,
  value: string,
  dbExecutor: SettingsExecutor = knex,
): Promise<void> {
  await dbExecutor("settings")
    .insert({ key, value, school_id: schoolId })
    .onConflict(["key", "school_id"])
    .merge({ value });
}

export async function upsertSchoolSettings(
  schoolId: string,
  settings: Iterable<SchoolSettingInput>,
): Promise<void> {
  const rows = Array.from(settings);
  if (rows.length === 0) {
    return;
  }

  await knex.transaction(async (trx) => {
    for (const row of rows) {
      await upsertSchoolSetting(schoolId, row.key, row.value, trx);
    }
  });
}
