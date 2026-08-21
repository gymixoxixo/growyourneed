import fs from "node:fs";
import path from "node:path";

/**
 * Vitest global setup - ensures db.ts schema DDL runs before any test.
 * Parallel workers get isolated SQLite files so API tests can run fast without
 * cross-worker table cleanup or write-lock collisions.
 */

const globalState = globalThis as typeof globalThis & {
  __eduflowTestDbInitialized?: boolean;
};

if (!process.env.DB_PATH) {
  const workerId = (
    process.env.VITEST_POOL_ID ??
    process.env.VITEST_WORKER_ID ??
    String(process.pid)
  ).replace(/[^a-zA-Z0-9_-]/g, "-");
  const testDbDir = path.join(process.cwd(), ".tmp", "vitest");
  const testDbPath = path.join(testDbDir, `school-${workerId}.db`);

  process.env.DB_PATH = testDbPath;

  if (!globalState.__eduflowTestDbInitialized) {
    fs.mkdirSync(testDbDir, { recursive: true });
    for (const suffix of ["", "-wal", "-shm"]) {
      fs.rmSync(`${testDbPath}${suffix}`, { force: true });
    }
  }
}

globalState.__eduflowTestDbInitialized = true;

await import("../backend/db");
