#!/usr/bin/env node
/**
 * Agent: Orphan & Dead Code Cleanup Scanner
 * ──────────────────────────────────────────
 * Scans the project for:
 *   1. Stale duplicate directories (e.g. "provider copy")
 *   2. Backup / temp files (*.bak, *.tmp, *.temp)
 *   3. Bare console.log() calls in backend route files
 *   4. Empty catch blocks that silently swallow errors
 *   5. TODO / FIXME comments in source files
 *
 * Prints a structured report and exits 0 (report-only, never mutates files).
 *
 * Usage: node scripts/agents/cleanup.mjs [--fix-bak]
 *   --fix-bak   Deletes .bak files after reporting them (requires confirmation)
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import readline from "readline";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

const C = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
  blue: "\x1b[34m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};
const color = (c, t) => `${c}${t}${C.reset}`;
const stamp = () => color(C.gray, `[${new Date().toLocaleTimeString()}]`);

const FIX_BAK = process.argv.includes("--fix-bak");

// ── Utility: walk directory recursively ───────────────────────────────────────
function* walk(dir, skipDirs = new Set(["node_modules", ".git", "dist", "build", ".tmp"])) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield { type: "dir", name: entry.name, fullPath };
      yield* walk(fullPath, skipDirs);
    } else if (entry.isFile()) {
      yield { type: "file", name: entry.name, fullPath };
    }
  }
}

function rel(p) {
  return p.replace(ROOT + path.sep, "").replace(ROOT + "/", "");
}

// ── 1. Stale duplicate directories ───────────────────────────────────────────
const STALE_DIR_PATTERNS = [
  / copy$/i,
  / - copy$/i,
  /\.bak$/i,
  /\.old$/i,
  /\(copy\)/i,
];

function findStaleDirs() {
  const found = [];
  for (const entry of walk(ROOT)) {
    if (entry.type === "dir") {
      for (const pattern of STALE_DIR_PATTERNS) {
        if (pattern.test(entry.name)) {
          found.push(rel(entry.fullPath));
          break;
        }
      }
    }
  }
  return found;
}

// ── 2. Backup / temp files ───────────────────────────────────────────────────
const BACKUP_EXTS = new Set([".bak", ".tmp", ".temp", ".orig", ".swp", ".swo"]);

function findBackupFiles() {
  const found = [];
  for (const entry of walk(ROOT)) {
    if (entry.type === "file" && BACKUP_EXTS.has(path.extname(entry.name).toLowerCase())) {
      found.push({
        relPath: rel(entry.fullPath),
        fullPath: entry.fullPath,
        sizeKb: (fs.statSync(entry.fullPath).size / 1024).toFixed(1),
      });
    }
  }
  return found;
}

// ── 3. Console.log leaks in backend routes ───────────────────────────────────
const CONSOLE_LOG_RE = /\bconsole\.log\b/;

function findConsoleLeaks() {
  const found = [];
  const routesDir = path.join(ROOT, "backend", "routes");
  if (!fs.existsSync(routesDir)) return found;

  for (const entry of walk(routesDir)) {
    if (entry.type === "file" && /\.(ts|js|mjs)$/.test(entry.name)) {
      const lines = fs.readFileSync(entry.fullPath, "utf8").split("\n");
      lines.forEach((line, i) => {
        if (CONSOLE_LOG_RE.test(line) && !line.trim().startsWith("//")) {
          found.push({ file: rel(entry.fullPath), line: i + 1, text: line.trim() });
        }
      });
    }
  }
  return found;
}

// ── 4. Empty catch blocks ────────────────────────────────────────────────────
const EMPTY_CATCH_RE = /catch\s*\([^)]*\)\s*\{\s*\}/;

function findEmptyCatches() {
  const found = [];
  const srcDirs = [path.join(ROOT, "backend"), path.join(ROOT, "src")];
  for (const srcDir of srcDirs) {
    if (!fs.existsSync(srcDir)) continue;
    for (const entry of walk(srcDir)) {
      if (entry.type === "file" && /\.(ts|tsx|js|mjs)$/.test(entry.name)) {
        const src = fs.readFileSync(entry.fullPath, "utf8");
        if (EMPTY_CATCH_RE.test(src)) {
          const lines = src.split("\n");
          lines.forEach((line, i) => {
            if (EMPTY_CATCH_RE.test(line)) {
              found.push({ file: rel(entry.fullPath), line: i + 1, text: line.trim() });
            }
          });
        }
      }
    }
  }
  return found;
}

// ── 5. TODO / FIXME comments ─────────────────────────────────────────────────
const TODO_RE = /\b(TODO|FIXME|HACK|XXX)\b/i;

function findTodos() {
  const found = [];
  const srcDirs = [path.join(ROOT, "backend"), path.join(ROOT, "src")];
  for (const srcDir of srcDirs) {
    if (!fs.existsSync(srcDir)) continue;
    for (const entry of walk(srcDir)) {
      if (entry.type === "file" && /\.(ts|tsx|js|mjs)$/.test(entry.name)) {
        const lines = fs.readFileSync(entry.fullPath, "utf8").split("\n");
        lines.forEach((line, i) => {
          if (TODO_RE.test(line)) {
            found.push({ file: rel(entry.fullPath), line: i + 1, text: line.trim() });
          }
        });
      }
    }
  }
  return found;
}

// ── Run all checks ────────────────────────────────────────────────────────────
console.log(`\n${color(C.cyan, color(C.bold, "EduFlow Pro — Cleanup Scanner"))}\n`);

// 1. Stale dirs
console.log(color(C.bold, "─── 1. Stale / Duplicate Directories ─────────────────────"));
const staleDirs = findStaleDirs();
if (staleDirs.length === 0) {
  console.log(`  ${color(C.green, "✔")} None found`);
} else {
  for (const d of staleDirs) {
    console.log(`  ${color(C.red, "✖")} ${color(C.yellow, d)}  ${color(C.gray, "→ review and remove")}`);
  }
}

// 2. Backup files
console.log(`\n${color(C.bold, "─── 2. Backup / Temp Files ────────────────────────────────")}`);
const bakFiles = findBackupFiles();
if (bakFiles.length === 0) {
  console.log(`  ${color(C.green, "✔")} None found`);
} else {
  for (const f of bakFiles) {
    console.log(`  ${color(C.yellow, "⚠")} ${f.relPath}  ${color(C.gray, `${f.sizeKb} KB`)}`);
  }

  if (FIX_BAK) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(`\n  Delete ${bakFiles.length} .bak file(s)? [y/N] `, (answer) => {
      rl.close();
      if (answer.toLowerCase() === "y") {
        for (const f of bakFiles) {
          fs.unlinkSync(f.fullPath);
          console.log(`  ${color(C.green, "✔")} Deleted ${f.relPath}`);
        }
      } else {
        console.log(`  ${color(C.gray, "Skipped deletion.")}`);
      }
    });
  }
}

// 3. Console leaks
console.log(`\n${color(C.bold, "─── 3. console.log in Backend Routes ─────────────────────")}`);
const leaks = findConsoleLeaks();
if (leaks.length === 0) {
  console.log(`  ${color(C.green, "✔")} None found`);
} else {
  for (const l of leaks.slice(0, 20)) {
    console.log(`  ${color(C.yellow, "⚠")} ${color(C.gray, `${l.file}:${l.line}`)}  ${color(C.gray, l.text.slice(0, 80))}`);
  }
  if (leaks.length > 20) console.log(`  ${color(C.gray, `… and ${leaks.length - 20} more`)}`);
}

// 4. Empty catches
console.log(`\n${color(C.bold, "─── 4. Empty catch() Blocks ───────────────────────────────")}`);
const empties = findEmptyCatches();
if (empties.length === 0) {
  console.log(`  ${color(C.green, "✔")} None found`);
} else {
  for (const e of empties.slice(0, 15)) {
    console.log(`  ${color(C.yellow, "⚠")} ${color(C.gray, `${e.file}:${e.line}`)}  ${color(C.gray, e.text.slice(0, 80))}`);
  }
  if (empties.length > 15) console.log(`  ${color(C.gray, `… and ${empties.length - 15} more`)}`);
}

// 5. TODO / FIXME
console.log(`\n${color(C.bold, "─── 5. TODO / FIXME Comments ──────────────────────────────")}`);
const todos = findTodos();
if (todos.length === 0) {
  console.log(`  ${color(C.green, "✔")} None found`);
} else {
  for (const t of todos.slice(0, 20)) {
    console.log(`  ${color(C.blue, "ℹ")} ${color(C.gray, `${t.file}:${t.line}`)}  ${t.text.slice(0, 80)}`);
  }
  if (todos.length > 20) console.log(`  ${color(C.gray, `… and ${todos.length - 20} more`)}`);
}

// Summary
const issues = staleDirs.length + bakFiles.length + leaks.length + empties.length + todos.length;
console.log(`\n${color(C.bold, "─── Summary ────────────────────────────────────────────────")}`);
console.log(
  issues === 0
    ? `  ${color(C.green, color(C.bold, "✔ No issues found — project is clean."))}`
    : `  ${color(C.yellow, color(C.bold, `⚠ ${issues} item(s) found across ${[staleDirs.length > 0, bakFiles.length > 0, leaks.length > 0, empties.length > 0, todos.length > 0].filter(Boolean).length} category(s) — review above.`))}`,
);
console.log("");
