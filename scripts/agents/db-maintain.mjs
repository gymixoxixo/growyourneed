#!/usr/bin/env node
/**
 * Agent: Database Maintenance
 * ────────────────────────────
 * Targets the local SQLite database (school.db).
 * On startup: runs PRAGMA integrity_check and PRAGMA optimize.
 * Every 5 minutes: runs PRAGMA wal_checkpoint(TRUNCATE) to keep the WAL small.
 * Gracefully skips if DB_CLIENT=pg (PostgreSQL mode has no WAL to manage).
 * Logs all results to .agent-logs/db.jsonl
 *
 * Usage: node scripts/agents/db-maintain.mjs [--interval 300]
 */

import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const LOG_DIR = path.join(ROOT, ".agent-logs");
const LOG_FILE = path.join(LOG_DIR, "db.jsonl");

const args = process.argv.slice(2);
const intervalArg = args[args.indexOf("--interval") + 1];
const INTERVAL_MS = intervalArg ? parseInt(intervalArg, 10) * 1000 : 5 * 60 * 1000; // 5 min

const C = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};
const color = (c, t) => `${c}${t}${C.reset}`;
const stamp = () => color(C.gray, `[${new Date().toLocaleTimeString()}]`);

if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

function appendLog(entry) {
  fs.appendFileSync(
    LOG_FILE,
    JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n",
    "utf8",
  );
}

// ── Skip check ────────────────────────────────────────────────────────────────
const dbClient = process.env.DB_CLIENT ?? "sqlite3";
if (dbClient === "pg") {
  console.log(
    `${stamp()} ${color(C.gray, "DB_CLIENT=pg — SQLite maintenance skipped. Agent is a no-op in PostgreSQL mode.")}`,
  );
  appendLog({ type: "skipped", reason: "pg_mode" });
  setInterval(() => {
    console.log(`${stamp()} ${color(C.gray, "No-op (PostgreSQL mode).")}`);
    appendLog({ type: "noop", reason: "pg_mode" });
  }, INTERVAL_MS);
  process.on("SIGINT", () => process.exit(0));
  // Keep alive
  await new Promise(() => {});
}

// ── Open database ─────────────────────────────────────────────────────────────
const DB_PATH = process.env.DB_PATH ?? path.join(ROOT, "school.db");

let db;
try {
  db = new Database(DB_PATH, { readonly: false, fileMustExist: true });
  console.log(`\n${color(C.cyan, color(C.bold, "EduFlow Pro — DB Maintenance Agent"))}`);
  console.log(color(C.gray, `Database: ${DB_PATH}`));
  console.log(color(C.gray, `Checkpoint interval: ${INTERVAL_MS / 1000}s`));
  console.log(color(C.gray, `Log: ${LOG_FILE}`));
  console.log(color(C.gray, "Press Ctrl+C to stop.\n"));
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`${color(C.red, "✖ Cannot open database:")} ${msg}`);
  appendLog({ type: "error", stage: "open", error: msg });
  process.exit(1);
}

// ── Integrity check ──────────────────────────────────────────────────────────
function runIntegrityCheck() {
  try {
    const start = Date.now();
    const rows = db.prepare("PRAGMA integrity_check").all();
    const ms = Date.now() - start;
    const firstRow = rows[0];
    const result =
      firstRow && typeof firstRow === "object" && "integrity_check" in firstRow
        ? String(firstRow.integrity_check)
        : "ok";

    if (result === "ok") {
      console.log(
        `${stamp()} ${color(C.green, "✔")} integrity_check  ${color(C.green, "ok")}  ${color(C.gray, `${ms}ms`)}`,
      );
      appendLog({ type: "integrity_check", result: "ok", ms });
    } else {
      console.log(`${stamp()} ${color(C.red, "✖")} integrity_check  ${color(C.red, result)}`);
      appendLog({ type: "integrity_check", result, ms });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`${stamp()} ${color(C.red, "✖ integrity_check failed:")} ${msg}`);
    appendLog({ type: "integrity_check", result: "error", error: msg });
  }
}

// ── Optimize ─────────────────────────────────────────────────────────────────
function runOptimize() {
  try {
    db.prepare("PRAGMA optimize").run();
    appendLog({ type: "optimize", result: "ok" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog({ type: "optimize", result: "error", error: msg });
  }
}

// ── WAL checkpoint ────────────────────────────────────────────────────────────
function runCheckpoint() {
  try {
    const walPath = DB_PATH + "-wal";
    let walSizeMb = 0;
    if (fs.existsSync(walPath)) {
      walSizeMb = parseFloat((fs.statSync(walPath).size / (1024 * 1024)).toFixed(1));
    }

    const start = Date.now();
    const result = db.pragma("wal_checkpoint(TRUNCATE)");
    const ms = Date.now() - start;

    // result is array of rows: [{ busy, log, checkpointed }]
    const row = Array.isArray(result) && result.length > 0 ? result[0] : {};
    const busy = row.busy ?? 0;
    const log = row.log ?? 0;
    const checkpointed = row.checkpointed ?? 0;

    const icon = busy === 0 ? color(C.green, "✔") : color(C.yellow, "⚠");
    const busyStr = busy > 0 ? color(C.yellow, ` (${busy} busy reader(s))`) : "";
    console.log(
      `${stamp()} ${icon} wal_checkpoint  pages_written:${checkpointed}/${log}${busyStr}  wal_was:${walSizeMb}MB  ${color(C.gray, `${ms}ms`)}`,
    );
    appendLog({ type: "checkpoint", busy, log, checkpointed, walSizeMb, ms });

    runOptimize();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`${stamp()} ${color(C.red, "✖ checkpoint failed:")} ${msg}`);
    appendLog({ type: "checkpoint", result: "error", error: msg });
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────
runIntegrityCheck();
runCheckpoint();

const timer = setInterval(runCheckpoint, INTERVAL_MS);

process.on("SIGINT", () => {
  clearInterval(timer);
  try {
    db.close();
  } catch (_) {}
  console.log(`\n${stamp()} ${color(C.gray, "DB maintenance agent stopped.")}`);
  process.exit(0);
});
