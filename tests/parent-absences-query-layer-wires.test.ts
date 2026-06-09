import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const readRepoFile = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

describe("parent absences query layer wires", () => {
  it("keeps the safe-arrival route on async query helpers", () => {
    const route = readRepoFile("backend/routes/parent/absences.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qAll<ParentAbsenceReportRow>");
    expect(route).toContain("qGet<ParentAbsenceReportRow>");
    expect(route).toContain("qGet<ParentAbsenceIdRow>");
    expect(route).toContain("await qRun");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
  });

  it("preserves guardian scoping, duplicate checks, and pending-only cancellation", () => {
    const route = readRepoFile("backend/routes/parent/absences.ts");

    expect(route).toContain("parentCanAccessStudent");
    expect(route).toContain('"absences"');
    expect(route).toContain("readExistingAbsenceReport");
    expect(route).toContain("Absence already reported for this date");
    expect(route).toContain('report.status !== "pending"');
  });
});
