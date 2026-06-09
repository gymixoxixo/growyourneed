import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const readRepoFile = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

describe("parent forms query layer wires", () => {
  it("keeps the parent forms route on async query helpers", () => {
    const route = readRepoFile("backend/routes/parent/forms.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qAll<ParentPermissionFormRow>");
    expect(route).toContain("qAll<ParentPermissionFormResponseRow>");
    expect(route).toContain("qGet<ParentPermissionFormResponseRow>");
    expect(route).toContain("qGet<ParentFormIdRow>");
    expect(route).toContain("await qRun");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
  });

  it("preserves form status, guardian scope, duplicate, and read-back checks", () => {
    const route = readRepoFile("backend/routes/parent/forms.ts");

    expect(route).toContain("readActiveForm");
    expect(route).toContain("status = 'active'");
    expect(route).toContain("parentCanAccessStudent");
    expect(route).toContain('"forms"');
    expect(route).toContain("readExistingFormResponse");
    expect(route).toContain("Already responded to this form");
    expect(route).toContain("const response = await getFormResponse");
  });
});
