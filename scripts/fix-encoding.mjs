/**
 * Fix double-encoded UTF-8 characters across source files.
 * These appear when UTF-8 bytes are misinterpreted as Windows-1252 and re-encoded.
 *
 * Usage: node scripts/fix-encoding.mjs [--dry-run]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DRY_RUN = process.argv.includes("--dry-run");

// Mapping: double-encoded string → correct character
// Built from UTF-8 → Windows-1252 → UTF-8 double-encoding chain
const MOJIBAKE_MAP = [
  // Box drawing ─ (U+2500): UTF8 e2 94 80 → CP1252 â(E2) "(94) €(80)
  ["\u00e2\u201c\u20ac", "\u2500"],
  // Em-dash — (U+2014): UTF8 e2 80 94 → CP1252 â(E2) €(80) "(94)
  ["\u00e2\u20ac\u201c", "\u2014"],
  // Ellipsis … (U+2026): UTF8 e2 80 a6 → CP1252 â(E2) €(80) ¦(A6)
  ["\u00e2\u20ac\u00a6", "\u2026"],
  // Right arrow → (U+2192): UTF8 e2 86 92 → CP1252 â(E2) †(86) '(92)
  ["\u00e2\u2020\u2019", "\u2192"],
  // Middle dot · (U+00B7): UTF8 c2 b7 → CP1252 Â(C2) ·(B7)
  ["\u00c2\u00b7", "\u00b7"],
  // 👋 (U+1F44B): UTF8 f0 9f 91 8b → CP1252 ð(F0) Ÿ(9F) '(91) ‹(8B)
  ["\u00f0\u0178\u2018\u2039", "\u{1F44B}"],
  // 📊 (U+1F4CA): UTF8 f0 9f 93 8a → CP1252 ð Ÿ " Š
  ["\u00f0\u0178\u201c\u0160", "\u{1F4CA}"],
  // En-dash – (U+2013): UTF8 e2 80 93 → CP1252 â(E2) €(80) "(93)
  ["\u00e2\u20ac\u201c", "\u2013"], // already handled by em-dash above if same pattern
  // Left single quote ' (U+2018): UTF8 e2 80 98 → CP1252 â €˜
  ["\u00e2\u20ac\u02dc", "\u2018"],
  // Right single quote ' (U+2019): UTF8 e2 80 99 → CP1252 â €™
  ["\u00e2\u20ac\u2122", "\u2019"],
  // Left double quote " (U+201C): UTF8 e2 80 9c → CP1252 â €œ
  ["\u00e2\u20ac\u0153", "\u201c"],
  // Right double quote " (U+201D): UTF8 e2 80 9d → CP1252 â € (9D is undefined in CP1252)
  // Skip — 0x9D is not defined in CP1252
];

function walkDir(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (
      entry.isDirectory() &&
      !entry.name.startsWith(".") &&
      entry.name !== "node_modules"
    ) {
      results.push(...walkDir(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results;
}

let totalFixed = 0;
const files = walkDir(path.join(ROOT, "src"), [".tsx", ".ts"]);

for (const filePath of files) {
  let content = fs.readFileSync(filePath, "utf-8");
  let changed = false;

  for (const [broken, correct] of MOJIBAKE_MAP) {
    if (content.includes(broken)) {
      const count = content.split(broken).length - 1;
      content = content.replaceAll(broken, correct);
      changed = true;
      const rel = path.relative(ROOT, filePath);
      console.log(
        `  ${rel}: replaced ${count}x "${broken}" → "${correct}" (U+${correct.codePointAt(0).toString(16).toUpperCase()})`,
      );
    }
  }

  if (changed) {
    if (!DRY_RUN) {
      fs.writeFileSync(filePath, content, "utf-8");
    }
    totalFixed++;
  }
}

console.log(`\n${DRY_RUN ? "[DRY RUN] " : ""}Fixed ${totalFixed} file(s).`);
