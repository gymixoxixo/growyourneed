import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedAdminDashboardContracts(app: string, overview: string, modules: string): void {
  expect(app).toContain('from "../shared/admin-dashboard-overview"');
  expect(app).toContain('from "../shared/modules"');
  expect(app).toContain('from "../shared/notifications"');
  expect(app).toContain('from "../shared/account-profile"');
  expect(app).toContain("AdminDashboardSnapshot");
  expect(app).toContain("AdminDashboardOverview");
  expect(app).toContain("AdminDashboardRecentActivity");
  expect(app).toContain("ModuleConfig");
  expect(app).toContain("NotificationItem");
  expect(app).toContain("AccountProfile");
  expect(overview).toContain("export interface AdminDashboardOverview");
  expect(overview).toContain("export interface AdminDashboardRecentActivity");
  expect(overview).toContain("adminDashboardStudentTrends");
  expect(modules).toContain("export interface ModuleConfig");
  expect(modules).toContain("platformModuleKeys");
  expect(modules).toContain("moduleCategoryOrder");
}

function expectStrictAdminDashboardParsers(app: string): void {
  expect(app).toContain("function parseAdminDashboardOverview");
  expect(app).toContain("function parseAdminDashboardRecentActivity");
  expect(app).toContain("function parseModuleConfig");
  expect(app).toContain("function parseModuleConfigJson");
  expect(app).toContain("function isModuleConfigValue");
  expect(app).toContain("parseAccountProfile(profilePayload)");
  expect(app).toContain("isOneOf(studentTrend, adminDashboardStudentTrends)");
  expect(app).toContain("isOneOf(key, platformModuleKeys)");
  expect(app).toContain("isOneOf(category, moduleCategoryOrder)");
  expect(app).toContain("isOneOf(type, notificationTypes)");
  expect(app).not.toContain("as any");
}

function expectAdminDashboardEndpoints(app: string, server: string, moduleHook: string): void {
  expect(app).toContain('request("/overview")');
  expect(app).toContain('request("/notifications")');
  expect(app).toContain('request("/settings/modules")');
  expect(app).toContain('request("/auth/me")');
  expect(app).toContain("mobileAdminDashboardQueryKey(apiBase)");
  expect(app).toContain('{ label: "Modules", path: "/settings/modules" }');
  expect(server).toContain('app.use("/api/overview", overviewRouter)');
  expect(server).toContain('app.use("/api/settings/modules", modulesRouter)');
  expect(server).toContain('app.use("/api/notifications", notificationsRouter)');
  expect(moduleHook).toContain('apiClient.get<ModuleConfigListResponse>("/settings/modules")');
}

function expectNativeAdminDashboardRouteAndStates(app: string): void {
  expect(app).toContain('id: "admin-dashboard"');
  expect(app).toContain("function AdminDashboardWorkflow");
  expect(app).toContain('workflow.id === "admin-dashboard"');
  expect(app).toContain("<AdminDashboardWorkflow");
  expect(app).toContain(
    "Real school overview, module entitlement state, admin profile, and tenant-scoped",
  );
  expect(app).toContain("Loading admin dashboard.");
  expect(app).toContain("Retry admin dashboard");
  expect(app).toContain("Admin dashboard requires a school-scoped admin profile.");
  expect(app).toContain("Module configuration will appear here.");
  expect(app).toContain("Recent school activity will appear here.");
  expect(app).toContain("Admin notifications will appear here.");
}

describe("mobile admin dashboard workflow wiring", () => {
  it("uses shared overview, module, notification, and profile contracts", () => {
    expectSharedAdminDashboardContracts(
      read("mobile/App.tsx"),
      read("shared/admin-dashboard-overview.ts"),
      read("shared/modules.ts"),
    );
  });

  it("parses admin dashboard responses strictly", () => {
    expectStrictAdminDashboardParsers(read("mobile/App.tsx"));
  });

  it("loads admin dashboard through real backend routes", () => {
    expectAdminDashboardEndpoints(
      read("mobile/App.tsx"),
      read("backend/server.ts"),
      read("apps/web/src/hooks/admin-school/useModuleConfig.ts"),
    );
  });

  it("routes admin dashboard to a native API-backed screen with truthful states", () => {
    expectNativeAdminDashboardRouteAndStates(read("mobile/App.tsx"));
  });
});
