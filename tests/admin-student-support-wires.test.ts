import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin student support and safety wires", () => {
  it("uses shared support contracts in hooks and pages", () => {
    const shared = read("shared/admin-student-support.ts");
    const medicalHook = read("apps/web/src/hooks/admin-school/useAdminMedical.ts");
    const iepHook = read("apps/web/src/hooks/admin-school/useAdminIep.ts");
    const atRiskHook = read("apps/web/src/hooks/admin-school/useAdminAtRisk.ts");
    const iepPage = read("apps/web/src/pages/admin-school/StudentPortal/Iep/index.tsx");
    const atRiskPage = read("apps/web/src/pages/admin-school/StudentPortal/AtRisk/index.tsx");

    expect(shared).toContain("AdminMedicalRecord");
    expect(shared).toContain("AdminIepRecord");
    expect(shared).toContain("AdminAtRiskStats");
    expect(shared).toContain("AdminStudentSupportSuccessResponse");

    expect(medicalHook).toContain("../../../shared/admin-student-support");
    expect(iepHook).toContain("../../../shared/admin-student-support");
    expect(atRiskHook).toContain("../../../shared/admin-student-support");
    expect(iepHook).toContain("AdminIepRecordListResponse");
    expect(atRiskHook).toContain("AdminAtRiskFlagListResponse");
    expect(atRiskHook).toContain("AdminAtRiskStatsResponse");

    expect(iepPage).toContain("useStudents");
    expect(atRiskPage).toContain("useStudents");
    expect(iepPage).not.toContain("interface IepRecord");
    expect(atRiskPage).not.toContain("interface AtRiskFlag");
    expect(iepPage).not.toContain("records as IepRecord");
    expect(atRiskPage).not.toContain("flags as AtRiskFlag");
    expect(iepPage).not.toContain("iep.student_id");
    expect(atRiskPage).not.toContain("at_risk.student_id");
  });

  it("keeps admin support routes admin-only, validated, and explicit SQL", () => {
    const medicalRoute = read("backend/routes/admin/medical.ts");
    const iepRoute = read("backend/routes/admin/iep.ts");
    const atRiskRoute = read("backend/routes/admin/at-risk.ts");
    const validations = read("backend/validations/index.ts");

    for (const route of [medicalRoute, iepRoute, atRiskRoute]) {
      expect(route).toContain('restrictTo("admin")');
      expect(route).not.toContain('restrictTo("admin", "staff")');
      expect(route).toContain("School-scoped admin access required");
    }

    expect(medicalRoute).toContain("validate(medicalListSchema)");
    expect(medicalRoute).toContain("validate(medicalStudentSchema)");
    expect(medicalRoute).toContain("validate(medicalDeleteSchema)");
    expect(iepRoute).toContain("validate(iepListSchema)");
    expect(iepRoute).toContain("validate(iepStudentSchema)");
    expect(iepRoute).toContain("validate(iepDeleteSchema)");
    expect(atRiskRoute).toContain("validate(atRiskListSchema)");
    expect(atRiskRoute).toContain("validate(atRiskStatsSchema)");
    expect(atRiskRoute).toContain("validate(atRiskStudentSchema)");

    expect(iepRoute).not.toContain("SELECT i.*");
    expect(atRiskRoute).not.toContain("SELECT f.*");
    expect(iepRoute).toContain("WHERE id = ? AND school_id = ?");
    expect(atRiskRoute).toContain("WHERE id = ? AND school_id = ?");

    expect(validations).toContain("export const medicalListSchema");
    expect(validations).toContain("export const iepListSchema");
    expect(validations).toContain("export const atRiskListSchema");
    expect(validations).toContain("z.array(jsonValueSchema)");
  });
});
