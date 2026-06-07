import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  adminIdCardBatchMaxStudents,
  adminIdCardStatuses,
} from "../shared/admin-id-cards";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
}

describe("admin ID card wires", () => {
  it("defines shared ID-card contracts and status unions", () => {
    expect(adminIdCardStatuses).toEqual([
      "active",
      "expired",
      "revoked",
      "lost",
    ]);
    expect(adminIdCardBatchMaxStudents).toBe(500);

    const shared = readRepoFile("shared/admin-id-cards.ts");
    expect(shared).toContain("export interface AdminStudentIdCard");
    expect(shared).toContain("export interface AdminIdCardCreatePayload");
    expect(shared).toContain("export interface AdminIdCardUpdatePayload");
    expect(shared).toContain("export type AdminIdCardDeleteResponse");
  });

  it("types the hook from shared contracts and unwraps exact envelopes", () => {
    const hook = readRepoFile("src/hooks/admin-school/useIdCards.ts");

    expect(hook).toContain("../../../shared/admin-id-cards");
    expect(hook).toContain("AdminIdCardListResponse");
    expect(hook).toContain("AdminIdCardDeleteResponse");
    expect(hook).toContain("params: idCardParams(filters)");
    expect(hook).toContain("return data.data.id");
    expect(hook).not.toContain("export interface StudentIdCard");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("status: string");
  });

  it("keeps ID-card routes admin-only, school-scoped, validated, and envelope-based", () => {
    const route = readRepoFile("backend/routes/id-cards.ts");
    const validations = readRepoFile("backend/validations/index.ts");

    expect(route).toContain("router.use(restrictTo(\"admin\"))");
    expect(route).toContain("School-scoped ID card access required");
    expect(route).toContain("validate(idCardListSchema)");
    expect(route).toContain("validate(idCardIdSchema)");
    expect(route).toContain("validate(idCardBatchSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: existing.id }");
    expect(route).toContain("students.length !== requestedStudentIds.length");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("idCardListSchema");
    expect(validations).toContain("idCardIdSchema");
    expect(validations).toContain("z.enum(adminIdCardStatuses)");
    expect(validations).toContain(".strict()");
    expect(validations).not.toContain("student_name: z.string().min(2");
  });

  it("wires the page to real student selectors, route-backed filters, and delete loading", () => {
    const page = readRepoFile("src/pages/admin-school/IdCards/Cards.tsx");

    expect(page).toContain("useStudents");
    expect(page).toContain("useIdCards(filters)");
    expect(page).toContain("setFilterStatus");
    expect(page).toContain("search: optionalValue(search)");
    expect(page).toContain("{...register(\"student_id\")}");
    expect(page).toContain("students.map((student)");
    expect(page).toContain("loading={remove.isPending}");
    expect(page).not.toContain("{...register(\"student_name\")}");
    expect(page).not.toContain("student_name: z");
    expect(page).not.toContain("filtered =");
    expect(page).not.toContain("â€“");
  });
});
