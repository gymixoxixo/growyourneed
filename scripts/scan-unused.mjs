import fs from 'fs';
import path from 'path';

function scan(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist') {
      results.push(...scan(full));
    } else if (entry.isFile() && /\.(tsx?|jsx?)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const files = scan('src');
let total = 0;

for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  const lines = code.split('\n');

  // Find named imports: import { A, B } from 'x' and import type { A } from 'x'
  const importRe = /import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g;
  let m;
  while ((m = importRe.exec(code)) !== null) {
    const names = m[1].split(',').map(n => {
      let cleaned = n.trim().replace(/^type\s+/, '');
      const parts = cleaned.split(/\s+as\s+/);
      return parts[parts.length - 1].trim();
    }).filter(Boolean);

    for (const name of names) {
      if (!name) continue;
      const nameRe = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
      let usageCount = 0;
      for (let i = 0; i < lines.length; i++) {
        if (/^\s*import\s/.test(lines[i])) continue;
        if (nameRe.test(lines[i])) usageCount++;
      }
      if (usageCount === 0) {
        const rel = path.relative('src', file).replace(/\\/g, '/');
        console.log(`${rel} -> ${name}`);
        total++;
      }
    }
  }

  // Check default import from react-hot-toast
  const toastMatch = /import\s+(\w+)\s+from\s+['"]react-hot-toast['"]/.exec(code);
  if (toastMatch) {
    const name = toastMatch[1];
    const nameRe = new RegExp('\\b' + name + '\\b');
    let usage = 0;
    for (const line of lines) {
      if (/^\s*import\s/.test(line)) continue;
      if (nameRe.test(line)) usage++;
    }
    if (usage === 0) {
      const rel = path.relative('src', file).replace(/\\/g, '/');
      console.log(`${rel} -> ${name} (default)`);
      total++;
    }
  }

  // Check React named imports (useState, useMemo, etc.)
  const reactMatch = /import\s+(?:React\s*,\s*)?\{([^}]+)\}\s+from\s+['"]react['"]/.exec(code);
  if (reactMatch) {
    const names = reactMatch[1].split(',').map(n => n.trim()).filter(Boolean);
    for (const name of names) {
      const nameRe = new RegExp('\\b' + name + '\\b');
      let usage = 0;
      for (const line of lines) {
        if (/^\s*import\s/.test(line)) continue;
        if (nameRe.test(line)) usage++;
      }
      if (usage === 0) {
        const rel = path.relative('src', file).replace(/\\/g, '/');
        console.log(`${rel} -> ${name} (react)`);
        total++;
      }
    }
  }
}

console.log('---');
console.log(`Total unused: ${total}`);
