import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  ParentNotificationPreferences,
  ParentPreferences,
} from "../shared/parent-preferences";
import {
  parentNotificationPreferenceDefaults,
  parentPreferenceDefaults,
} from "../shared/parent-preferences";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-parent-preferences-school";
const EMAIL_DOMAIN = "parent-preferences.test";

let app: ReturnType<typeof buildApp>;
let parentToken: string;
let teacherToken: string;
let schoollessParentToken: string;

describe("Parent preferences API", () => {
  beforeAll(() => {
    cleanTable("user_preferences", SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);

    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    schoollessParentToken = createTestUser({
      role: "parent",
      school_id: null,
      email: `schoolless-parent@${EMAIL_DOMAIN}`,
    }).token;

    app = buildApp({
      path: "/api/user-preferences",
      router: userPreferencesRouter,
    });
  });

  afterAll(() => {
    cleanTable("user_preferences", SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns typed parent preference defaults when no row exists", async () => {
    const res = await request(app)
      .get("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: parentPreferenceDefaults,
    });
  });

  it("returns typed parent notification preference defaults when no row exists", async () => {
    const res = await request(app)
      .get("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: parentNotificationPreferenceDefaults,
    });
  });

  it("saves and reloads the exact parent preference values", async () => {
    const preferences: ParentPreferences = {
      announcements: false,
      feeReminders: false,
      gradeAlerts: true,
      attendanceAlerts: false,
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({ preferences });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({
      status: "success",
      data: preferences,
    });

    const listRes = await request(app)
      .get("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: preferences,
    });
  });

  it("saves and reloads the exact parent notification preference values", async () => {
    const preferences: ParentNotificationPreferences = {
      newMessage: false,
      announcements: true,
      feeReminders: false,
      gradeAlerts: true,
      attendanceAlerts: false,
      formReminders: true,
      conferenceUpdates: false,
      emailDigest: false,
      pushEnabled: true,
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({ preferences });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({
      status: "success",
      data: preferences,
    });

    const listRes = await request(app)
      .get("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: preferences,
    });
  });

  it("rejects partial or unknown parent preference payloads", async () => {
    const partialRes = await request(app)
      .put("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        preferences: {
          announcements: true,
          feeReminders: true,
          gradeAlerts: false,
        },
      });

    expect(partialRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        preferences: {
          announcements: true,
          feeReminders: true,
          gradeAlerts: false,
          attendanceAlerts: true,
          digestFrequency: "daily",
        },
      });

    expect(unknownKeyRes.status).toBe(400);
  });

  it("rejects partial or unknown parent notification preference payloads", async () => {
    const partialRes = await request(app)
      .put("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        preferences: {
          newMessage: true,
          announcements: true,
          feeReminders: true,
          gradeAlerts: false,
          attendanceAlerts: true,
          formReminders: true,
          conferenceUpdates: true,
          emailDigest: true,
        },
      });

    expect(partialRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        preferences: {
          ...parentNotificationPreferenceDefaults,
          marketingEmails: true,
        },
      });

    expect(unknownKeyRes.status).toBe(400);

    const invalidTypeRes = await request(app)
      .put("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        preferences: {
          ...parentNotificationPreferenceDefaults,
          pushEnabled: "yes",
        },
      });

    expect(invalidTypeRes.status).toBe(400);
  });

  it("keeps parent preferences role and school scoped", async () => {
    const teacherRes = await request(app)
      .get("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherRes.status).toBe(403);

    const schoollessParentRes = await request(app)
      .get("/api/user-preferences/parent_preferences")
      .set("Authorization", `Bearer ${schoollessParentToken}`);

    expect(schoollessParentRes.status).toBe(403);

    const teacherNotificationRes = await request(app)
      .get("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherNotificationRes.status).toBe(403);

    const schoollessNotificationRes = await request(app)
      .get("/api/user-preferences/parent_notifications")
      .set("Authorization", `Bearer ${schoollessParentToken}`);

    expect(schoollessNotificationRes.status).toBe(403);
  });
});
