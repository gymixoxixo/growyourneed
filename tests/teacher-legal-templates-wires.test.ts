import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherLegalTemplatesPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-legal-templates-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherLegalTemplateTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherLegalTemplateTables();
});

describe("teacher legal template preference wires", () => {
  it("persists teacher legal templates with defaults and per-user isolation", async () => {
    cleanTeacherLegalTemplateTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-legal-primary-${RUN_ID}@test.edu`,
      name: "Legal Template Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-legal-other-${RUN_ID}@test.edu`,
      name: "Other Legal Template Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.status).toBe("success");
    expect(defaultsRes.body.data.templates).toHaveLength(2);
    expect(defaultsRes.body.data.templates[0]).toEqual({
      id: "default_1",
      name: "GDPR Consent",
      subject: "Data Processing Consent",
      content:
        "As per GDPR regulations, we are writing to inform you that we collect and process personal data related to your child's enrollment and academic progress. This data is used solely for educational purposes and is stored securely in compliance with applicable data protection laws.",
      category: "privacy",
    });

    const saved: TeacherLegalTemplatesPreference = {
      templates: [
        {
          id: "legal-field-trip-consent",
          name: "Field Trip Consent",
          subject: "Field Trip Permission",
          content:
            "Please review and sign the field trip permission form before the scheduled event.",
          category: "consent",
        },
        {
          id: "legal-device-policy",
          name: "Device Policy",
          subject: "Student Device Use",
          content:
            "This policy explains the expectations for school-issued device use.",
          category: "policy",
        },
      ],
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed legal template payloads and non-teacher access", async () => {
    cleanTeacherLegalTemplateTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-legal-invalid-${RUN_ID}@test.edu`,
      name: "Invalid Legal Template Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-legal-admin-${RUN_ID}@test.edu`,
      name: "Legal Template Admin",
    });
    const valid: TeacherLegalTemplatesPreference = {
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

    const emptySubjectRes = await request(app)
      .put("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          templates: [
            {
              ...valid.templates[0],
              subject: "",
            },
          ],
        },
      });
    expect(emptySubjectRes.status).toBe(400);

    const badCategoryRes = await request(app)
      .put("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          templates: [
            {
              ...valid.templates[0],
              category: "marketing",
            },
          ],
        },
      });
    expect(badCategoryRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["private"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_legal_templates")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Legal Templates page wired to typed hooks, UUID ids, and ConfirmModal", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Messages/LegalTemplates/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherLegalTemplates.ts",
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
  });
});
