import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

// Collect all .tsx/.ts/.jsx files recursively
function collectFiles(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (['node_modules', '.git', 'dist', 'scripts'].includes(entry)) continue;
      collectFiles(full, files);
    } else if (/\.(tsx?|jsx?)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

// All Tailwind v4 class migration rules: [regex, replacement]
const rules = [
  // ── Gradient rename ──
  [/\bbg-gradient-to-/g, 'bg-linear-to-'],

  // ── Flex shorthand ──
  [/\bflex-shrink-0\b/g, 'shrink-0'],
  [/\bflex-shrink\b(?!-)/g, 'shrink'],
  [/\bflex-grow-0\b/g, 'grow-0'],
  [/\bflex-grow\b(?!-)/g, 'grow'],

  // ── Positioning logical properties: start-* → inset-s-*, end-* → inset-e-* ──
  // Uses lookbehind to avoid matching compound classes like items-start, justify-end
  // Matches after: whitespace, quote, backtick, brace, colon (variant prefix), or start of string
  [/(?<=[\s"'`{:])(-?)start-(\d+(?:\.\d+)?(?:\/\d+)?)\b/g, '$1inset-s-$2'],
  [/(?<=[\s"'`{:])(-?)end-(\d+(?:\.\d+)?(?:\/\d+)?)\b/g, '$1inset-e-$2'],
  [/(?<=[\s"'`{:])(-?)start-(auto|full|px)\b/g, '$1inset-s-$2'],
  [/(?<=[\s"'`{:])(-?)end-(auto|full|px)\b/g, '$1inset-e-$2'],

  // ── z-index: z-[N] → z-N ──
  [/\bz-\[(\d+)\]/g, 'z-$1'],

  // ── Duration: duration-[Nms] → duration-N ──
  [/\bduration-\[(\d+)ms\]/g, 'duration-$1'],

  // ── Border radius: rounded-[2rem] → rounded-4xl ──
  [/\brounded-\[2rem\]/g, 'rounded-4xl'],

  // ── Aspect ratio: aspect-[M/N] → aspect-M/N ──
  [/\baspect-\[(\d+\/\d+)\]/g, 'aspect-$1'],

  // ── Tracking: tracking-[0.1em] → tracking-widest ──
  [/\btracking-\[0\.1em\]/g, 'tracking-widest'],

  // ── Easing: ease-[cubic-bezier(.4,0,.2,1)] → ease-in-out ──
  [/\bease-\[cubic-bezier\(\.4,0,\.2,1\)\]/g, 'ease-in-out'],

  // ── Negative inset: inset-[-3px] → -inset-0.75 ──
  [/\binset-\[-3px\]/g, '-inset-0.75'],

  // ── 1px arbitrary → px keyword ──
  [/\b(w|h|p|m|gap|border|top|bottom|left|right|inset)-\[1px\]/g, '$1-px'],
  [/\b(pt|pb|ps|pe|px|py|mt|mb|ms|me|mx|my)-\[1px\]/g, '$1-px'],

  // ── top-[1px] → top-px ──
  [/\btop-\[1px\]/g, 'top-px'],

  // ── Small px → spacing scale ──
  [/\b(w|h|gap)-\[2px\]/g, '$1-0.5'],
  [/\b(w|h|gap)-\[3px\]/g, '$1-0.75'],

  // ── Specific size conversions (from error messages) ──
  // px conversions: N px → N/4 spacing units
  [/\bmin-w-\[60px\]/g, 'min-w-15'],
  [/\bmin-h-\[36px\]/g, 'min-h-9'],
  [/\bmin-h-\[100px\]/g, 'min-h-25'],
  [/\bmin-h-\[120px\]/g, 'min-h-30'],
  [/\bmin-h-\[400px\]/g, 'min-h-100'],
  [/\bmax-h-\[100px\]/g, 'max-h-25'],
  [/\bmax-w-\[80px\]/g, 'max-w-20'],
  [/\bmax-w-\[260px\]/g, 'max-w-65'],
  [/\bmax-w-\[1500px\]/g, 'max-w-375'],

  // rem → spacing scale (1rem = 4 units)
  [/\b(w|h)-\[1rem\]/g, '$1-4'],
  [/\bw-\[17rem\]/g, 'w-68'],
  [/\b(w|h|max-w)-\[18rem\]/g, '$1-72'],
  [/\bmax-w-\[21rem\]/g, 'max-w-84'],
  [/\bmax-w-\[22rem\]/g, 'max-w-88'],
  [/\bmax-w-\[23rem\]/g, 'max-w-92'],
  [/\b(w|h)-\[24rem\]/g, '$1-96'],
  [/\bmax-w-\[25rem\]/g, 'max-w-100'],
  [/\bmax-w-\[26rem\]/g, 'max-w-104'],
  [/\b(w|h)-\[30rem\]/g, '$1-120'],

  // Padding rem conversions
  [/\bpt-\[3\.25rem\]/g, 'pt-13'],
  [/\bpt-\[4\.5rem\]/g, 'pt-18'],
  [/\bpb-\[1\.25rem\]/g, 'pb-5'],
  [/\bpb-\[1\.5rem\]/g, 'pb-6'],
];

// ──────────────────────────────────────────
const srcDir = 'src';
const files = collectFiles(srcDir);
let totalChanges = 0;
let filesChanged = 0;

for (const file of files) {
  let content = readFileSync(file, 'utf-8');
  const original = content;

  for (const [regex, replacement] of rules) {
    // Reset regex lastIndex for global regexes
    regex.lastIndex = 0;
    content = content.replace(regex, replacement);
  }

  if (content !== original) {
    writeFileSync(file, content, 'utf-8');
    const lines = countChangedLines(original, content);
    console.log(`  ✓ ${file} (${lines} lines changed)`);
    totalChanges += lines;
    filesChanged++;
  }
}

console.log(`\n✅ Done: ${totalChanges} lines changed across ${filesChanged} files (${files.length} scanned)`);

function countChangedLines(a, b) {
  const aL = a.split('\n');
  const bL = b.split('\n');
  let c = 0;
  for (let i = 0; i < Math.max(aL.length, bL.length); i++) {
    if (aL[i] !== bL[i]) c++;
  }
  return c;
}
