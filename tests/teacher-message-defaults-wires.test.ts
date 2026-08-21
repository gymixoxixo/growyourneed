import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherMessageDefaultsPreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-message-defaults-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const teacherMessageDefaultsPath = "/api/user-preferences/teacher_message_defaults";

const teacherMessageDefaults: TeacherMessageDefaultsPreference = {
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
};

const validTeacherMessageDefaults: TeacherMessageDefaultsPreference = {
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

const savedTeacherMessageDefaults: TeacherMessageDefaultsPreference = {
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

function cleanTeacherMessageDefaultsTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function bearerToken(token: string) {
  return `Bearer ${token}`;
}

function createTeacherMessageDefaultsUser(role: "admin" | "teacher", label: string, name: string) {
  return createTestUser({
    role,
    school_id: SCHOOL,
    email: `teacher-message-defaults-${label}-${RUN_ID}@test.edu`,
    name,
  });
}

function getTeacherMessageDefaults(token: string) {
  return request(app).get(teacherMessageDefaultsPath).set("Authorization", bearerToken(token));
}

function updateTeacherMessageDefaults(token: string, preferences: object) {
  return request(app)
    .put(teacherMessageDefaultsPath)
    .set("Authorization", bearerToken(token))
    .send({ preferences });
}

async function expectTeacherMessageDefaults(token: string) {
  const defaultsRes = await getTeacherMessageDefaults(token);

  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body).toEqual({
    status: "success",
    data: teacherMessageDefaults,
  });
}

async function expectTeacherMessageDefaultsPersist(
  token: string,
  preferences: TeacherMessageDefaultsPreference,
) {
  const saveRes = await updateTeacherMessageDefaults(token, preferences);

  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: preferences });

  const storedRes = await getTeacherMessageDefaults(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(preferences);
}

async function expectInvalidTeacherMessageDefaults(token: string, preferences: object) {
  const res = await updateTeacherMessageDefaults(token, preferences);

  expect(res.status).toBe(400);
}

async function expectMalformedTeacherMessageDefaultsRejected(token: string) {
  const invalidPreferences = [
    {
      ...validTeacherMessageDefaults,
      reply: { ...validTeacherMessageDefaults.reply, replyDelay: "tomorrow" },
    },
    {
      ...validTeacherMessageDefaults,
      scheduling: { ...validTeacherMessageDefaults.scheduling, sendAt: "27:00" },
    },
    {
      ...validTeacherMessageDefaults,
      scheduling: { ...validTeacherMessageDefaults.scheduling, timezone: "Mars/Base" },
    },
    {
      ...validTeacherMessageDefaults,
      labels: ["family"],
    },
  ];

  for (const preferences of invalidPreferences) {
    await expectInvalidTeacherMessageDefaults(token, preferences);
  }
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function readTeacherMessageDefaultsWires() {
  return {
    page: readProjectFile("apps/web/src/pages/teacher/Messages/Defaults/index.tsx"),
    hook: readProjectFile("apps/web/src/hooks/teacher/useTeacherMessageDefaults.ts"),
    barrel: readProjectFile("apps/web/src/hooks/teacher/index.ts"),
    route: readProjectFile("backend/routes/user-preferences.ts"),
    validation: readProjectFile("backend/validations/index.ts"),
    shared: readProjectFile("shared/teacher-message-preferences.ts"),
  };
}

function expectTeacherMessageDefaultsWiring() {
  const { page, hook, barrel, route, validation, shared } = readTeacherMessageDefaultsWires();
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
}

afterEach(() => {
  cleanTeacherMessageDefaultsTables();
});

describe("teacher message defaults preference wires", () => {
  it("persists message defaults with defaults and per-user isolation", async () => {
    cleanTeacherMessageDefaultsTables();
    const teacher = createTeacherMessageDefaultsUser(
      "teacher",
      "primary",
      "Message Defaults Teacher",
    );
    const otherTeacher = createTeacherMessageDefaultsUser(
      "teacher",
      "other",
      "Other Message Defaults Teacher",
    );

    await expectTeacherMessageDefaults(teacher.token);
    await expectTeacherMessageDefaultsPersist(teacher.token, savedTeacherMessageDefaults);
    await expectTeacherMessageDefaults(otherTeacher.token);
  });

  it("rejects malformed message defaults payloads and non-teacher access", async () => {
    cleanTeacherMessageDefaultsTables();
    const teacher = createTeacherMessageDefaultsUser(
      "teacher",
      "invalid",
      "Invalid Message Defaults Teacher",
    );
    const admin = createTeacherMessageDefaultsUser("admin", "admin", "Message Defaults Admin");

    await expectMalformedTeacherMessageDefaultsRejected(teacher.token);

    const adminRes = await getTeacherMessageDefaults(admin.token);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Message Defaults page wired to typed hooks and strict contracts", () => {
    expectTeacherMessageDefaultsWiring();
  });
});
