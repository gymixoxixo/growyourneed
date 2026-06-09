import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("parent volunteers query-layer wires", () => {
  it("keeps parent volunteers on shared query helpers and Knex transactions", () => {
    const route = read("backend/routes/parent/volunteers.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qAll<ParentVolunteerOpportunity>");
    expect(route).toContain("qAll<ParentVolunteerSignup>");
    expect(route).toContain("qGet<ParentVolunteerSignup>");
    expect(route).toContain("knex.transaction");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
    expect(route).not.toContain("db.transaction");
  });

  it("preserves tenant scope, cancelled-signup filtering, and capacity updates", () => {
    const route = read("backend/routes/parent/volunteers.ts");

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('req.user.role !== "parent"');
    expect(route).toContain("school_id: schoolId");
    expect(route).toContain("status != 'cancelled'");
    expect(route).toContain('.whereNot("status", "cancelled")');
    expect(route).toContain('signupStatus === "confirmed"');
    expect(route).toContain('status: "cancelled"');
    expect(route).toContain("signed_up < max_volunteers");
    expect(route).toContain("Opportunity is full");
    expect(route).toContain("Already signed up");
  });
});
