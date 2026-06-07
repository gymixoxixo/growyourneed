import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherEmailTemplatesPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-email-templates-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherEmailTemplateTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherEmailTemplateTables();
});

describe("teacher email template preference wires", () => {
  it("persists teacher email templates with defaults and per-user isolation", async () => {
    cleanTeacherEmailTemplateTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-email-primary-${RUN_ID}@test.edu`,
      name: "Email Template Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-email-other-${RUN_ID}@test.edu`,
      name: "Other Email Template Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.status).toBe("success");
    expect(defaultsRes.body.data.templates).toHaveLength(2);
    expect(defaultsRes.body.data.templates[0]).toEqual({
      id: "default_1",
      name: "Welcome Parent",
      subject: "Welcome to {{school_name}}",
      body: "Dear {{parent_name}},\n\nWelcome to {{school_name}}! Your child {{student_name}} has been enrolled in {{class_name}}.",
    });

    const saved: TeacherEmailTemplatesPreference = {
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

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed email template payloads and non-teacher access", async () => {
    cleanTeacherEmailTemplateTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-email-invalid-${RUN_ID}@test.edu`,
      name: "Invalid Email Template Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-email-admin-${RUN_ID}@test.edu`,
      name: "Email Template Admin",
    });
    const valid: TeacherEmailTemplatesPreference = {
      templates: [
        {
          id: "email-valid",
          name: "Valid Template",
          subject: "Valid subject",
          body: "Valid body",
        },
      ],
    };

    const emptySubjectRes = await request(app)
      .put("/api/user-preferences/teacher_email_templates")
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

    const emptyBodyRes = await request(app)
      .put("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          templates: [
            {
              ...valid.templates[0],
              body: "",
            },
          ],
        },
      });
    expect(emptyBodyRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["private"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_email_templates")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Email Templates page wired to typed hooks, UUID ids, and ConfirmModal", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Messages/EmailTemplates/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherEmailTemplates.ts",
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

    expect(page).toContain("useTeacherEmailTemplates");
    expect(page).toContain("useUpdateTeacherEmailTemplates");
    expect(page).toContain("ConfirmModal");
    expect(page).toContain("uuidv4()");
    expect(page).toContain("teacherEmailTemplateVariables");
    expect(page).not.toContain("Date.now()");
    expect(page).not.toContain("useUserPreferences");
    expect(page).not.toContain("useSaveUserPreferences");
    expect(page).not.toContain(nativeConfirmCall);
    expect(hook).toContain("/user-preferences/teacher_email_templates");
    expect(hook).toContain("TEACHER_EMAIL_TEMPLATES_QUERY_KEY");
    expect(barrel).toContain('export * from "./useTeacherEmailTemplates"');
    expect(route).toContain("normalizeTeacherEmailTemplates");
    expect(route).toContain("teacherEmailTemplatesDataSchema");
  });
});
