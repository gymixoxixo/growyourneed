import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedStudentDashboardContracts(app: string): void {
  expect(app).toContain('from "../shared/student-today"');
  expect(app).toContain('from "../shared/student-announcements"');
  expect(app).toContain('from "../shared/student-schedule"');
  expect(app).toContain('from "../shared/notifications"');
  expect(app).toContain("StudentDashboardSnapshot");
  expect(app).toContain("StudentTodayDashboard");
  expect(app).toContain("StudentAnnouncement");
  expect(app).toContain("StudentTimetableSlot");
  expect(app).toContain("NotificationItem");
}

function expectStrictStudentDashboardParsers(app: string): void {
  expect(app).toContain("function parseStudentTodayDashboard");
  expect(app).toContain("function parseStudentTodayProfile");
  expect(app).toContain("function parseStudentTodaySummary");
  expect(app).toContain("function parseStudentTodayClass");
  expect(app).toContain("function parseStudentTodayDeadline");
  expect(app).toContain("function parseStudentAnnouncement");
  expect(app).toContain("function parseStudentTimetableSlot");
  expect(app).toContain("function parseNotificationItem");
  expect(app).toContain("isOneOf(dayOfWeek, studentScheduleDays)");
  expect(app).toContain("isOneOf(type, studentTodayDeadlineTypes)");
  expect(app).toContain("isOneOf(targetAudience, studentAnnouncementAudiences)");
  expect(app).toContain("isOneOf(priority, studentAnnouncementPriorities)");
  expect(app).toContain('status === "published"');
  expect(app).toContain("isOneOf(type, notificationTypes)");
}

function expectStudentDashboardEndpoints(app: string): void {
  expect(app).toContain('request("/student/today")');
  expect(app).toContain('request("/student/announcements")');
  expect(app).toContain('request("/student/schedule")');
  expect(app).toContain('request("/notifications")');
  expect(app).toContain("mobileStudentDashboardQueryKey(apiBase)");
}

function expectNativeStudentDashboardRouteAndStates(app: string): void {
  expect(app).toContain('id: "student-dashboard"');
  expect(app).toContain("function StudentDashboardWorkflow");
  expect(app).toContain('workflow.id === "student-dashboard"');
  expect(app).toContain("<StudentDashboardWorkflow");
  expect(app).toContain(
    "Real own-data dashboard, published announcements, enrolled-course timetable, and",
  );
  expect(app).toContain("Loading student dashboard.");
  expect(app).toContain("Retry student dashboard");
  expect(app).toContain("No active student profile is linked to this signed-in account.");
  expect(app).toContain("Today classes will appear here when enrolled courses are scheduled.");
  expect(app).toContain("Published student announcements will appear here.");
  expect(app).toContain("Scoped notifications will appear here.");
}

describe("mobile student dashboard workflow wiring", () => {
  it("uses shared student dashboard contracts in the native student screen", () => {
    expectSharedStudentDashboardContracts(read("mobile/App.tsx"));
  });

  it("parses student dashboard responses strictly", () => {
    expectStrictStudentDashboardParsers(read("mobile/App.tsx"));
  });

  it("loads the student dashboard through real student APIs", () => {
    expectStudentDashboardEndpoints(read("mobile/App.tsx"));
  });

  it("routes student dashboard to a native API-backed screen with truthful states", () => {
    expectNativeStudentDashboardRouteAndStates(read("mobile/App.tsx"));
  });
});
