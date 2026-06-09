import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherMessagesAppearancePreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-messages-appearance-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const teacherMessagesAppearancePath = "/api/user-preferences/teacher_messages_appearance";

const teacherMessagesAppearanceDefaults: TeacherMessagesAppearancePreference = {
  theme: {
    accentColor: "#4F46E5",
    fontSize: "medium",
    density: "comfortable",
  },
  layout: {
    preview: "split",
    sortBy: "newest",
  },
  signature: {
    text: "",
    showAvatar: true,
  },
};

const savedTeacherMessagesAppearance: TeacherMessagesAppearancePreference = {
  theme: {
    accentColor: "#0F766E",
    fontSize: "large",
    density: "compact",
  },
  layout: {
    preview: "full",
    sortBy: "unread",
  },
  signature: {
    text: "Regards,\nMs. Rivera",
    showAvatar: false,
  },
};

function cleanTeacherMessagesAppearanceTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function bearerToken(token: string) {
  return `Bearer ${token}`;
}

function createTeacherMessagesAppearanceUser(
  role: "admin" | "teacher",
  label: string,
  name: string,
) {
  return createTestUser({
    role,
    school_id: SCHOOL,
    email: `teacher-messages-appearance-${label}-${RUN_ID}@test.edu`,
    name,
  });
}

function getTeacherMessagesAppearance(token: string) {
  return request(app).get(teacherMessagesAppearancePath).set("Authorization", bearerToken(token));
}

function updateTeacherMessagesAppearance(token: string, preferences: object) {
  return request(app)
    .put(teacherMessagesAppearancePath)
    .set("Authorization", bearerToken(token))
    .send({ preferences });
}

async function expectTeacherMessagesAppearanceDefaults(token: string) {
  const defaultsRes = await getTeacherMessagesAppearance(token);

  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body).toEqual({
    status: "success",
    data: teacherMessagesAppearanceDefaults,
  });
}

async function expectTeacherMessagesAppearancePersists(
  token: string,
  preferences: TeacherMessagesAppearancePreference,
) {
  const saveRes = await updateTeacherMessagesAppearance(token, preferences);

  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: preferences });

  const storedRes = await getTeacherMessagesAppearance(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(preferences);
}

async function expectInvalidTeacherMessagesAppearance(token: string, preferences: object) {
  const res = await updateTeacherMessagesAppearance(token, preferences);

  expect(res.status).toBe(400);
}

async function expectMalformedTeacherMessagesAppearancesRejected(token: string) {
  const invalidPreferences = [
    {
      ...teacherMessagesAppearanceDefaults,
      theme: { ...teacherMessagesAppearanceDefaults.theme, accentColor: "indigo" },
    },
    {
      ...teacherMessagesAppearanceDefaults,
      theme: { ...teacherMessagesAppearanceDefaults.theme, fontSize: "giant" },
    },
    {
      ...teacherMessagesAppearanceDefaults,
      layout: { ...teacherMessagesAppearanceDefaults.layout, sortBy: "random" },
    },
    {
      ...teacherMessagesAppearanceDefaults,
      labels: ["classroom"],
    },
  ];

  for (const preferences of invalidPreferences) {
    await expectInvalidTeacherMessagesAppearance(token, preferences);
  }
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function readTeacherMessagesAppearanceWires() {
  return {
    page: readProjectFile("apps/web/src/pages/teacher/Messages/Appearance/index.tsx"),
    hook: readProjectFile("apps/web/src/hooks/teacher/useTeacherMessagesAppearance.ts"),
    barrel: readProjectFile("apps/web/src/hooks/teacher/index.ts"),
    route: readProjectFile("backend/routes/user-preferences.ts"),
    validation: readProjectFile("backend/validations/index.ts"),
    shared: readProjectFile("shared/teacher-message-preferences.ts"),
  };
}

function expectTeacherMessagesAppearanceWiring() {
  const { page, hook, barrel, route, validation, shared } = readTeacherMessagesAppearanceWires();
  const nativeConfirmCall = ["window", "confirm"].join(".");

  expect(page).toContain("useTeacherMessagesAppearance");
  expect(page).toContain("useUpdateTeacherMessagesAppearance");
  expect(page).toContain("teacherMessagesAppearancePreferenceDefaults");
  expect(page).toContain("teacherMessagesAppearanceFontSizes");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(page).not.toContain("setDirty(true);\n  }, [theme, layout");
  expect(page).not.toContain(nativeConfirmCall);
  expect(hook).toContain("/user-preferences/teacher_messages_appearance");
  expect(hook).toContain("TEACHER_MESSAGES_APPEARANCE_QUERY_KEY");
  expect(barrel).toContain('export * from "./useTeacherMessagesAppearance"');
  expect(route).toContain("normalizeTeacherMessagesAppearance");
  expect(route).toContain("teacherMessagesAppearanceDataSchema");
  expect(validation).toContain("teacherMessagesAppearanceStoredSchema");
  expect(shared).toContain("teacherMessagesAppearanceFontSizes");
  expect(shared).toContain("TeacherMessagesAppearancePreference");
}

afterEach(() => {
  cleanTeacherMessagesAppearanceTables();
});

describe("teacher messages appearance preference wires", () => {
  it("persists messages appearance settings with defaults and per-user isolation", async () => {
    cleanTeacherMessagesAppearanceTables();
    const teacher = createTeacherMessagesAppearanceUser(
      "teacher",
      "primary",
      "Messages Appearance Teacher",
    );
    const otherTeacher = createTeacherMessagesAppearanceUser(
      "teacher",
      "other",
      "Other Messages Appearance Teacher",
    );

    await expectTeacherMessagesAppearanceDefaults(teacher.token);
    await expectTeacherMessagesAppearancePersists(teacher.token, savedTeacherMessagesAppearance);
    await expectTeacherMessagesAppearanceDefaults(otherTeacher.token);
  });

  it("rejects malformed messages appearance payloads and non-teacher access", async () => {
    cleanTeacherMessagesAppearanceTables();
    const teacher = createTeacherMessagesAppearanceUser(
      "teacher",
      "invalid",
      "Invalid Messages Appearance Teacher",
    );
    const admin = createTeacherMessagesAppearanceUser(
      "admin",
      "admin",
      "Messages Appearance Admin",
    );

    await expectMalformedTeacherMessagesAppearancesRejected(teacher.token);

    const adminRes = await getTeacherMessagesAppearance(admin.token);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Messages Appearance page wired to typed hooks and strict contracts", () => {
    expectTeacherMessagesAppearanceWiring();
  });
});
