import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherLegalTemplatesPreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-legal-templates-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const teacherLegalTemplatesPath = "/api/user-preferences/teacher_legal_templates";

const defaultLegalTemplate = {
  id: "default_1",
  name: "GDPR Consent",
  subject: "Data Processing Consent",
  content:
    "As per GDPR regulations, we are writing to inform you that we collect and process personal data related to your child's enrollment and academic progress. This data is used solely for educational purposes and is stored securely in compliance with applicable data protection laws.",
  category: "privacy",
};

const validTeacherLegalTemplates: TeacherLegalTemplatesPreference = {
  templates: [
    {
      id: "legal-valid",
      name: "Valid Template",
      subject: "Valid subject",
      content: "Valid content",
      category: "general",
    },
  ],
};

const savedTeacherLegalTemplates: TeacherLegalTemplatesPreference = {
  templates: [
    {
      id: "legal-field-trip-consent",
      name: "Field Trip Consent",
      subject: "Field Trip Permission",
      content: "Please review and sign the field trip permission form before the scheduled event.",
      category: "consent",
    },
    {
      id: "legal-device-policy",
      name: "Device Policy",
      subject: "Student Device Use",
      content: "This policy explains the expectations for school-issued device use.",
      category: "policy",
    },
  ],
};

function cleanTeacherLegalTemplateTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function bearerToken(token: string) {
  return `Bearer ${token}`;
}

function createTeacherLegalTemplatesUser(role: "admin" | "teacher", label: string, name: string) {
  return createTestUser({
    role,
    school_id: SCHOOL,
    email: `teacher-legal-${label}-${RUN_ID}@test.edu`,
    name,
  });
}

function getTeacherLegalTemplates(token: string) {
  return request(app).get(teacherLegalTemplatesPath).set("Authorization", bearerToken(token));
}

function updateTeacherLegalTemplates(token: string, preferences: object) {
  return request(app)
    .put(teacherLegalTemplatesPath)
    .set("Authorization", bearerToken(token))
    .send({ preferences });
}

async function expectTeacherLegalTemplatesDefaults(token: string) {
  const defaultsRes = await getTeacherLegalTemplates(token);

  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body.status).toBe("success");
  expect(defaultsRes.body.data.templates).toHaveLength(2);
  expect(defaultsRes.body.data.templates[0]).toEqual(defaultLegalTemplate);
}

async function expectTeacherLegalTemplatesPersist(
  token: string,
  preferences: TeacherLegalTemplatesPreference,
) {
  const saveRes = await updateTeacherLegalTemplates(token, preferences);

  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: preferences });

  const storedRes = await getTeacherLegalTemplates(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(preferences);
}

async function expectInvalidTeacherLegalTemplates(token: string, preferences: object) {
  const res = await updateTeacherLegalTemplates(token, preferences);

  expect(res.status).toBe(400);
}

async function expectMalformedTeacherLegalTemplatesRejected(token: string) {
  const invalidPreferences = [
    {
      templates: [{ ...validTeacherLegalTemplates.templates[0], subject: "" }],
    },
    {
      templates: [{ ...validTeacherLegalTemplates.templates[0], category: "marketing" }],
    },
    {
      ...validTeacherLegalTemplates,
      labels: ["private"],
    },
  ];

  for (const preferences of invalidPreferences) {
    await expectInvalidTeacherLegalTemplates(token, preferences);
  }
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function expectTeacherLegalTemplatesWiring() {
  const page = readProjectFile("apps/web/src/pages/teacher/Messages/LegalTemplates/index.tsx");
  const hook = readProjectFile("apps/web/src/hooks/teacher/useTeacherLegalTemplates.ts");
  const barrel = readProjectFile("apps/web/src/hooks/teacher/index.ts");
  const route = readProjectFile("backend/routes/user-preferences.ts");
  const nativeConfirmCall = ["window", "confirm"].join(".");

  expect(page).toContain("useTeacherLegalTemplates");
  expect(page).toContain("useUpdateTeacherLegalTemplates");
  expect(page).toContain("ConfirmModal");
  expect(page).toContain("uuidv4()");
  expect(page).toContain("teacherLegalTemplateCategories");
  expect(page).not.toContain("Date.now()");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(page).not.toContain(nativeConfirmCall);
  expect(hook).toContain("/user-preferences/teacher_legal_templates");
  expect(hook).toContain("TEACHER_LEGAL_TEMPLATES_QUERY_KEY");
  expect(barrel).toContain('export * from "./useTeacherLegalTemplates"');
  expect(route).toContain("normalizeTeacherLegalTemplates");
  expect(route).toContain("teacherLegalTemplatesDataSchema");
}

afterEach(() => {
  cleanTeacherLegalTemplateTables();
});

describe("teacher legal template preference wires", () => {
  it("persists teacher legal templates with defaults and per-user isolation", async () => {
    cleanTeacherLegalTemplateTables();
    const teacher = createTeacherLegalTemplatesUser("teacher", "primary", "Legal Template Teacher");
    const otherTeacher = createTeacherLegalTemplatesUser(
      "teacher",
      "other",
      "Other Legal Template Teacher",
    );

    await expectTeacherLegalTemplatesDefaults(teacher.token);
    await expectTeacherLegalTemplatesPersist(teacher.token, savedTeacherLegalTemplates);
    await expectTeacherLegalTemplatesDefaults(otherTeacher.token);
  });

  it("rejects malformed legal template payloads and non-teacher access", async () => {
    cleanTeacherLegalTemplateTables();
    const teacher = createTeacherLegalTemplatesUser(
      "teacher",
      "invalid",
      "Invalid Legal Template Teacher",
    );
    const admin = createTeacherLegalTemplatesUser("admin", "admin", "Legal Template Admin");

    await expectMalformedTeacherLegalTemplatesRejected(teacher.token);

    const adminRes = await getTeacherLegalTemplates(admin.token);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Legal Templates page wired to typed hooks, UUID ids, and ConfirmModal", () => {
    expectTeacherLegalTemplatesWiring();
  });
});
