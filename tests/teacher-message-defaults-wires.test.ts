import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherMessageDefaultsPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-message-defaults-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherMessageDefaultsTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherMessageDefaultsTables();
});

describe("teacher message defaults preference wires", () => {
  it("persists message defaults with defaults and per-user isolation", async () => {
    cleanTeacherMessageDefaultsTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-message-defaults-primary-${RUN_ID}@test.edu`,
      name: "Message Defaults Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-message-defaults-other-${RUN_ID}@test.edu`,
      name: "Other Message Defaults Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body).toEqual({
      status: "success",
      data: {
        general: {
          signature: "",
          defaultSubject: "",
          autoReply: false,
        },
        reply: {
          replyDelay: "immediately",
          includeOriginal: true,
        },
        scheduling: {
          sendAt: "09:00",
          timezone: "UTC",
        },
      },
    });

    const saved: TeacherMessageDefaultsPreference = {
      general: {
        signature: "Regards,\nMs. Rivera",
        defaultSubject: "Class update",
        autoReply: true,
      },
      reply: {
        replyDelay: "24h",
        includeOriginal: false,
      },
      scheduling: {
        sendAt: "08:45",
        timezone: "Europe/London",
      },
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed message defaults payloads and non-teacher access", async () => {
    cleanTeacherMessageDefaultsTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-message-defaults-invalid-${RUN_ID}@test.edu`,
      name: "Invalid Message Defaults Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-message-defaults-admin-${RUN_ID}@test.edu`,
      name: "Message Defaults Admin",
    });
    const valid: TeacherMessageDefaultsPreference = {
      general: {
        signature: "Regards",
        defaultSubject: "Class update",
        autoReply: false,
      },
      reply: {
        replyDelay: "1h",
        includeOriginal: true,
      },
      scheduling: {
        sendAt: "09:00",
        timezone: "UTC",
      },
    };

    const invalidDelayRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          reply: { ...valid.reply, replyDelay: "tomorrow" },
        },
      });
    expect(invalidDelayRes.status).toBe(400);

    const invalidSendTimeRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          scheduling: { ...valid.scheduling, sendAt: "27:00" },
        },
      });
    expect(invalidSendTimeRes.status).toBe(400);

    const invalidTimezoneRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          scheduling: { ...valid.scheduling, timezone: "Mars/Base" },
        },
      });
    expect(invalidTimezoneRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["family"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Message Defaults page wired to typed hooks and strict contracts", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Messages/Defaults/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherMessageDefaults.ts",
    );
    const barrelPath = path.join(process.cwd(), "src/hooks/teacher/index.ts");
    const routePath = path.join(
      process.cwd(),
      "backend/routes/user-preferences.ts",
    );
    const validationPath = path.join(
      process.cwd(),
      "backend/validations/index.ts",
    );
    const sharedPath = path.join(
      process.cwd(),
      "shared/teacher-message-preferences.ts",
    );
    const page = fs.readFileSync(pagePath, "utf8");
    const hook = fs.readFileSync(hookPath, "utf8");
    const barrel = fs.readFileSync(barrelPath, "utf8");
    const route = fs.readFileSync(routePath, "utf8");
    const validation = fs.readFileSync(validationPath, "utf8");
    const shared = fs.readFileSync(sharedPath, "utf8");
    const nativeConfirmCall = ["window", "confirm"].join(".");

    expect(page).toContain("useTeacherMessageDefaults");
    expect(page).toContain("useUpdateTeacherMessageDefaults");
    expect(page).toContain("teacherMessageDefaultsPreferenceDefaults");
    expect(page).toContain("teacherMessageDefaultReplyDelays");
    expect(page).not.toContain("useUserPreferences");
    expect(page).not.toContain("useSaveUserPreferences");
    expect(page).not.toContain("setDirty(true);\n  }, [general, reply");
    expect(page).not.toContain(nativeConfirmCall);
    expect(hook).toContain("/user-preferences/teacher_message_defaults");
    expect(hook).toContain("TEACHER_MESSAGE_DEFAULTS_QUERY_KEY");
    expect(barrel).toContain('export * from "./useTeacherMessageDefaults"');
    expect(route).toContain("normalizeTeacherMessageDefaults");
    expect(route).toContain("teacherMessageDefaultsDataSchema");
    expect(validation).toContain("teacherMessageDefaultsStoredSchema");
    expect(shared).toContain("teacherMessageDefaultReplyDelays");
    expect(shared).toContain("TeacherMessageDefaultsPreference");
  });
});
