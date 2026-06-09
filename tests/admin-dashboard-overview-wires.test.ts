import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin dashboard overview wires", () => {
  it("defines shared dashboard overview contracts", () => {
    const shared = read("shared/admin-dashboard-overview.ts");

    expect(shared).toContain("AdminDashboardOverview");
    expect(shared).toContain("AdminDashboardRecentActivity");
    expect(shared).toContain("AdminDashboardOverviewResponse");
    expect(shared).toContain("adminDashboardStudentTrends");
  });

  it("uses a typed admin dashboard hook instead of page-level fetching", () => {
    const hook = read("apps/web/src/hooks/admin-school/useDashboardOverview.ts");
    const page = read("apps/web/src/pages/admin-school/Dashboard/Overview.tsx");

    expect(hook).toContain("../../../shared/admin-dashboard-overview");
    expect(hook).toContain("AdminDashboardOverviewResponse");
    expect(hook).toContain('apiClient.get<AdminDashboardOverviewResponse>("/overview")');
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("as AdminDashboardOverview");
    expect(hook).not.toContain("as any");

    expect(page).toContain("useDashboardOverview");
    expect(page).toContain("function retryQuery(refetch: () => unknown)");
    expect(page).toContain("onRetry={retryQuery(refetch)}");
    expect(page).not.toContain('apiClient.get("/overview")');
    expect(page).not.toContain("apiClient.get('/overview')");
    expect(page).not.toContain("data.data as");
    expect(page).not.toContain("interface OverviewData");
  });

  it("keeps the overview route school-admin only, validated, and envelope based", () => {
    const route = read("backend/routes/overview.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("validate(adminDashboardOverviewReadSchema)");
    expect(route).toContain("School context is required");
    expect(route).toContain("AdminDashboardOverview");
    expect(route).toContain("res.json({");
    expect(route).toContain('status: "success"');
    expect(route).not.toContain("results:");
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("adminDashboardOverviewReadSchema");
    expect(validations).toContain("adminDashboardOverviewEmptyQuerySchema");
    expect(validations).toContain(".strict()");
  });
});
