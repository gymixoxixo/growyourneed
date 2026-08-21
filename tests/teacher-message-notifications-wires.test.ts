import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherMessageNotificationsPreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-message-notifications-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const teacherMessageNotificationsPath = "/api/user-preferences/teacher_message_notifications";

const teacherMessageNotificationsDefaults: TeacherMessageNotificationsPreference = {
  channels: { email: true, push: true, sms: false },
  rules: {
    newMessage: true,
    reply: true,
    urgent: true,
    unreadReminder: true,
  },
  quiet: { enabled: false, start: "22:00", end: "07:00" },
};

const validTeacherMessageNotifications: TeacherMessageNotificationsPreference = {
  ...teacherMessageNotificationsDefaults,
  quiet: { enabled: true, start: "22:00", end: "07:00" },
};

const savedTeacherMessageNotifications: TeacherMessageNotificationsPreference = {
  channels: { email: true, push: false, sms: true },
  rules: {
    newMessage: true,
    reply: false,
    urgent: true,
    unreadReminder: false,
  },
  quiet: { enabled: true, start: "21:30", end: "06:15" },
};

function cleanTeacherMessageNotificationTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function bearerToken(token: string) {
  return `Bearer ${token}`;
}

function createTeacherMessageNotificationsUser(
  role: "admin" | "teacher",
  label: string,
  name: string,
) {
  return createTestUser({
    role,
    school_id: SCHOOL,
    email: `teacher-message-notify-${label}-${RUN_ID}@test.edu`,
    name,
  });
}

function getTeacherMessageNotifications(token: string) {
  return request(app).get(teacherMessageNotificationsPath).set("Authorization", bearerToken(token));
}

function updateTeacherMessageNotifications(token: string, preferences: object) {
  return request(app)
    .put(teacherMessageNotificationsPath)
    .set("Authorization", bearerToken(token))
    .send({ preferences });
}

async function expectTeacherMessageNotificationsDefaults(token: string) {
  const defaultsRes = await getTeacherMessageNotifications(token);

  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body).toEqual({
    status: "success",
    data: teacherMessageNotificationsDefaults,
  });
}

async function expectTeacherMessageNotificationsPersist(
  token: string,
  preferences: TeacherMessageNotificationsPreference,
) {
  const saveRes = await updateTeacherMessageNotifications(token, preferences);

  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: preferences });

  const storedRes = await getTeacherMessageNotifications(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(preferences);
}

async function expectInvalidTeacherMessageNotifications(token: string, preferences: object) {
  const res = await updateTeacherMessageNotifications(token, preferences);

  expect(res.status).toBe(400);
}

async function expectMalformedTeacherMessageNotificationsRejected(token: string) {
  const invalidPreferences = [
    {
      ...validTeacherMessageNotifications,
      quiet: { ...validTeacherMessageNotifications.quiet, start: "25:00" },
    },
    {
      ...validTeacherMessageNotifications,
      channels: { ...validTeacherMessageNotifications.channels, sms: "enabled" },
    },
    {
      ...validTeacherMessageNotifications,
      labels: ["classroom"],
    },
  ];

  for (const preferences of invalidPreferences) {
    await expectInvalidTeacherMessageNotifications(token, preferences);
  }
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function readTeacherMessageNotificationsWires() {
  return {
    page: readProjectFile("apps/web/src/pages/teacher/Messages/MessageNotifications/index.tsx"),
    hook: readProjectFile("apps/web/src/hooks/teacher/useTeacherMessageNotifications.ts"),
    barrel: readProjectFile("apps/web/src/hooks/teacher/index.ts"),
    route: readProjectFile("backend/routes/user-preferences.ts"),
  };
}

function expectTeacherMessageNotificationsWiring() {
  const { page, hook, barrel, route } = readTeacherMessageNotificationsWires();

  expect(page).toContain("useTeacherMessageNotifications");
  expect(page).toContain("useUpdateTeacherMessageNotifications");
  expect(page).toContain("teacherMessageNotificationsPreferenceDefaults");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(hook).toContain("/user-preferences/teacher_message_notifications");
  expect(hook).toContain("TEACHER_MESSAGE_NOTIFICATIONS_QUERY_KEY");
  expect(barrel).toContain('export * from "./useTeacherMessageNotifications"');
  expect(route).toContain("normalizeTeacherMessageNotifications");
  expect(route).toContain("teacherMessageNotificationsDataSchema");
}

afterEach(() => {
  cleanTeacherMessageNotificationTables();
});

describe("teacher message notification preference wires", () => {
  it("persists message notification settings with defaults and per-user isolation", async () => {
    cleanTeacherMessageNotificationTables();
    const teacher = createTeacherMessageNotificationsUser(
      "teacher",
      "primary",
      "Message Notification Teacher",
    );
    const otherTeacher = createTeacherMessageNotificationsUser(
      "teacher",
      "other",
      "Other Message Notification Teacher",
    );

    await expectTeacherMessageNotificationsDefaults(teacher.token);
    await expectTeacherMessageNotificationsPersist(teacher.token, savedTeacherMessageNotifications);
    await expectTeacherMessageNotificationsDefaults(otherTeacher.token);
  });

  it("rejects malformed message notification payloads and non-teacher access", async () => {
    cleanTeacherMessageNotificationTables();
    const teacher = createTeacherMessageNotificationsUser(
      "teacher",
      "invalid",
      "Invalid Message Notification Teacher",
    );
    const admin = createTeacherMessageNotificationsUser(
      "admin",
      "admin",
      "Message Notification Admin",
    );

    await expectMalformedTeacherMessageNotificationsRejected(teacher.token);

    const adminRes = await getTeacherMessageNotifications(admin.token);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Message Notifications page wired to typed hooks and strict contracts", () => {
    expectTeacherMessageNotificationsWiring();
  });
});
