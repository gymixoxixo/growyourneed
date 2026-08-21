import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("parent conferences query-layer wires", () => {
  it("keeps parent conferences on the shared query and Knex transaction layer", () => {
    const route = read("backend/routes/parent/conferences.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qAll<ParentConferenceSlot>");
    expect(route).toContain("qAll<ParentConferenceBooking>");
    expect(route).toContain("qGet<ParentConferenceBooking>");
    expect(route).toContain("knex.transaction");
    expect(route).toContain("transactionGet<ParentConferenceSlot>");
    expect(route).toContain("transactionGet<{ id: string }>");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
    expect(route).not.toContain("db.transaction");
  });

  it("preserves parent access, school scoping, and booking side effects", () => {
    const route = read("backend/routes/parent/conferences.ts");

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('req.user.role !== "parent"');
    expect(route).toContain("parentCanAccessStudent");
    expect(route).toContain("school_id: schoolId");
    expect(route).toContain('status: "booked"');
    expect(route).toContain('status: "cancelled"');
    expect(route).toContain('emitToSchool(schoolId, "conference-booking:updated"');
    expect(route).toContain("Slot already booked");
    expect(route).toContain("Booking cannot be cancelled");
  });
});
