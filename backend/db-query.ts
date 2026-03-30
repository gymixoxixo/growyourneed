/**
 * backend/db-query.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Async database query helpers built on Knex.
 *
 * Supports both SQLite (development) and PostgreSQL (production) through the
 * same API. Knex normalises parameter placeholders automatically:
 *   - SQLite3:    `?` placeholders
 *   - PostgreSQL: `$1, $2, ...` placeholders  ← Knex converts for us
 *
 * Raw-result normalisation:
 *   - knex/sqlite3:  knex.raw() returns  [ rows[], metadata[] ]
 *   - knex/pg:       knex.raw() returns  { rows: Row[], rowCount: number }
 *
 * Usage in route files:
 *   import { qAll, qGet, qRun, knex } from '../db-query';
 *
 *   const students = await qAll<StudentRow>(
 *     'SELECT * FROM students WHERE school_id = ?',
 *     [req.user.school_id]
 *   );
 *
 *   const student = await qGet<StudentRow>(
 *     'SELECT * FROM students WHERE id = ? AND school_id = ?',
 *     [id, req.user.school_id]
 *   );
 *
 *   await qRun(
 *     'INSERT INTO students (id, name, school_id) VALUES (?, ?, ?)',
 *     [uuid, name, schoolId]
 *   );
 *
 *   // Or use the Knex query builder directly for complex queries:
 *   const rows = await knex('students')
 *     .where({ school_id: req.user.school_id })
 *     .orderBy('name') as StudentRow[];
 */

import knex from "./db-knex";

export { knex };

// ─────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Normalise the result from knex.raw() into a plain array of row objects. */
function extractRows<T extends object>(result: unknown): T[] {
  // PostgreSQL driver (pg): { rows: T[], rowCount: number, ... }
  if (result !== null && typeof result === "object" && "rows" in result) {
    return (result as { rows: T[] }).rows;
  }
  // SQLite3 driver via knex: [T[], metadata[]] – first element is the rows array
  if (Array.isArray(result)) {
    const first = (result as unknown[])[0];
    if (Array.isArray(first)) return first as T[];
    // Some versions return a flat array of rows
    return result as T[];
  }
  return [];
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Execute a SELECT (or any) raw SQL and return all matching rows.
 *
 * @param sql    SQL string with `?` positional placeholders
 * @param params Array of values to bind
 */
export async function qAll<T extends object>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await knex.raw(sql, params);
  return extractRows<T>(result);
}

/**
 * Execute a raw SQL query and return the first row, or `undefined` if no rows.
 *
 * @param sql    SQL string with `?` positional placeholders
 * @param params Array of values to bind
 */
export async function qGet<T extends object>(
  sql: string,
  params: unknown[] = [],
): Promise<T | undefined> {
  const rows = await qAll<T>(sql, params);
  return rows[0];
}

/**
 * Execute a raw INSERT / UPDATE / DELETE statement, returning nothing.
 * Throws on SQL errors (caught upstream by `catchAsync`).
 *
 * @param sql    SQL string with `?` positional placeholders
 * @param params Array of values to bind
 */
export async function qRun(sql: string, params: unknown[] = []): Promise<void> {
  await knex.raw(sql, params);
}

// ─────────────────────────────────────────────────────────────────────────────
// Knex query-builder helpers (for new code / converted routes)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch a single row by primary key and school_id.
 * Returns the row typed as T, or undefined if not found.
 */
export async function findById<T extends object>(
  table: string,
  id: string,
  schoolId: string,
): Promise<T | undefined> {
  const row = await knex(table).where({ id, school_id: schoolId }).first();
  return row as T | undefined;
}

/**
 * Fetch all rows for a school, ordered by created_at DESC.
 */
export async function findAll<T extends object>(
  table: string,
  schoolId: string,
  extra?: Record<string, unknown>,
): Promise<T[]> {
  const rows = await knex(table)
    .where({ school_id: schoolId, ...extra })
    .orderBy("created_at", "desc");
  return rows as T[];
}

/**
 * Count rows matching given conditions.
 */
export async function countWhere(
  table: string,
  where: Record<string, unknown>,
): Promise<number> {
  const result = await knex(table).where(where).count("* as count").first();
  if (!result) return 0;
  // pg returns bigint string, sqlite returns number
  return Number((result as { count: string | number }).count);
}
