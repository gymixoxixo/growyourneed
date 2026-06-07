import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherMessageNotificationsPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-message-notifications-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherMessageNotificationTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherMessageNotificationTables();
});

describe("teacher message notification preference wires", () => {
  it("persists message notification settings with defaults and per-user isolation", async () => {
    cleanTeacherMessageNotificationTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-message-notify-primary-${RUN_ID}@test.edu`,
      name: "Message Notification Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-message-notify-other-${RUN_ID}@test.edu`,
      name: "Other Message Notification Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body).toEqual({
      status: "success",
      data: {
        channels: { email: true, push: true, sms: false },
        rules: {
          newMessage: true,
          reply: true,
          urgent: true,
          unreadReminder: true,
        },
        quiet: { enabled: false, start: "22:00", end: "07:00" },
      },
    });

    const saved: TeacherMessageNotificationsPreference = {
      channels: { email: true, push: false, sms: true },
      rules: {
        newMessage: true,
        reply: false,
        urgent: true,
        unreadReminder: false,
      },
      quiet: { enabled: true, start: "21:30", end: "06:15" },
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed message notification payloads and non-teacher access", async () => {
    cleanTeacherMessageNotificationTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-message-notify-invalid-${RUN_ID}@test.edu`,
      name: "Invalid Message Notification Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-message-notify-admin-${RUN_ID}@test.edu`,
      name: "Message Notification Admin",
    });
    const valid: TeacherMessageNotificationsPreference = {
      channels: { email: true, push: true, sms: false },
      rules: {
        newMessage: true,
        reply: true,
        urgent: true,
        unreadReminder: true,
      },
      quiet: { enabled: true, start: "22:00", end: "07:00" },
    };

    const invalidTimeRes = await request(app)
      .put("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          quiet: { ...valid.quiet, start: "25:00" },
        },
      });
    expect(invalidTimeRes.status).toBe(400);

    const invalidChannelRes = await request(app)
      .put("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          channels: { ...valid.channels, sms: "enabled" },
        },
      });
    expect(invalidChannelRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["classroom"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_message_notifications")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Message Notifications page wired to typed hooks and strict contracts", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Messages/MessageNotifications/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherMessageNotifications.ts",
    );
    const barrelPath = path.join(process.cwd(), "src/hooks/teacher/index.ts");
    const routePath = path.join(
      process.cwd(),
      "backend/routes/user-preferences.ts",
    );
    const page = fs.readFileSync(pagePath, "utf8");
    const hook = fs.readFileSync(hookPath, "utf8");
    const barrel = fs.readFileSync(barrelPath, "utf8");
    const route = fs.readFileSync(routePath, "utf8");

    expect(page).toContain("useTeacherMessageNotifications");
    expect(page).toContain("useUpdateTeacherMessageNotifications");
    expect(page).toContain("teacherMessageNotificationsPreferenceDefaults");
    expect(page).not.toContain("useUserPreferences");
    expect(page).not.toContain("useSaveUserPreferences");
    expect(hook).toContain("/user-preferences/teacher_message_notifications");
    expect(hook).toContain("TEACHER_MESSAGE_NOTIFICATIONS_QUERY_KEY");
    expect(barrel).toContain(
      'export * from "./useTeacherMessageNotifications"',
    );
    expect(route).toContain("normalizeTeacherMessageNotifications");
    expect(route).toContain("teacherMessageNotificationsDataSchema");
  });
});
