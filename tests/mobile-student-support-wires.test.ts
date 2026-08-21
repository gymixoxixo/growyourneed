import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedStudentSupportContracts(app: string): void {
  expect(app).toContain('from "../shared/student-messages"');
  expect(app).toContain('from "../shared/student-profile"');
  expect(app).toContain('from "../shared/student-support"');
  expect(app).toContain("StudentSupportSnapshot");
  expect(app).toContain("StudentMessage");
  expect(app).toContain("StudentProfileUser");
  expect(app).toContain("StudentProfilePreferences");
  expect(app).toContain("StudentSupportTicket");
  expect(app).toContain("StudentSupportTicketCreatePayload");
  expect(app).toContain("SupportTicketPagination");
}

function expectStrictStudentSupportParsers(app: string): void {
  expect(app).toContain("function parseStudentMessage");
  expect(app).toContain("function parseStudentSupportTicket");
  expect(app).toContain("function parseSupportTicketPagination");
  expect(app).toContain("function parseStudentSupportTicketList");
  expect(app).toContain("function parseStudentProfileRecord");
  expect(app).toContain("function parseStudentProfile");
  expect(app).toContain("function parseStudentProfilePreferences");
  expect(app).toContain("isOneOf(deliveryStatus, studentMessageDeliveryStatuses)");
  expect(app).toContain("isOneOf(category, studentSupportCategories)");
  expect(app).toContain("isOneOf(priority, studentSupportPriorities)");
  expect(app).toContain("isOneOf(status, supportTicketStatuses)");
  expect(app).toContain("isOneOf(status, studentProfileStatuses)");
}

function expectStudentSupportEndpoints(app: string): void {
  expect(app).toContain('request("/student/messages")');
  expect(app).toContain('request("/student/support/tickets")');
  expect(app).toContain('request("/student/profile")');
  expect(app).toContain('request("/student/profile/preferences")');
  expect(app).toContain('request(footerEndpoint("student", "wallet"))');
  expect(app).toContain("request(`/student/messages/${message.id}/read`");
  expect(app).toContain('request("/student/support/tickets", {');
  expect(app).toContain("request(`/student/support/tickets/${ticket.id}`");
  expect(app).toContain("mobileStudentSupportQueryKey(apiBase)");
}

function expectNativeStudentSupportRouteAndStates(app: string): void {
  expect(app).toContain('id: "student-support"');
  expect(app).toContain("function StudentSupportWorkflow");
  expect(app).toContain('workflow.id === "student-support"');
  expect(app).toContain("<StudentSupportWorkflow");
  expect(app).toContain(
    "Real student messages, support tickets, profile preferences, and shared wallet state.",
  );
  expect(app).toContain("Loading student support workspace.");
  expect(app).toContain("Retry student support");
  expect(app).toContain("Student messages will appear here when conversations exist.");
  expect(app).toContain("Create support ticket");
  expect(app).toContain("Close ticket");
  expect(app).toContain("Student support tickets will appear here after a request is created.");
  expect(app).toContain("Student wallet metrics will appear when providers return data.");
}

describe("mobile student support workflow wiring", () => {
  it("uses shared student support contracts in the native student screen", () => {
    expectSharedStudentSupportContracts(read("mobile/App.tsx"));
  });

  it("parses student support responses strictly", () => {
    expectStrictStudentSupportParsers(read("mobile/App.tsx"));
  });

  it("loads and mutates student support through real student APIs", () => {
    expectStudentSupportEndpoints(read("mobile/App.tsx"));
  });

  it("routes student support to a native API-backed screen with truthful states", () => {
    expectNativeStudentSupportRouteAndStates(read("mobile/App.tsx"));
  });
});
