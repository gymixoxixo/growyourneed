import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedTeacherCommunicationContracts(
  app: string,
  shared: string,
  messagesRoute: string,
): void {
  expect(app).toContain('from "../shared/teacher-communication"');
  expect(app).toContain('from "../shared/teacher-help"');
  expect(app).toContain('from "../shared/teacher-message-preferences"');
  expect(app).toContain("TeacherCommunicationSnapshot");
  expect(app).toContain("TeacherMessageRow");
  expect(app).toContain("TeacherHelpArticle");
  expect(app).toContain("TeacherHelpCategorySummary");
  expect(app).toContain("TeacherMessageDefaultsPreference");
  expect(app).toContain("TeacherMessageNotificationsPreference");
  expect(app).toContain("TeacherNotificationPreferences");
  expect(shared).toContain("export interface TeacherMessageRow");
  expect(shared).toContain("export interface TeacherMessageReadRow");
  expect(shared).toContain("export interface TeacherMessageListResponse");
  expect(messagesRoute).toContain("TeacherMessageRow");
  expect(messagesRoute).toContain("TeacherMessageReadRow");
  expect(messagesRoute).not.toContain("interface MessageRow");
  expect(messagesRoute).not.toContain("interface MessageReadRow");
}

function expectStrictTeacherCommunicationParsers(app: string): void {
  expect(app).toContain("function parseTeacherMessage");
  expect(app).toContain("function parseTeacherHelpArticle");
  expect(app).toContain("function parseTeacherHelpCategory");
  expect(app).toContain("function parseTeacherNotificationPreferences");
  expect(app).toContain("function parseTeacherMessageNotifications");
  expect(app).toContain("function parseTeacherMessageDefaults");
  expect(app).toContain("isOneOf(replyDelay, teacherMessageDefaultReplyDelays)");
  expect(app).toContain("isOneOf(timezone, teacherMessageDefaultTimezones)");
  expect(app).toContain("parseIndividualWalletAppData(walletPayload)");
}

function expectTeacherCommunicationEndpoints(app: string): void {
  expect(app).toContain('request("/teacher/messages")');
  expect(app).toContain('request("/teacher/help/categories")');
  expect(app).toContain('request("/teacher/help/articles")');
  expect(app).toContain('request("/user-preferences/teacher_notifications")');
  expect(app).toContain('request("/user-preferences/teacher_message_notifications")');
  expect(app).toContain('request("/user-preferences/teacher_message_defaults")');
  expect(app).toContain('request(footerEndpoint("teacher", "wallet"))');
  expect(app).toContain("request(`/teacher/messages/${message.id}/read`");
  expect(app).toContain("mobileTeacherCommunicationQueryKey(apiBase)");
}

function expectNativeTeacherCommunicationRouteAndStates(app: string): void {
  expect(app).toContain('id: "teacher-communication"');
  expect(app).toContain('path: "/teacher/help/categories"');
  expect(app).toContain('path: "/teacher/help/articles"');
  expect(app).toContain('path: "/user-preferences/teacher_notifications"');
  expect(app).toContain("function TeacherCommunicationWorkflow");
  expect(app).toContain('workflow.id === "teacher-communication"');
  expect(app).toContain("<TeacherCommunicationWorkflow");
  expect(app).toContain(
    "Real teacher messages, published help content, scoped preferences, and shared wallet",
  );
  expect(app).toContain("Loading teacher communication workspace.");
  expect(app).toContain("Retry teacher communication");
  expect(app).toContain("Teacher messages will appear here when conversations exist.");
  expect(app).toContain("Published teacher help categories will appear here.");
  expect(app).toContain("Published teacher help articles will appear here.");
  expect(app).toContain("Wallet app metrics will appear when providers return data.");
}

describe("mobile teacher communication workflow wiring", () => {
  it("uses shared teacher communication contracts in native and backend code", () => {
    expectSharedTeacherCommunicationContracts(
      read("mobile/App.tsx"),
      read("shared/teacher-communication.ts"),
      read("backend/routes/teacher/messages.ts"),
    );
  });

  it("parses teacher communication responses strictly", () => {
    expectStrictTeacherCommunicationParsers(read("mobile/App.tsx"));
  });

  it("loads teacher communication through real teacher APIs", () => {
    expectTeacherCommunicationEndpoints(read("mobile/App.tsx"));
  });

  it("routes teacher communication to a native API-backed screen with truthful states", () => {
    expectNativeTeacherCommunicationRouteAndStates(read("mobile/App.tsx"));
  });
});
