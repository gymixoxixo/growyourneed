import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherAiPreferences } from "../shared/teacher-ai-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-ai-preferences-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const defaultTeacherAiPreferences: TeacherAiPreferences = {
  language: "English",
  tone: "Professional",
  autoSuggest: true,
  contextualHelp: true,
  historyRetention: "7 days",
};

const savedTeacherAiPreferences: TeacherAiPreferences = {
  language: "Arabic",
  tone: "Concise",
  autoSuggest: false,
  contextualHelp: true,
  historyRetention: "30 days",
};

type TestUser = ReturnType<typeof createTestUser>;

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function cleanTeacherAiPreferenceTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function createTeacherAiPreferenceTeacher(suffix: string, name: string): TestUser {
  return createTestUser({
    role: "teacher",
    school_id: SCHOOL,
    email: `teacher-ai-preferences-${suffix}-${RUN_ID}@test.edu`,
    name,
  });
}

function createTeacherAiPreferenceAdmin() {
  return createTestUser({
    role: "admin",
    school_id: SCHOOL,
    email: `teacher-ai-preferences-admin-${RUN_ID}@test.edu`,
    name: "AI Preferences Admin",
  });
}

function fetchTeacherAiPreferences(token: string) {
  return request(app)
    .get("/api/user-preferences/teacher_ai_preferences")
    .set("Authorization", authorizationHeader(token));
}

function saveTeacherAiPreferences(token: string, preferences: TeacherAiPreferences) {
  return request(app)
    .put("/api/user-preferences/teacher_ai_preferences")
    .set("Authorization", authorizationHeader(token))
    .send({ preferences });
}

type PreferenceResponse = Awaited<ReturnType<typeof fetchTeacherAiPreferences>>;

function expectDefaultAiPreferencesResponse(defaultsRes: PreferenceResponse) {
  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body).toEqual({
    status: "success",
    data: defaultTeacherAiPreferences,
  });
}

async function expectStoredAiPreferences(token: string) {
  const storedRes = await fetchTeacherAiPreferences(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(savedTeacherAiPreferences);
}

async function expectOtherTeacherAiDefaults(token: string, defaultsRes: PreferenceResponse) {
  const otherTeacherRes = await fetchTeacherAiPreferences(token);
  expect(otherTeacherRes.status).toBe(200);
  expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
}

async function persistAiPreferencesWithIsolation() {
  cleanTeacherAiPreferenceTables();
  const teacher = createTeacherAiPreferenceTeacher("primary", "AI Preferences Teacher");
  const otherTeacher = createTeacherAiPreferenceTeacher("other", "Other AI Preferences Teacher");
  const defaultsRes = await fetchTeacherAiPreferences(teacher.token);
  expectDefaultAiPreferencesResponse(defaultsRes);

  const saveRes = await saveTeacherAiPreferences(teacher.token, savedTeacherAiPreferences);
  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: savedTeacherAiPreferences });

  await expectStoredAiPreferences(teacher.token);
  await expectOtherTeacherAiDefaults(otherTeacher.token, defaultsRes);
}

type InvalidTeacherAiPreferencesPayload = Record<string, boolean | string | string[]>;

function invalidTeacherAiPreferences(overrides: InvalidTeacherAiPreferencesPayload) {
  return { ...defaultTeacherAiPreferences, ...overrides };
}

async function expectInvalidAiPreferencesRejected(
  token: string,
  preferences: InvalidTeacherAiPreferencesPayload,
) {
  const response = await request(app)
    .put("/api/user-preferences/teacher_ai_preferences")
    .set("Authorization", authorizationHeader(token))
    .send({ preferences });
  expect(response.status).toBe(400);
}

async function rejectMalformedAiPreferencesAndNonTeacherAccess() {
  cleanTeacherAiPreferenceTables();
  const teacher = createTeacherAiPreferenceTeacher("invalid", "Invalid AI Preferences Teacher");
  const admin = createTeacherAiPreferenceAdmin();

  await expectInvalidAiPreferencesRejected(
    teacher.token,
    invalidTeacherAiPreferences({ language: "Klingon" }),
  );
  await expectInvalidAiPreferencesRejected(
    teacher.token,
    invalidTeacherAiPreferences({ tone: "Sarcastic" }),
  );
  await expectInvalidAiPreferencesRejected(
    teacher.token,
    invalidTeacherAiPreferences({ historyRetention: "Forever" }),
  );
  await expectInvalidAiPreferencesRejected(teacher.token, {
    ...defaultTeacherAiPreferences,
    autoSuggest: "yes",
  });
  await expectInvalidAiPreferencesRejected(teacher.token, {
    ...defaultTeacherAiPreferences,
    labels: ["assistant"],
  });

  const adminRes = await fetchTeacherAiPreferences(admin.token);
  expect(adminRes.status).toBe(403);
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function readTeacherAiPreferenceWireSources() {
  return {
    page: readProjectFile("apps/web/src/pages/teacher/ConciergeAI/Settings/index.tsx"),
    hook: readProjectFile("apps/web/src/hooks/teacher/useTeacherAiPreferences.ts"),
    barrel: readProjectFile("apps/web/src/hooks/teacher/index.ts"),
    route: readProjectFile("backend/routes/user-preferences.ts"),
    validation: readProjectFile("backend/validations/index.ts"),
    shared: readProjectFile("shared/teacher-ai-preferences.ts"),
  };
}

function expectTeacherAiPreferencePageWires(page: string) {
  const nativeConfirmCall = ["window", "confirm"].join(".");
  expect(page).toContain("useTeacherAiPreferences");
  expect(page).toContain("useUpdateTeacherAiPreferences");
  expect(page).toContain("teacherAiPreferenceDefaults");
  expect(page).toContain("useAIProvider");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(page).not.toContain(nativeConfirmCall);
}

function expectTeacherAiPreferenceContractWires(
  sources: ReturnType<typeof readTeacherAiPreferenceWireSources>,
) {
  expect(sources.hook).toContain("/user-preferences/teacher_ai_preferences");
  expect(sources.hook).toContain("TEACHER_AI_PREFERENCES_QUERY_KEY");
  expect(sources.barrel).toContain('export * from "./useTeacherAiPreferences"');
  expect(sources.route).toContain("normalizeTeacherAiPreferences");
  expect(sources.route).toContain("teacherAiPreferencesDataSchema");
  expect(sources.validation).toContain("teacherAiPreferencesStoredSchema");
  expect(sources.shared).toContain("teacherAiPreferenceLanguages");
  expect(sources.shared).toContain("TeacherAiPreferences");
}

function verifyTeacherAiSettingsWires() {
  const sources = readTeacherAiPreferenceWireSources();
  expectTeacherAiPreferencePageWires(sources.page);
  expectTeacherAiPreferenceContractWires(sources);
}

afterEach(cleanTeacherAiPreferenceTables);

describe("teacher AI preference wires", () => {
  it(
    "persists AI preferences with defaults and per-user isolation",
    persistAiPreferencesWithIsolation,
  );
  it(
    "rejects malformed AI preference payloads and non-teacher access",
    rejectMalformedAiPreferencesAndNonTeacherAccess,
  );
  it(
    "keeps Teacher AI Settings wired to typed hooks and strict contracts",
    verifyTeacherAiSettingsWires,
  );
});
