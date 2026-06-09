import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { adminAnalyticsPeriods } from "../shared/admin-analytics";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function sliceBetween(source: string, start: string, end: string): string {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);

  expect(startIndex).toBeGreaterThanOrEqual(0);
  expect(endIndex).toBeGreaterThan(startIndex);

  return source.slice(startIndex, endIndex);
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
    const hook = read("apps/web/src/hooks/admin-school/useAnalytics.ts");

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

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('import { qAll, qGet } from "../db-query"');
    expect(route).toContain("router.post(");
    expect(route).toContain('"/events"');
    expect(route).toContain("const event = await recordAnalyticsEvent");
    expect(route).toContain("recordAnalyticsEvent");
    expect(route).toContain('restrictTo("admin")');
    expect(route).toContain("validate(adminAnalyticsPeriodReadSchema)");
    expect(route).toContain("validate(adminAnalyticsAcademicReadSchema)");
    expect(route).toContain("School-scoped analytics access required");
    expect(route).toContain("COALESCE(c.name, 'Unassigned Course') as subject");
    expect(route).toContain("COALESCE(c.name, 'Unassigned Course') as level");
    expect(route).toContain("LEFT JOIN submissions sub");
    expect(route).toContain("buildRevenueTrend");
    expect(route).toContain("buildInvoiceAging");
    expect(route).toContain("buildAtRiskStudents");
    expect(route).toContain("buildPayrollTrend");
    expect(route).toContain("buildPassRates");
    expect(route).toContain("buildAssignmentStats");
    expect(route).not.toContain('import db from "../db"');
    expect(route).not.toContain("db.prepare");
    expect(route).not.toContain("strftime(");
    expect(route).not.toContain("date('now'");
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

  it("keeps analytics event persistence on async query helpers", () => {
    const service = read("backend/services/analytics.ts");
    const eventPersistence = sliceBetween(
      service,
      "const insertAnalyticsEvent = async",
      "export const getProviderEngagementMetrics",
    );

    expect(service).toContain('import { qAll, qGet, qRun } from "../db-query"');
    expect(eventPersistence).toContain("await qRun(");
    expect(eventPersistence).toContain("qGet<AnalyticsEventRow>");
    expect(eventPersistence).toContain("export const recordAnalyticsEvent = async");
    expect(eventPersistence).toContain("export const trackAnalyticsEvent = async");
    expect(eventPersistence).not.toContain("db.prepare");
  });

  it("keeps provider analytics engagement metrics on async query helpers", () => {
    const service = read("backend/services/analytics.ts");
    const engagementMetrics = service.slice(
      service.indexOf("export const getProviderEngagementMetrics = async"),
    );

    expect(service).not.toContain('import db from "../db"');
    expect(engagementMetrics).toContain("qAll<AnalyticsEventCountRow>");
    expect(engagementMetrics).toContain("qGet<CountStorageRow>");
    expect(engagementMetrics).toContain("qAll<ProviderEngagementByRoleRow>");
    expect(engagementMetrics).toContain("getProviderEngagementWindowStart()");
    expect(engagementMetrics).not.toContain("db.prepare");
    expect(engagementMetrics).not.toContain("datetime('now'");
  });

  it("keeps analytics page wired to hooks with retryable error states", () => {
    const page = read("apps/web/src/pages/admin-school/Dashboard/Analytics.tsx");

    expect(page).toContain("useAnalyticsOverview");
    expect(page).toContain("useAnalyticsFinance");
    expect(page).toContain("useAnalyticsStudents");
    expect(page).toContain("useAnalyticsStaff");
    expect(page).toContain("useAnalyticsAcademic");
    expect(page).toContain("function retryQuery(refetch: () => unknown)");
    expect(page).toContain("onRetry={retryQuery(refetch)}");
    expect(page).not.toContain("apiClient");
  });
});
