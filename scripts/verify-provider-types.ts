import fs from "fs";
import path from "path";
import ts from "typescript";

const repoRoot = process.cwd();

const includedPaths = [
  "shared/provider.ts",
  "backend/routes/provider",
  "backend/routes/health.ts",
  "backend/services/provider",
  "backend/services/provider-console.ts",
  "backend/validations/provider.ts",
  "src/pages/provider",
  "src/types/provider.ts",
];

const legacyProviderHooksPath = path.join(repoRoot, "src/hooks/provider");

function collectTypeScriptFiles(targetPath: string): string[] {
  if (!fs.existsSync(targetPath)) {
    return [];
  }

  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    return /\.(ts|tsx)$/.test(targetPath) ? [targetPath] : [];
  }

  return fs
    .readdirSync(targetPath, { withFileTypes: true })
    .flatMap((entry) => {
      const nextPath = path.join(targetPath, entry.name);
      if (entry.isDirectory()) {
        return collectTypeScriptFiles(nextPath);
      }
      return /\.(ts|tsx)$/.test(entry.name) ? [nextPath] : [];
    });
}

function toRelative(filePath: string) {
  return path.relative(repoRoot, filePath).replace(/\\/g, "/");
}

function lineColumn(
  sourceFile: ts.SourceFile,
  position: number,
): { line: number; column: number } {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(position);
  return { line: line + 1, column: character + 1 };
}

function collectTypeDebtFindings(filePath: string): string[] {
  const sourceText = fs.readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const findings: string[] = [];

  const tsIgnorePattern = /@ts-ignore/g;
  let tsIgnoreMatch: RegExpExecArray | null;
  while ((tsIgnoreMatch = tsIgnorePattern.exec(sourceText)) !== null) {
    const { line, column } = lineColumn(sourceFile, tsIgnoreMatch.index);
    findings.push(
      `${toRelative(filePath)}:${line}:${column} contains @ts-ignore`,
    );
  }

  const visit = (node: ts.Node) => {
    if (
      node.kind === ts.SyntaxKind.AnyKeyword ||
      node.kind === ts.SyntaxKind.UnknownKeyword
    ) {
      const { line, column } = lineColumn(sourceFile, node.getStart(sourceFile));
      findings.push(
        `${toRelative(filePath)}:${line}:${column} uses ${
          node.kind === ts.SyntaxKind.AnyKeyword ? "any" : "unknown"
        }`,
      );
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return findings;
}

const filesToScan = includedPaths.flatMap((entry) =>
  collectTypeScriptFiles(path.join(repoRoot, entry)),
);

const findings = filesToScan.flatMap((filePath) => collectTypeDebtFindings(filePath));

if (fs.existsSync(legacyProviderHooksPath)) {
  const legacyHookFiles = collectTypeScriptFiles(legacyProviderHooksPath);
  if (legacyHookFiles.length > 0) {
    findings.push(
      `src/hooks/provider still contains legacy hook files: ${legacyHookFiles
        .map((filePath) => toRelative(filePath))
        .join(", ")}`,
    );
  }
}

if (findings.length > 0) {
  console.error("Provider type-debt audit failed:\n");
  for (const finding of findings) {
    console.error(`- ${finding}`);
  }
  process.exit(1);
}

console.log(
  `Provider type-debt audit passed across ${filesToScan.length} TypeScript files.`,
);
