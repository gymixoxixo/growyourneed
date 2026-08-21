import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  adminActivityLogDefaultLimit,
  adminActivityLogMaxLimit,
  adminActivityLogRecentMaxLimit,
} from "../shared/admin-activity-logs";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
}

describe("admin activity log wires", () => {
  it("defines shared activity log contracts and request limits", () => {
    expect(adminActivityLogDefaultLimit).toBe(50);
    expect(adminActivityLogMaxLimit).toBe(100);
    expect(adminActivityLogRecentMaxLimit).toBe(50);

    const shared = readRepoFile("shared/admin-activity-logs.ts");
    expect(shared).toContain("export interface AdminActivityLog");
    expect(shared).toContain("export interface AdminActivityLogFilters");
    expect(shared).toContain("export interface AdminActivityLogListResponse");
    expect(shared).toContain("pagination: AdminActivityLogPagination");
  });

  it("types hooks from shared contracts and sends route-backed filters", () => {
    const hook = readRepoFile("apps/web/src/hooks/admin-school/useActivityLogs.ts");

    expect(hook).toContain("../../../shared/admin-activity-logs");
    expect(hook).toContain("AdminActivityLogListResponse");
    expect(hook).toContain("AdminActivityLogRecentResponse");
    expect(hook).toContain("params: activityLogParams(filters)");
    expect(hook).toContain("params: recentActivityLogParams(filters)");
    expect(hook).toContain("adminActivityLogQueryKeys.list(filters)");
    expect(hook).toContain("apiClient.get<Blob>(`/exports/${type}`");
    expect(hook).not.toContain('from "../../types"');
    expect(hook).not.toContain("from '../../types'");
  });

  it("keeps audit log routes admin-only, school-scoped, validated, and envelope-based", () => {
    const allLogsRoute = readRepoFile("backend/routes/allLogs.ts");
    const recentRoute = readRepoFile("backend/routes/recent.ts");
    const validations = readRepoFile("backend/validations/index.ts");

    expect(allLogsRoute).toContain('router.use(restrictTo("admin"))');
    expect(allLogsRoute).toContain("validate(adminActivityLogListSchema)");
    expect(allLogsRoute).toContain("validate(auditLogSchema)");
    expect(allLogsRoute).toContain("School-scoped audit log access required");
    expect(allLogsRoute).toContain("a.school_id = ?");
    expect(allLogsRoute).toContain("pagination:");
    expect(allLogsRoute).not.toContain("results:");
    expect(allLogsRoute).not.toContain("SELECT *");

    expect(recentRoute).toContain('router.use(restrictTo("admin"))');
    expect(recentRoute).toContain("validate(adminRecentActivityLogSchema)");
    expect(recentRoute).toContain("School-scoped audit log access required");
    expect(recentRoute).not.toContain("results:");
    expect(recentRoute).not.toContain("SELECT *");

    expect(validations).toContain("adminActivityLogListSchema");
    expect(validations).toContain("adminRecentActivityLogSchema");
    expect(validations).toContain(".strict()");
    expect(validations).toContain('user_id: z.string().uuid("Invalid user ID")');
  });

  it("wires Activity Logs pages to shared hooks and removes unbacked archived UI", () => {
    const allLogsPage = readRepoFile(
      "apps/web/src/pages/admin-school/ActivityLogs/AllLogs/index.tsx",
    );
    const recentPage = readRepoFile(
      "apps/web/src/pages/admin-school/ActivityLogs/Recent/index.tsx",
    );
    const filterPage = readRepoFile(
      "apps/web/src/pages/admin-school/ActivityLogs/Filter/index.tsx",
    );

    expect(allLogsPage).toContain("useActivityLogList");
    expect(allLogsPage).toContain("filterForTab");
    expect(allLogsPage).toContain("const retryLogs = () =>");
    expect(allLogsPage).toContain("onRetry={retryLogs}");
    expect(allLogsPage).not.toContain('from "../../../../types"');
    expect(allLogsPage).not.toContain("Archived");

    expect(recentPage).toContain("useRecentLogs({ limit: 10 })");
    expect(recentPage).toContain("logs.length === 0");
    expect(recentPage).toContain("const retryLogs = () =>");
    expect(recentPage).toContain("onRetry={retryLogs}");
    expect(recentPage).not.toContain('from "../../../../types"');

    expect(filterPage).toContain("useActivityLogs(requestFilters)");
    expect(filterPage).toContain("search: searchTerm.trim() || undefined");
    expect(filterPage).toContain('action: actionFilter === "all" ? undefined');
    expect(filterPage).not.toContain("filtered = filtered.filter");
    expect(filterPage).not.toContain('from "../../../../types"');
  });
});
