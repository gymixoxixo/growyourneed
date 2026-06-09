import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherEmailTemplatesPreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-email-templates-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const savedTeacherEmailTemplates: TeacherEmailTemplatesPreference = {
  templates: [
    {
      id: "email-weekly-progress",
      name: "Weekly Progress",
      subject: "Weekly update for {{student_name}}",
      body: "Hi {{parent_name}},\n\nHere is the weekly update for {{student_name}}.",
    },
    {
      id: "email-missing-work",
      name: "Missing Work",
      subject: "{{assignment_title}} still needs attention",
      body: "Please help {{student_name}} complete {{assignment_title}} by {{due_date}}.",
    },
  ],
};

const validTeacherEmailTemplatePreference: TeacherEmailTemplatesPreference = {
  templates: [
    {
      id: "email-valid",
      name: "Valid Template",
      subject: "Valid subject",
      body: "Valid body",
    },
  ],
};

type TemplateField = "body" | "subject";
type TestUser = ReturnType<typeof createTestUser>;

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function cleanTeacherEmailTemplateTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function createTeacherEmailTemplateTeacher(suffix: string, name: string): TestUser {
  return createTestUser({
    role: "teacher",
    school_id: SCHOOL,
    email: `teacher-email-${suffix}-${RUN_ID}@test.edu`,
    name,
  });
}

function createEmailTemplateUsers() {
  return {
    teacher: createTeacherEmailTemplateTeacher("primary", "Email Template Teacher"),
    otherTeacher: createTeacherEmailTemplateTeacher("other", "Other Email Template Teacher"),
  };
}

function createEmailTemplateAdmin() {
  return createTestUser({
    role: "admin",
    school_id: SCHOOL,
    email: `teacher-email-admin-${RUN_ID}@test.edu`,
    name: "Email Template Admin",
  });
}

function fetchTeacherEmailTemplates(token: string) {
  return request(app)
    .get("/api/user-preferences/teacher_email_templates")
    .set("Authorization", authorizationHeader(token));
}

function saveTeacherEmailTemplates(token: string, preferences: TeacherEmailTemplatesPreference) {
  return request(app)
    .put("/api/user-preferences/teacher_email_templates")
    .set("Authorization", authorizationHeader(token))
    .send({ preferences });
}

type PreferenceResponse = Awaited<ReturnType<typeof fetchTeacherEmailTemplates>>;

function expectDefaultTemplatesResponse(defaultsRes: PreferenceResponse) {
  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body.status).toBe("success");
  expect(defaultsRes.body.data.templates).toHaveLength(2);
  expect(defaultsRes.body.data.templates[0]).toEqual({
    id: "default_1",
    name: "Welcome Parent",
    subject: "Welcome to {{school_name}}",
    body: "Dear {{parent_name}},\n\nWelcome to {{school_name}}! Your child {{student_name}} has been enrolled in {{class_name}}.",
  });
}

async function expectStoredTeacherTemplates(token: string) {
  const storedRes = await fetchTeacherEmailTemplates(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(savedTeacherEmailTemplates);
}

async function expectOtherTeacherDefaults(token: string, defaultsRes: PreferenceResponse) {
  const otherTeacherRes = await fetchTeacherEmailTemplates(token);
  expect(otherTeacherRes.status).toBe(200);
  expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
}

async function persistEmailTemplatesWithIsolation() {
  cleanTeacherEmailTemplateTables();
  const { teacher, otherTeacher } = createEmailTemplateUsers();
  const defaultsRes = await fetchTeacherEmailTemplates(teacher.token);
  expectDefaultTemplatesResponse(defaultsRes);

  const saveRes = await saveTeacherEmailTemplates(teacher.token, savedTeacherEmailTemplates);
  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: savedTeacherEmailTemplates });

  await expectStoredTeacherTemplates(teacher.token);
  await expectOtherTeacherDefaults(otherTeacher.token, defaultsRes);
}

