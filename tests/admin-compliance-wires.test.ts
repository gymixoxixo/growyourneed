import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin compliance wires", () => {
  it("uses shared compliance contracts in hooks and page wiring", () => {
    const shared = read("shared/admin-compliance.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAdminCompliance.ts");
    const page = read("apps/web/src/pages/admin-school/AdminOps/Compliance/index.tsx");

    expect(shared).toContain("AdminComplianceSuccessResponse");
    expect(shared).toContain("AdminComplianceReport");
    expect(shared).toContain("AdminComplianceReportFilters");
    expect(shared).toContain("adminComplianceReportTypes");
    expect(shared).toContain("adminComplianceReportStatuses");
    expect(shared).toContain("AdminComplianceGenerateResult");

    expect(hook).toContain("../../../shared/admin-compliance");
    expect(hook).toContain("ComplianceReportFilters = AdminComplianceReportFilters");
    expect(hook).toContain("ComplianceReportStatus = AdminComplianceReportStatus");
    expect(hook).toContain("AdminComplianceListResponse");
    expect(hook).toContain("AdminComplianceReportTypesResponse");
    expect(hook).toContain("AdminComplianceGenerateResponse");
    expect(hook).toContain("AdminComplianceSubmitResponse");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("interface ComplianceReport");
    expect(hook).not.toContain("|| undefined");

    expect(page).toContain("isAxiosError");
    expect(page).toContain("../../../../../shared/admin-compliance");
    expect(page).toContain("adminComplianceReportStatuses");
    expect(page).toContain("adminComplianceReportTypes");
    expect(page).toContain("type ComplianceReportFilters");
    expect(page).toContain("type ComplianceReportStatus");
    expect(page).toContain("type ComplianceReportType");
    expect(page).toContain("useComplianceReports(filters.activeFilters)");
    expect(page).toContain("reportType");
    expect(page).toContain("readReportTypeFilter");
    expect(page).toContain("readStatusFilter");
    expect(page).toContain("setReportType: (value: string)");
    expect(page).toContain("setStatus: (value: string)");
    expect(page).toContain("model.filters.setReportType(event.target.value)");
    expect(page).toContain("model.filters.setStatus(event.target.value)");
    expect(page).toContain("isComplianceReportType");
    expect(page).toContain("isComplianceReportStatus");
    expect(page).toContain("readErrorMessage");
    expect(page).toContain("isError");
    expect(page).toContain("refetch");
    expect(page).toContain("No compliance reports match these filters");
    expect(page).not.toContain("interface ComplianceReport");
    expect(page).not.toContain("reports as ComplianceReport");
    expect(page).not.toContain("reportTypes as string[]");
    expect(page).not.toContain("as ComplianceReportType");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("General");
    expect(page).not.toContain("Ãƒâ€šÃ‚Â·");
  });

  it("hardens compliance backend route and validation", () => {
    const route = read("backend/routes/admin/compliance.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(complianceListSchema)");
    expect(route).toContain("validate(complianceReportTypesSchema)");
    expect(route).toContain("validate(complianceGenerateSchema)");
    expect(route).toContain("validate(complianceSubmitSchema)");
    expect(route).toContain("WHERE c.id = ? AND c.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain('res.json({ status: "success", data: report })');
    expect(route).not.toContain("SELECT c.*");
    expect(route).not.toContain("data: null");

    expect(validations).toContain("export const complianceListSchema");
    expect(validations).toContain("export const complianceReportTypesSchema");
    expect(validations).toContain("export const complianceGenerateSchema");
    expect(validations).toContain("export const complianceSubmitSchema");
    expect(validations).toContain("adminComplianceReportTypes");
    expect(validations).toContain("adminComplianceReportStatuses");
  });
});
