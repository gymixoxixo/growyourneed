import fs from "fs";
import path from "path";

// Read i18n file
const i18nContent = fs.readFileSync("src/lib/i18n.ts", "utf-8");

// We need to extract the keys from each language section
function extractKeysFromSection(content, langPrefix) {
  // Find the language section
  const langPattern = new RegExp(
    `${langPrefix}:\\s*\\{\\s*translation:\\s*\\{`,
  );
  const startMatch = content.match(langPattern);
  if (!startMatch) {
    console.log(`Could not find ${langPrefix} section`);
    return new Set();
  }

  const startIdx = content.indexOf(startMatch[0]);
  // Now we need to find the end of this section by counting braces
  let braceCount = 0;
  let idx = startIdx;
  let foundFirst = false;
  let sectionStart = 0;

  // Find the 'translation: {' opening
  const translationIdx = content.indexOf("translation: {", startIdx);
  idx = translationIdx;

  for (; idx < content.length; idx++) {
    if (content[idx] === "{") {
      if (!foundFirst) {
        sectionStart = idx + 1;
        foundFirst = true;
      }
      braceCount++;
    }
    if (content[idx] === "}") {
      braceCount--;
      if (braceCount === 0 && foundFirst) break;
    }
  }

  const sectionText = content.substring(sectionStart, idx);

  // Parse sections and keys
  const definedKeys = new Set();
  let currentSection = "";
  let depth = 0;

  for (const line of sectionText.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed === "," || trimmed === "},") {
      if (trimmed === "},") {
        depth--;
        if (depth <= 0) {
          currentSection = "";
          depth = 0;
        }
      }
      continue;
    }

    // Section header: word: {
    const sectionMatch = trimmed.match(/^(\w[\w_]*):\s*\{/);
    if (sectionMatch && depth === 0) {
      currentSection = sectionMatch[1];
      depth = 1;
      continue;
    }

    if (currentSection && depth >= 1) {
      // Key: 'value' or key: "value" or 'key-name': 'value'
      const keyMatch = trimmed.match(/^'?([\w][\w-]*)'?:\s*['"`]/);
      if (keyMatch) {
        definedKeys.add(currentSection + "." + keyMatch[1]);
      }

      const opens = (trimmed.match(/\{/g) || []).length;
      const closes = (trimmed.match(/\}/g) || []).length;
      depth += opens - closes;

      if (depth <= 0) {
        currentSection = "";
        depth = 0;
      }
    }
  }

  return definedKeys;
}

// Extract keys for all 5 languages
const languages = ["en", "es", "fr", "ru", "ar"];
const keysByLang = {};

for (const lang of languages) {
  keysByLang[lang] = extractKeysFromSection(i18nContent, lang);
  console.log(`${lang}: ${keysByLang[lang].size} keys`);
}

// Scan code for used keys
function walkDir(dir) {
  let results = [];
  for (const f of fs.readdirSync(dir)) {
    const fp = path.join(dir, f);
    const stat = fs.statSync(fp);
    if (stat.isDirectory()) results = results.concat(walkDir(fp));
    else if (/\.(tsx?|ts)$/.test(f) && !f.includes("i18n")) results.push(fp);
  }
  return results;
}

const usedKeys = new Set();
for (const file of walkDir("src")) {
  const content = fs.readFileSync(file, "utf-8");
  const regex = /t\(['"]([a-z_][\w]*\.[\w_-]+)/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    usedKeys.add(match[1]);
  }
}
console.log(`\nUsed in code: ${usedKeys.size} unique keys\n`);

// Report missing keys per language
const enKeys = keysByLang["en"];

// First: used in code but not in EN (need to be added to all languages)
const missingFromEn = [...usedKeys].filter((k) => !enKeys.has(k)).sort();
if (missingFromEn.length > 0) {
  console.log("=== USED IN CODE BUT NOT DEFINED IN ANY LANGUAGE ===");
  missingFromEn.forEach((k) => console.log("  " + k));
  console.log(`Total: ${missingFromEn.length}\n`);
}

// Second: present in EN but missing from other languages
for (const lang of ["es", "fr", "ru", "ar"]) {
  const langKeys = keysByLang[lang];
  const missingFromLang = [...enKeys].filter((k) => !langKeys.has(k)).sort();
  if (missingFromLang.length > 0) {
    console.log(`=== MISSING FROM ${lang.toUpperCase()} (present in EN) ===`);
    missingFromLang.forEach((k) => console.log("  " + k));
    console.log(`Total: ${missingFromLang.length}\n`);
  } else {
    console.log(
      `=== ${lang.toUpperCase()}: Complete (all EN keys present) ===\n`,
    );
  }
}

// Third: present in other langs but not in EN (orphaned)
for (const lang of ["es", "fr", "ru", "ar"]) {
  const langKeys = keysByLang[lang];
  const orphaned = [...langKeys].filter((k) => !enKeys.has(k)).sort();
  if (orphaned.length > 0) {
    console.log(`=== ORPHANED IN ${lang.toUpperCase()} (not in EN) ===`);
    orphaned.forEach((k) => console.log("  " + k));
    console.log(`Total: ${orphaned.length}\n`);
  }
}