function invalidTemplateWithEmpty(field: TemplateField): TeacherEmailTemplatesPreference {
  const template: TeacherEmailTemplatesPreference["templates"][number] = {
    ...validTeacherEmailTemplatePreference.templates[0],
    [field]: "",
  };
  return { templates: [template] };
}

async function expectRejectedTemplateUpdate(
  token: string,
  preferences: TeacherEmailTemplatesPreference,
) {
  const response = await saveTeacherEmailTemplates(token, preferences);
  expect(response.status).toBe(400);
}

async function expectUnknownTemplateKeysRejected(token: string) {
  const unknownKeyRes = await request(app)
    .put("/api/user-preferences/teacher_email_templates")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        ...validTeacherEmailTemplatePreference,
        labels: ["private"],
      },
    });
  expect(unknownKeyRes.status).toBe(400);
}

async function rejectMalformedTemplatesAndNonTeacherAccess() {
  cleanTeacherEmailTemplateTables();
  const teacher = createTeacherEmailTemplateTeacher("invalid", "Invalid Email Template Teacher");
  const admin = createEmailTemplateAdmin();

  await expectRejectedTemplateUpdate(teacher.token, invalidTemplateWithEmpty("subject"));
  await expectRejectedTemplateUpdate(teacher.token, invalidTemplateWithEmpty("body"));
  await expectUnknownTemplateKeysRejected(teacher.token);

  const adminRes = await fetchTeacherEmailTemplates(admin.token);
  expect(adminRes.status).toBe(403);
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function readTeacherEmailTemplateWireSources() {
  return {
    page: readProjectFile("apps/web/src/pages/teacher/Messages/EmailTemplates/index.tsx"),
    hook: readProjectFile("apps/web/src/hooks/teacher/useTeacherEmailTemplates.ts"),
    barrel: readProjectFile("apps/web/src/hooks/teacher/index.ts"),
    route: readProjectFile("backend/routes/user-preferences.ts"),
  };
}

function expectTeacherEmailTemplatePageWire(page: string) {
  const nativeConfirmCall = ["window", "confirm"].join(".");
  expect(page).toContain("useTeacherEmailTemplates");
  expect(page).toContain("useUpdateTeacherEmailTemplates");
  expect(page).toContain("ConfirmModal");
  expect(page).toContain("uuidv4()");
  expect(page).toContain("teacherEmailTemplateVariables");
  expect(page).not.toContain("Date.now()");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(page).not.toContain(nativeConfirmCall);
}

function expectTeacherEmailTemplateContractWires(
  sources: ReturnType<typeof readTeacherEmailTemplateWireSources>,
) {
  expect(sources.hook).toContain("/user-preferences/teacher_email_templates");
  expect(sources.hook).toContain("TEACHER_EMAIL_TEMPLATES_QUERY_KEY");
  expect(sources.barrel).toContain('export * from "./useTeacherEmailTemplates"');
  expect(sources.route).toContain("normalizeTeacherEmailTemplates");
  expect(sources.route).toContain("teacherEmailTemplatesDataSchema");
}

function keepTeacherEmailTemplatesPageWired() {
  const sources = readTeacherEmailTemplateWireSources();
  expectTeacherEmailTemplatePageWire(sources.page);
  expectTeacherEmailTemplateContractWires(sources);
}

afterEach(cleanTeacherEmailTemplateTables);

describe("teacher email template preference wires", () => {
  it(
    "persists teacher email templates with defaults and per-user isolation",
    persistEmailTemplatesWithIsolation,
  );
  it(
    "rejects malformed email template payloads and non-teacher access",
    rejectMalformedTemplatesAndNonTeacherAccess,
  );
  it(
    "keeps the Teacher Email Templates page wired to typed hooks, UUID ids, and ConfirmModal",
    keepTeacherEmailTemplatesPageWired,
  );
});
