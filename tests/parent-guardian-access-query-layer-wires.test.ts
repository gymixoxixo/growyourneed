import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

const parentRouteFiles = [
  "achievements.ts",
  "absences.ts",
  "assignments.ts",
  "attendance.ts",
  "behavior.ts",
  "children.ts",
  "conferences.ts",
  "exams.ts",
  "fees.ts",
  "forms.ts",
  "grades.ts",
  "health.ts",
  "schedule.ts",
  "transport.ts",
] as const;

describe("parent guardian access query-layer wires", () => {
  it("keeps guardian access on async shared query helpers", () => {
    const service = read("backend/services/guardian-access.ts");

    expect(service).toContain('from "../db-query"');
    expect(service).toContain("export async function listGuardianChildIds");
    expect(service).toContain("export async function listGuardianChildren");
    expect(service).toContain("export async function parentCanAccessStudent");
    expect(service).toContain("qAll<ChildIdRow>");
    expect(service).toContain("qAll<T>");
    expect(service).toContain("qGet<ChildIdRow>");
    expect(service).not.toContain('from "../db"');
    expect(service).not.toContain("db.prepare");
    expect(service).not.toContain("db.transaction");
  });

  it("awaits guardian checks in every parent route caller", () => {
    for (const file of parentRouteFiles) {
      const route = read(`backend/routes/parent/${file}`);

      if (route.includes("listGuardianChildIds(")) {
        expect(route).toContain("await listGuardianChildIds(");
      }

      if (route.includes("listGuardianChildren<")) {
        expect(route).toContain("await listGuardianChildren<");
      }

      if (route.includes("parentCanAccessStudent(")) {
        expect(route).toContain("await parentCanAccessStudent(");
      }
    }
  });

  it("keeps parent routes free of direct SQLite data access", () => {
    for (const file of parentRouteFiles) {
      const route = read(`backend/routes/parent/${file}`);

      expect(route).not.toContain('from "../../db"');
      expect(route).not.toContain("db.prepare");
      expect(route).not.toContain("db.transaction");
    }
  });
});
