import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { adminCustomReportDatasets } from "../shared/admin-custom-reports";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin custom report wires", () => {
  it("keeps the shared custom report registry aligned with real DB columns", () => {
    expect(adminCustomReportDatasets.students.columns).not.toHaveProperty(
      "enrollment_date",
    );
    expect(adminCustomReportDatasets.enrollments.columns).toHaveProperty(
      "enrollment_date",
    );
    expect(adminCustomReportDatasets.students.alias).toBe("s");
    expect(adminCustomReportDatasets.enrollments.alias).toBe("e");
  });

  it("uses shared contracts in hooks and avoids unsafe response casts", () => {
    const hooks = read("src/hooks/admin-school/useCustomReports.ts");

    expect(hooks).toContain("../../../shared/admin-custom-reports");
    expect(hooks).toContain("AdminCustomReportListResponse");
    expect(hooks).toContain("AdminCustomReportResponse");
    expect(hooks).toContain("AdminCustomReportRunResponse");
    expect(hooks).toContain("AdminCustomReportDeleteResponse");
    expect(hooks).toContain("downloadBlob");
    expect(hooks).not.toContain("interface CustomReport");
    expect(hooks).not.toContain("status: string");
    expect(hooks).not.toContain("as BlobPart");
  });

  it("wires the reports page and modal to shared options and truthful states", () => {
    const page = read("src/pages/admin-school/Finance/Reports/index.tsx");
    const modal = read(
      "src/pages/admin-school/Finance/Reports/NewReportModal.tsx",
    );
    const viewer = read(
      "src/pages/admin-school/Finance/Reports/RunResultViewer.tsx",
    );

    expect(page).toContain("adminCustomReportDatasets");
    expect(page).toContain("adminCustomReportQueryTypeLabels");
    expect(page).toContain("onRetry={() => void refetch()}");
    expect(page).toContain("loading={deleteReport.isPending}");
    expect(page).not.toContain("title=\"Edit\"");
    expect(page).not.toContain("—");

    expect(modal).toContain("adminCustomReportDatasetKeys");
    expect(modal).toContain("adminCustomReportDatasets");
    expect(modal).toContain("adminCustomReportQueryTypes");
    expect(modal).toContain("adminCustomReportSortDirections");
    expect(modal).toContain("group_by: groupBy || undefined");
    expect(modal).not.toContain("DATASET_COLUMNS");
    expect(modal).not.toContain("DATASET_FILTERS");
    expect(modal).not.toContain("enrollment_date");
    expect(modal).not.toContain('as "asc" | "desc"');

    expect(viewer).toContain("../../../../../shared/admin-custom-reports");
    expect(viewer).toContain("useTranslation");
    expect(viewer).not.toContain("â");
    expect(viewer).not.toContain("Â");
    expect(viewer).not.toContain("—");
  });

  it("hardens custom report routes and validation schemas", () => {
    const route = read("backend/routes/custom-reports.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("adminCustomReportDatasets");
    expect(route).toContain("validate(customReportListSchema)");
    expect(route).toContain("validate(customReportIdSchema)");
    expect(route).toContain("validate(customReportUpdateSchema)");
    expect(route).toContain("validate(runReportSchema)");
    expect(route).toContain("validate(customReportExportSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("SET last_run_at = ?, result_cache_json = ?");
    expect(route).not.toContain("const DATASETS");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("s.enrollment_date");

    expect(validations).toContain("export const customReportConfigSchema");
    expect(validations).toContain("export const customReportListSchema");
    expect(validations).toContain("export const customReportIdSchema");
    expect(validations).toContain("export const customReportUpdateSchema");
    expect(validations).toContain("export const customReportExportSchema");
    expect(validations).toContain("adminCustomReportDatasetKeys");
    expect(validations).toContain("adminCustomReportMaxLimit");
    expect(validations).toContain(".strict()");
  });
});
