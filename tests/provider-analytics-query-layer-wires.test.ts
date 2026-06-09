import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function sliceBetween(source: string, start: string, end: string): string {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);

  expect(startIndex).toBeGreaterThanOrEqual(0);
  expect(endIndex).toBeGreaterThan(startIndex);

  return source.slice(startIndex, endIndex);
}

describe("provider analytics query-layer wiring", () => {
  it("keeps provider analytics overview reads on async query helpers", () => {
    const service = read("backend/services/provider-console.ts");
    const providerAnalytics = sliceBetween(
      service,
      "const listProviderSchoolCreatedAtRows",
      "export const getProviderGrowthOverview",
    );

    expect(service).toContain('import { qAll, qGet, qRun } from "../db-query"');
    expect(service).toContain("const analytics = await getProviderAnalyticsOverview();");
    expect(providerAnalytics).toContain("Promise<ProviderAnalyticsOverview>");
    expect(providerAnalytics).toContain("qAll<ProviderAnalyticsCreatedAtRow>");
    expect(providerAnalytics).toContain("qAll<ProviderAnalyticsRevenueCreatedAtRow>");
    expect(providerAnalytics).toContain("qGet<ProviderAnalyticsCountRow>");
    expect(providerAnalytics).toContain("qAll<ProviderModuleAdoptionRow>");
    expect(providerAnalytics).toContain("qAll<ProviderTopSchoolAnalyticsRow>");
    expect(providerAnalytics).toContain("getProviderEngagementMetrics()");
    expect(providerAnalytics).toContain("buildMonthlyCountRows");
    expect(providerAnalytics).toContain("buildMonthlyRevenueRows");
    expect(providerAnalytics).not.toContain("db.prepare");
    expect(providerAnalytics).not.toContain("strftime(");
    expect(providerAnalytics).not.toContain("datetime('now'");
  });

  it("awaits provider analytics at the route boundary", () => {
    const route = read("backend/routes/provider/analytics.ts");

    expect(route).toContain("await getProviderAnalyticsOverview()");
    expect(route).toContain('status: "success"');
  });
});
