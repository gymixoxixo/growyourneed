import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const readRepoFile = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

describe("parent profile query layer wires", () => {
  it("keeps parent profile reads and writes on async query helpers", () => {
    const route = readRepoFile("backend/routes/parent/profile.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qGet<ParentProfileRow>");
    expect(route).toContain("qGet<ParentUserIdRow>");
    expect(route).toContain("await qRun");
    expect(route).toContain("readEmailConflict");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
  });

  it("preserves school-scoped parent guards and selected-field updates", () => {
    const route = readRepoFile("backend/routes/parent/profile.ts");

    expect(route).toContain("school_id = ? AND role = 'parent'");
    expect(route).toContain("profileUpdateSchema.parse");
    expect(route).toContain("updates.join");
    expect(route).toContain("updated_at = CURRENT_TIMESTAMP");
  });
});
