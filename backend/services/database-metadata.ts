import { qGet } from "../db-query";

export type DatabaseEngine = "PostgreSQL" | "SQLite";

interface CountValueRow {
  cnt: number | string;
}

interface DbSizeValueRow {
  size: number | string;
}

interface JournalModeValueRow {
  journal_mode: string;
}

function isPostgresDatabase(): boolean {
  return process.env.DB_CLIENT === "pg";
}

export function getDatabaseEngine(): DatabaseEngine {
  return isPostgresDatabase() ? "PostgreSQL" : "SQLite";
}

export async function getDatabaseTableCount(): Promise<number> {
  const row = isPostgresDatabase()
    ? await qGet<CountValueRow>(
        "SELECT count(*) as cnt FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'",
      )
    : await qGet<CountValueRow>(
        "SELECT count(*) as cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      );

  return Number(row?.cnt ?? 0);
}

export async function getDatabaseSizeBytes(): Promise<number> {
  const row = isPostgresDatabase()
    ? await qGet<DbSizeValueRow>("SELECT pg_database_size(current_database()) as size")
    : await qGet<DbSizeValueRow>(
        "SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()",
      );

  return Number(row?.size ?? 0);
}

export async function getDatabaseJournalMode(): Promise<string> {
  if (isPostgresDatabase()) {
    return "N/A";
  }

  const row = await qGet<JournalModeValueRow>("PRAGMA journal_mode");
  return (row?.journal_mode || "unavailable").toUpperCase();
}
