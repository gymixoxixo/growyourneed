import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const readRepoFile = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

describe("individual knowledge vault query layer wires", () => {
  it("keeps the route on async query helpers", () => {
    const route = readRepoFile("backend/routes/individual/knowledge-vault.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qGet<CountRow>");
    expect(route).toContain("qAll<KnowledgeVaultDocumentRow>");
    expect(route).toContain("qAll<KnowledgeVaultTrainingSourceRow>");
    expect(route).toContain("qAll<KnowledgeVaultTrainingJobRow>");
    expect(route).toContain("qAll<KnowledgeVaultEntityRow>");
    expect(route).toContain("qAll<KnowledgeVaultSearchRow>");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
  });

  it("normalizes aggregate rows for database portability", () => {
    const route = readRepoFile("backend/routes/individual/knowledge-vault.ts");

    expect(route).toContain("type NumericRowValue = number | string | null");
    expect(route).toContain("toFiniteNumber");
    expect(route).toContain("mapDocumentRow");
    expect(route).toContain("mapTrainingJobRow");
    expect(route).toContain("Promise.all");
  });
});
