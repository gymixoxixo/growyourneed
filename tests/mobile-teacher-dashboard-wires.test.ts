import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedTeacherDashboardContracts(
  app: string,
  shared: string,
  classesRoute: string,
  scheduleRoute: string,
): void {
  expect(app).toContain('from "../shared/teacher-dashboard"');
  expect(app).toContain('from "../shared/teacher-profile"');
  expect(app).toContain('from "../shared/notifications"');
  expect(app).toContain("TeacherDashboardSnapshot");
  expect(app).toContain("TeacherProfile");
  expect(app).toContain("TeacherClassRow");
  expect(app).toContain("TeacherScheduleSlot");
  expect(app).toContain("NotificationItem");
  expect(shared).toContain("export interface TeacherClassRow");
  expect(shared).toContain("export interface TeacherScheduleSlot");
  expect(shared).toContain("export interface TeacherScheduleListResponse");
  expect(classesRoute).toContain("TeacherClassRow");
  expect(classesRoute).toContain("TeacherClassStudentRow");
  expect(classesRoute).not.toContain("interface ClassRow");
  expect(classesRoute).not.toContain("interface StudentRow");
  expect(scheduleRoute).toContain("TeacherScheduleSlot");
  expect(scheduleRoute).toContain("TeacherWeekSchedule");
  expect(scheduleRoute).not.toContain("interface TimetableSlotRow");
}

function expectStrictTeacherDashboardParsers(app: string): void {
  expect(app).toContain("function parseTeacherProfile");
  expect(app).toContain("function parseTeacherClassRow");
  expect(app).toContain("function parseTeacherScheduleSlot");
  expect(app).toContain("function parseNotificationItem");
  expect(app).toContain('role === "teacher"');
  expect(app).toContain("isOneOf(dayOfWeek, adminTimetableDays)");
  expect(app).toContain("isOneOf(type, notificationTypes)");
}

function expectTeacherDashboardEndpoints(app: string): void {
  expect(app).toContain('request("/teacher/profile")');
  expect(app).toContain('request("/teacher/classes")');
  expect(app).toContain('request("/teacher/schedule")');
  expect(app).toContain('request("/notifications")');
  expect(app).toContain("mobileTeacherDashboardQueryKey(apiBase)");
}

function expectNativeTeacherDashboardRouteAndStates(app: string): void {
  expect(app).toContain('id: "teacher-dashboard"');
  expect(app).toContain("function TeacherDashboardWorkflow");
  expect(app).toContain('workflow.id === "teacher-dashboard"');
  expect(app).toContain("<TeacherDashboardWorkflow");
  expect(app).toContain(
    "Real teacher profile, owned classes, timetable slots, and scoped notifications.",
  );
  expect(app).toContain("Loading teacher dashboard.");
  expect(app).toContain("Retry teacher dashboard");
  expect(app).toContain("Teacher classes will appear here when courses are assigned.");
  expect(app).toContain("Teacher timetable slots will appear here.");
  expect(app).toContain("Scoped notifications will appear here.");
}

describe("mobile teacher dashboard workflow wiring", () => {
  it("uses shared teacher dashboard contracts in native and backend code", () => {
    expectSharedTeacherDashboardContracts(
      read("mobile/App.tsx"),
      read("shared/teacher-dashboard.ts"),
      read("backend/routes/teacher/classes.ts"),
      read("backend/routes/teacher/schedule.ts"),
    );
  });

  it("parses teacher dashboard responses strictly", () => {
    expectStrictTeacherDashboardParsers(read("mobile/App.tsx"));
  });

  it("loads the teacher dashboard through real teacher APIs", () => {
    expectTeacherDashboardEndpoints(read("mobile/App.tsx"));
  });

  it("routes teacher dashboard to a native API-backed screen with truthful states", () => {
    expectNativeTeacherDashboardRouteAndStates(read("mobile/App.tsx"));
  });
});
