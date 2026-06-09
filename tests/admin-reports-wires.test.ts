import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function compactSource(source: string) {
  return source.replace(/\s+/g, " ");
}

describe("admin legacy report wires", () => {
  it("defines shared report contracts and keeps legacy app aliases", () => {
    const shared = read("shared/admin-reports.ts");
    const srcTypes = read("apps/web/src/types/index.ts");

    expect(shared).toContain("AdminFinancialReportData");
    expect(shared).toContain("AdminAcademicReportData");
    expect(shared).toContain("AdminReportAuditLog");
    expect(shared).toContain("AdminReportAuditLogListResponse");
    expect(shared).toContain("adminReportsMaxLimit");

    expect(srcTypes).toContain("../../shared/admin-reports");
    expect(srcTypes).toContain("AdminFinancialReportData as FinancialReportData");
    expect(srcTypes).toContain("AdminAcademicReportData as AcademicReportData");
    expect(srcTypes).not.toContain("export interface FinancialReportData");
    expect(srcTypes).not.toContain("export interface AcademicReportData");
  });

  it("hardens legacy report routes and validation schemas", () => {
    const route = read("backend/routes/reports.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(adminReportReadSchema)");
    expect(route).toContain("validate(adminReportAuditLogListSchema)");
    expect(route).toContain("AdminFinancialReportData");
    expect(route).toContain("AdminAcademicReportData");
    expect(route).toContain("AdminReportAuditLogListData");
    expect(route).toContain("a.ip_address");
    expect(route).toContain("u.school_id = a.school_id");
    expect(route).not.toContain("results:");
    expect(route).not.toContain("req.query.page");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("CountRow");

    expect(validations).toContain("export const adminReportReadSchema");
    expect(validations).toContain("export const adminReportAuditLogListSchema");
    expect(validations).toContain("adminReportsMaxLimit");
    expect(validations).toContain(".strict()");
  });

  it("types report hooks through shared envelopes and params", () => {
    const hooks = read("apps/web/src/hooks/admin-school/useReports.ts");
    const compactHooks = compactSource(hooks);

    expect(hooks).toContain("../../../shared/admin-reports");
    expect(hooks).toContain("AdminFinancialReportResponse");
    expect(hooks).toContain("AdminAcademicReportResponse");
    expect(hooks).toContain("AdminReportAuditLogListResponse");
    expect(hooks).toContain("adminReportQueryKeys");
    expect(compactHooks).toContain("{ params: filters, }");
    expect(hooks).not.toContain("FinancialReportData, AcademicReportData, AuditLog");
    expect(hooks).not.toContain("`/reports?page=${page}&limit=${limit}`");
  });

  it("wires the finance reports page to real legacy report snapshots", () => {
    const page = read("apps/web/src/pages/admin-school/Finance/Reports/index.tsx");

    expect(page).toContain("useFinancialReport");
    expect(page).toContain("useAcademicReport");
    expect(page).toContain("useAuditLogs(1, 5)");
    expect(page).toContain("School Report Snapshots");
    expect(page).toContain("snapshotLoading");
    expect(page).toContain("snapshotError");
    expect(page).toContain("Report snapshots could not be loaded.");
    expect(page).not.toContain("Math.random");
    expect(page).not.toContain("localStorage");
    expect(page).not.toContain("catch {");
  });
});
