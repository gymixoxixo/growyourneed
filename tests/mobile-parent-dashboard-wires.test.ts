import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedParentDashboardContracts(app: string, announcements: string): void {
  expect(app).toContain('from "../shared/parent-announcements"');
  expect(app).toContain('from "../shared/parent-children"');
  expect(app).toContain('from "../shared/parent-profile"');
  expect(app).toContain('from "../shared/parent-schedule"');
  expect(app).toContain('from "../shared/admin-timetable"');
  expect(app).toContain("ParentDashboardSnapshot");
  expect(app).toContain("ParentAnnouncement");
  expect(app).toContain("ParentChild");
  expect(app).toContain("ParentProfile");
  expect(app).toContain("ParentScheduleSlot");
  expect(announcements).toContain(
    'export const parentAnnouncementAudiences = ["all", "parents"] as const',
  );
  expect(announcements).toContain(
    'export const parentAnnouncementStatuses = ["published"] as const',
  );
}

function expectStrictParentDashboardParsers(app: string): void {
  expect(app).toContain("function parseParentChild");
  expect(app).toContain("function parseParentAnnouncement");
  expect(app).toContain("function parseParentProfile");
  expect(app).toContain("function parseParentScheduleSlot");
  expect(app).toContain("isOneOf(targetAudience, parentAnnouncementAudiences)");
  expect(app).toContain("isOneOf(status, parentAnnouncementStatuses)");
  expect(app).toContain('role === "parent"');
  expect(app).toContain("isOneOf(dayOfWeek, adminTimetableDays)");
}

function expectParentDashboardEndpoints(app: string): void {
  expect(app).toContain('request("/parent/children")');
  expect(app).toContain('request("/parent/announcements")');
  expect(app).toContain('request("/parent/schedule")');
  expect(app).toContain('request("/parent/profile")');
  expect(app).toContain("mobileParentDashboardQueryKey(apiBase)");
}

function expectNativeParentDashboardRouteAndStates(app: string): void {
  expect(app).toContain('id: "parent-dashboard"');
  expect(app).toContain("function ParentDashboardWorkflow");
  expect(app).toContain('workflow.id === "parent-dashboard"');
  expect(app).toContain("<ParentDashboardWorkflow");
  expect(app).toContain(
    "Real guardian profile, linked children, school announcements, and child timetable data.",
  );
  expect(app).toContain("Loading parent dashboard.");
  expect(app).toContain("Retry parent dashboard");
  expect(app).toContain("No child records are linked to this guardian account.");
  expect(app).toContain(
    "Child timetable slots will appear here when enrolled courses are scheduled.",
  );
  expect(app).toContain("Published parent announcements will appear here.");
}

describe("mobile parent dashboard workflow wiring", () => {
  it("uses shared parent dashboard contracts in the native parent screen", () => {
    expectSharedParentDashboardContracts(
      read("mobile/App.tsx"),
      read("shared/parent-announcements.ts"),
    );
  });

  it("parses parent dashboard responses strictly", () => {
    expectStrictParentDashboardParsers(read("mobile/App.tsx"));
  });

  it("loads the parent dashboard through real parent APIs", () => {
    expectParentDashboardEndpoints(read("mobile/App.tsx"));
  });

  it("routes parent dashboard to a native API-backed screen with truthful states", () => {
    expectNativeParentDashboardRouteAndStates(read("mobile/App.tsx"));
  });
});
