/**
 * Vitest global setup — ensures db.ts schema DDL runs before any test.
 * The import of `../backend/db` triggers all CREATE TABLE IF NOT EXISTS
 * statements in db.ts, so the test database is ready.
 */
import "../backend/db";
