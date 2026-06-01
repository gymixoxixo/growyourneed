#!/usr/bin/env node
/**
 * Agent: Health Monitor
 * ─────────────────────
 * Polls GET /api/health every 60 seconds.
 * Checks school.db-wal size and warns if > 50 MB.
 * Writes structured JSONL to .agent-logs/monitor.jsonl
 * Prints colour-coded status to terminal.
 *
 * Usage: node scripts/agents/monitor.mjs [--port 5000] [--interval 60]
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const LOG_DIR = path.join(ROOT, ".agent-logs");
const LOG_FILE = path.join(LOG_DIR, "monitor.jsonl");
const WAL_FILE = path.join(ROOT, "school.db-wal");
const WAL_WARN_BYTES = 50 * 1024 * 1024; // 50 MB

// ── Parse CLI args ────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const portArg = args[args.indexOf("--port") + 1];
const intervalArg = args[args.indexOf("--interval") + 1];
const PORT = portArg ? parseInt(portArg, 10) : 5000;
const INTERVAL_MS = intervalArg ? parseInt(intervalArg, 10) * 1000 : 60_000;
const BASE_URL = `http://localhost:${PORT}/api`;

// ── Colours ───────────────────────────────────────────────────────────────────
const C = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};

function color(c, text) {
  return `${c}${text}${C.reset}`;
}

// ── Ensure log directory ──────────────────────────────────────────────────────
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

function appendLog(entry) {
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n";
  fs.appendFileSync(LOG_FILE, line, "utf8");
}

function stamp() {
  return color(C.gray, `[${new Date().toLocaleTimeString()}]`);
}

// ── Health check ──────────────────────────────────────────────────────────────
async function checkHealth() {
  const start = Date.now();
  try {
    const res = await fetch(`${BASE_URL}/health`, {
      signal: AbortSignal.timeout(8000),
    });
    const latencyMs = Date.now() - start;
    const body = res.ok ? await res.json().catch(() => ({})) : {};
    const db = body?.data?.database ?? body?.database ?? "unknown";
    const redis = body?.data?.redis ?? body?.redis ?? "unknown";
    const status = res.ok ? "ok" : "degraded";

    const icon = status === "ok" ? color(C.green, "●") : color(C.yellow, "●");
    const dbIcon = db === "connected" ? color(C.green, "db:connected") : color(C.red, `db:${db}`);
    const redisIcon =
      redis === "connected"
        ? color(C.green, "redis:connected")
        : redis === "disabled"
          ? color(C.gray, "redis:disabled")
          : color(C.yellow, `redis:${redis}`);

    console.log(
      `${stamp()} ${icon} ${color(C.bold, "Health")} ${color(C.cyan, `${latencyMs}ms`)}  ${dbIcon}  ${redisIcon}  HTTP ${res.status}`,
    );

    appendLog({ type: "health", status, httpStatus: res.status, latencyMs, db, redis });
    return { status, db, redis, latencyMs };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const msg = err instanceof Error ? err.message : String(err);
    console.log(
      `${stamp()} ${color(C.red, "●")} ${color(C.bold, "Health")} ${color(C.red, "UNREACHABLE")}  ${color(C.gray, msg)}`,
    );
    appendLog({ type: "health", status: "unreachable", error: msg, latencyMs });
    return { status: "unreachable", latencyMs };
  }
}

// ── WAL size check ────────────────────────────────────────────────────────────
function checkWal() {
  try {
    if (!fs.existsSync(WAL_FILE)) return;
    const { size } = fs.statSync(WAL_FILE);
    const sizeMb = (size / (1024 * 1024)).toFixed(1);
    if (size > WAL_WARN_BYTES) {
      console.log(
        `${stamp()} ${color(C.yellow, "⚠")} WAL journal is ${color(C.yellow, `${sizeMb} MB`)} — consider running the DB Maintain agent`,
      );
      appendLog({ type: "wal_warn", sizeBytes: size, sizeMb: parseFloat(sizeMb) });
    } else {
      appendLog({ type: "wal_ok", sizeBytes: size, sizeMb: parseFloat(sizeMb) });
    }
  } catch (_) {
    // WAL file not accessible — SQLite may not be in use
  }
}

// ── Metrics check (optional endpoint) ────────────────────────────────────────
async function checkMetrics() {
  try {
    const res = await fetch(`${BASE_URL}/metrics`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return;
    const body = await res.json().catch(() => null);
    if (!body) return;
    const m = body?.data ?? body;
    if (typeof m?.errorRate === "number" && m.errorRate > 5) {
      console.log(
        `${stamp()} ${color(C.yellow, "⚠")} Error rate elevated: ${color(C.yellow, `${m.errorRate.toFixed(1)}%`)}`,
      );
      appendLog({ type: "metrics_warn", errorRate: m.errorRate });
    }
  } catch (_) {
    // /api/metrics may not always be exposed — not critical
  }
}

// ── Main loop ─────────────────────────────────────────────────────────────────
console.log(
  `\n${color(C.cyan, color(C.bold, "EduFlow Pro — Health Monitor Agent"))}`,
);
console.log(
  `${color(C.gray, `Polling ${BASE_URL}/health every ${INTERVAL_MS / 1000}s`)}`,
);
console.log(
  `${color(C.gray, `Log: ${LOG_FILE}`)}`,
);
console.log(color(C.gray, "Press Ctrl+C to stop.\n"));

async function tick() {
  await checkHealth();
  checkWal();
  await checkMetrics();
}

// Run immediately then on interval
tick();
setInterval(tick, INTERVAL_MS);

// Keep process alive
process.on("SIGINT", () => {
  console.log(`\n${stamp()} ${color(C.gray, "Monitor agent stopped.")} `);
  process.exit(0);
});
