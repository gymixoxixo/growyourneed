import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedAdminAcademicsContracts(app: string, academics: string): void {
  expect(app).toContain('from "../shared/admin-academics"');
  expect(app).toContain('from "../shared/admin-course-schedule"');
  expect(app).toContain('from "../shared/admin-assignments"');
  expect(app).toContain('from "../shared/admin-grades"');
  expect(app).toContain('from "../shared/admin-attendance"');
  expect(app).toContain("AdminAcademicsWorkflowSnapshot");
  expect(app).toContain("AdminAcademicOverview");
  expect(app).toContain("AdminScheduleEntry");
  expect(app).toContain("AdminAssignmentRecord");
  expect(app).toContain("AdminGradeRecord");
  expect(app).toContain("AdminAttendanceRecord");
  expect(app).toContain("IndividualSupportTicket");
  expect(academics).toContain("export interface AdminAcademicOverview");
  expect(academics).toContain("export interface AdminAcademicCourseOverview");
  expect(academics).toContain("export interface AdminAcademicGradeDistribution");
  expect(academics).toContain("export interface AdminAcademicAttendanceSummary");
}

function expectStrictAdminAcademicsParsers(app: string): void {
  expect(app).toContain("function parseAdminAcademicOverview");
  expect(app).toContain("function parseAdminAcademicCourseOverview");
  expect(app).toContain("function parseAdminAcademicGradeDistribution");
  expect(app).toContain("function parseAdminAcademicAttendanceSummary");
  expect(app).toContain("function parseAdminScheduleEntry");
  expect(app).toContain("function parseAdminAssignmentRecord");
  expect(app).toContain("function parseAdminGradeRecord");
  expect(app).toContain("function parseAdminAttendanceRecord");
  expect(app).toContain("function parseIndividualSupportTicket");
  expect(app).toContain("function parseAdminSupportTicketList");
  expect(app).toContain("isOneOf(status, adminCourseStatuses)");
  expect(app).toContain("isOneOf(dayOfWeek, adminScheduleDays)");
  expect(app).toContain("isOneOf(status, adminAssignmentStatuses)");
  expect(app).toContain("isOneOf(publishStatus, adminGradePublishStatuses)");
  expect(app).toContain("isOneOf(status, adminAttendanceStatuses)");
  expect(app).toContain("isOneOf(priority, individualSupportPriorities)");
}

function expectAdminAcademicsEndpoints(app: string, server: string, hook: string): void {
  expect(app).toContain('{ label: "Academics overview", path: "/academics" }');
  expect(app).toContain('{ label: "Support", path: "/support/tickets" }');
  expect(app).toContain('request("/academics")');
  expect(app).toContain('request("/schedule")');
  expect(app).toContain('request("/assignments")');
  expect(app).toContain('request("/grades")');
  expect(app).toContain('request("/attendance")');
  expect(app).toContain('request("/support/tickets")');
  expect(app).toContain("mobileAdminAcademicsQueryKey(apiBase)");
  expect(server).toContain('app.use("/api/academics", academicsRouter)');
  expect(server).toContain('app.use("/api/schedule", scheduleRouter)');
  expect(server).toContain('app.use("/api/assignments", assignmentsRouter)');
  expect(server).toContain('app.use("/api/grades", gradesRouter)');
  expect(server).toContain('app.use("/api/attendance", attendanceRouter)');
  expect(server).toContain('app.use("/api/support", supportRouter)');
  expect(hook).toContain('apiClient.get<AdminAcademicOverviewResponse>("/academics")');
}

function expectNativeAdminAcademicsRouteAndStates(app: string): void {
  expect(app).toContain('id: "admin-academics"');
  expect(app).toContain("function AdminAcademicsWorkflow");
  expect(app).toContain('workflow.id === "admin-academics"');
  expect(app).toContain("<AdminAcademicsWorkflow");
  expect(app).toContain("Real academic overview, school schedule, assignments, grades");
  expect(app).toContain("Loading admin academics.");
  expect(app).toContain("Retry admin academics");
  expect(app).toContain("Academic courses will appear here.");
  expect(app).toContain("School schedule entries will appear here.");
  expect(app).toContain("Admin assignments will appear here.");
  expect(app).toContain("Admin gradebook rows will appear here.");
  expect(app).toContain("Attendance records will appear here.");
  expect(app).toContain("Admin support tickets will appear here.");
}

describe("mobile admin academics workflow wiring", () => {
  it("uses shared admin academic, schedule, grade, attendance, and support contracts", () => {
    expectSharedAdminAcademicsContracts(read("mobile/App.tsx"), read("shared/admin-academics.ts"));
  });

  it("parses admin academics responses strictly", () => {
    expectStrictAdminAcademicsParsers(read("mobile/App.tsx"));
  });

  it("loads admin academics through real backend routes", () => {
    expectAdminAcademicsEndpoints(
      read("mobile/App.tsx"),
      read("backend/server.ts"),
      read("apps/web/src/hooks/admin-school/useAcademics.ts"),
    );
  });

  it("routes admin academics to a native API-backed screen with truthful states", () => {
    expectNativeAdminAcademicsRouteAndStates(read("mobile/App.tsx"));
  });
});
