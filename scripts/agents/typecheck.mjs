#!/usr/bin/env node
/**
 * Agent: TypeScript Type-Check Watcher
 * ─────────────────────────────────────
 * Spawns `tsc --noEmit --watch --pretty false` as a managed child process.
 * Parses TypeScript error output and maintains a live error summary.
 * Writes .agent-logs/type-errors.json on every compiler pass.
 * Prints a status banner after each compile cycle.
 *
 * Usage: node scripts/agents/typecheck.mjs
 */

import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const LOG_DIR = path.join(ROOT, ".agent-logs");
const ERROR_FILE = path.join(LOG_DIR, "type-errors.json");
const TSC = process.platform === "win32" ? "tsc.cmd" : "tsc";

// Colours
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

// ── Error state ───────────────────────────────────────────────────────────────
let currentErrors = [];
let compileCount = 0;
let inCompilePass = false;
let passErrors = [];

// Error line regex: "path/to/file.ts(line,col): error TS####: message"
const ERROR_REGEX = /^(.+)\((\d+),(\d+)\): error (TS\d+): (.+)$/;

function flushPass() {
  currentErrors = passErrors;
  passErrors = [];
  compileCount++;
  inCompilePass = false;

  // Write JSON snapshot
  const snapshot = {
    ts: new Date().toISOString(),
    compileCount,
    errorCount: currentErrors.length,
    errors: currentErrors,
  };
  fs.writeFileSync(ERROR_FILE, JSON.stringify(snapshot, null, 2), "utf8");

  // Print summary banner
  if (currentErrors.length === 0) {
    console.log(
      `${stamp()} ${color(C.green, "✔")} TypeScript ${color(C.bold, "0 errors")} — pass #${compileCount}`,
    );
  } else {
    console.log(
      `${stamp()} ${color(C.red, "✖")} TypeScript ${color(C.red, color(C.bold, `${currentErrors.length} error${currentErrors.length !== 1 ? "s" : ""}`))} — pass #${compileCount}`,
    );
    // Show up to 5 errors
    currentErrors.slice(0, 5).forEach((e) => {
      console.log(
        `  ${color(C.gray, `${e.file}:${e.line}`)}  ${color(C.yellow, e.code)}  ${e.message}`,
      );
    });
    if (currentErrors.length > 5) {
      console.log(
        `  ${color(C.gray, `… and ${currentErrors.length - 5} more. See ${ERROR_FILE}`)}`
      );
    }
  }
}

// ── Spawn tsc ─────────────────────────────────────────────────────────────────
console.log(`\n${color(C.cyan, color(C.bold, "EduFlow Pro — TypeScript Watcher Agent"))}`);
console.log(color(C.gray, `Log: ${ERROR_FILE}`));
console.log(color(C.gray, "Press Ctrl+C to stop.\n"));

const tsc = spawn(TSC, ["--noEmit", "--watch", "--pretty", "false"], {
  cwd: ROOT,
  stdio: ["ignore", "pipe", "pipe"],
  shell: false,
});

tsc.stdout.setEncoding("utf8");
tsc.stderr.setEncoding("utf8");

function handleLine(line) {
  line = line.trim();
  if (!line) return;

  // Detect start of a new compile pass
  if (line.includes("Starting compilation in watch mode") || line.includes("File change detected")) {
    inCompilePass = true;
    passErrors = [];
    console.log(`${stamp()} ${color(C.cyan, "⟳")} Compiling…`);
    return;
  }

  // Detect end of a compile pass
  if (
    line.includes("Found 0 errors") ||
    line.includes("Found 1 error") ||
    /Found \d+ errors/.test(line)
  ) {
    flushPass();
    return;
  }

  // Parse error line
  const match = ERROR_REGEX.exec(line);
  if (match) {
    inCompilePass = true; // ensure we're tracking
    passErrors.push({
      file: match[1].replace(ROOT + path.sep, "").replace(ROOT + "/", ""),
      line: parseInt(match[2], 10),
      col: parseInt(match[3], 10),
      code: match[4],
      message: match[5],
    });
  }
}

let lineBuffer = "";

tsc.stdout.on("data", (chunk) => {
  lineBuffer += chunk;
  const lines = lineBuffer.split("\n");
  lineBuffer = lines.pop() ?? "";
  lines.forEach(handleLine);
});

tsc.stderr.on("data", (chunk) => {
  console.error(color(C.red, chunk.trim()));
});

tsc.on("close", (code) => {
  console.log(`${stamp()} ${color(C.gray, `tsc exited with code ${code}`)}`);
  process.exit(code ?? 0);
});

tsc.on("error", (err) => {
  console.error(`${color(C.red, "✖ Failed to spawn tsc:")} ${err.message}`);
  console.error(color(C.gray, "Make sure TypeScript is installed: pnpm install"));
  process.exit(1);
});

process.on("SIGINT", () => {
  tsc.kill();
  console.log(`\n${stamp()} ${color(C.gray, "TypeScript watcher stopped.")}`);
  process.exit(0);
});
