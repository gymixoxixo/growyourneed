import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { adminAnalyticsPeriods } from "../shared/admin-analytics";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin analytics wires", () => {
  it("defines shared analytics contracts and period whitelist", () => {
    expect(adminAnalyticsPeriods).toEqual(["month", "quarter", "year"]);

    const shared = read("shared/admin-analytics.ts");
    expect(shared).toContain("AdminAnalyticsOverview");
    expect(shared).toContain("AdminAnalyticsFinance");
    expect(shared).toContain("AdminAnalyticsStudents");
    expect(shared).toContain("AdminAnalyticsStaff");
    expect(shared).toContain("AdminAnalyticsAcademic");
    expect(shared).toContain("AdminAnalyticsAssignmentStats");
    expect(shared).toContain("AdminAnalyticsOverviewResponse");
  });

  it("types admin analytics hooks from shared contracts and sends validated params", () => {
    const hook = read("src/hooks/admin-school/useAnalytics.ts");

    expect(hook).toContain("../../../shared/admin-analytics");
    expect(hook).toContain("AdminAnalyticsOverviewResponse");
    expect(hook).toContain("AdminAnalyticsFinanceResponse");
    expect(hook).toContain("AdminAnalyticsStudentsResponse");
    expect(hook).toContain("AdminAnalyticsStaffResponse");
    expect(hook).toContain("AdminAnalyticsAcademicResponse");
    expect(hook).toContain("params: periodParams(period)");
    expect(hook).toContain("adminAnalyticsQueryKeys.overview(period)");
    expect(hook).not.toContain("interface OverviewData");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("`/analytics?period=${period}`");
  });

  it("hardens admin analytics reads while preserving shared event recording", () => {
    const route = read("backend/routes/analytics.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(protect)');
    expect(route).toContain('router.post(');
    expect(route).toContain('"/events"');
    expect(route).toContain("recordAnalyticsEvent");
    expect(route).toContain('restrictTo("admin")');
    expect(route).toContain("validate(adminAnalyticsPeriodReadSchema)");
    expect(route).toContain("validate(adminAnalyticsAcademicReadSchema)");
    expect(route).toContain("School-scoped analytics access required");
    expect(route).toContain("COALESCE(c.name, 'Unassigned Course') as subject");
    expect(route).toContain("COALESCE(c.name, 'Unassigned Course') as level");
    expect(route).toContain("FROM submissions sub");
    expect(route).not.toContain("g.subject");
    expect(route).not.toContain("cl.level");
    expect(route).not.toContain("GROUP BY level");
    expect(route).not.toContain(["SELECT", "*"].join(" "));
    expect(route).not.toContain(["results", ":"].join(""));

    expect(validations).toContain("adminAnalyticsPeriodReadSchema");
    expect(validations).toContain("adminAnalyticsAcademicReadSchema");
    expect(validations).toContain("z.enum(adminAnalyticsPeriods)");
    expect(validations).toContain("analyticsEventSchema");
    expect(validations).toContain("query: z.object({}).strict()");
  });

  it("keeps analytics page wired to hooks with retryable error states", () => {
    const page = read("src/pages/admin-school/Dashboard/Analytics.tsx");

    expect(page).toContain("useAnalyticsOverview");
    expect(page).toContain("useAnalyticsFinance");
    expect(page).toContain("useAnalyticsStudents");
    expect(page).toContain("useAnalyticsStaff");
    expect(page).toContain("useAnalyticsAcademic");
    expect(page).toContain("onRetry={() => void refetch()}");
    expect(page).not.toContain("apiClient");
  });
});
