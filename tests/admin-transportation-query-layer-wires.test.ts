import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin transportation query-layer wiring", () => {
  it("keeps the school-scoped admin transportation route on the shared query layer", () => {
    const route = read("backend/routes/transportation.ts");

    expect(route).toContain('import { knex, qAll, qGet, qRun } from "../db-query"');
    expect(route).toContain("qAll<AdminTransportationRoute>");
    expect(route).toContain("qGet<AdminTransportationRoute>");
    expect(route).toContain("qGet<IdRow>");
    expect(route).toContain("qGet<ExistingAssignmentRow>");
    expect(route).toContain("qGet<AssignmentIdentityRow>");
    expect(route).toContain("await qRun(");
    expect(route).toContain("await knex.transaction");
    expect(route).toContain("await listTransportAssignmentsForSchool");
    expect(route).toContain("await assertStudentAndRouteBelongToSchool");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("emitTransportLocationUpdated");
    expect(route).toContain("transport.assignment.updated");
    expect(route).toContain("transport.route.updated");

    expect(route).not.toContain('from "../db"');
    expect(route).not.toContain("db.prepare");
    expect(route).not.toContain("db.transaction");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("data: data ?? null");
  });
});
