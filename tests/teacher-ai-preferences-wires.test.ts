import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherAiPreferences,
} from "../shared/teacher-ai-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-ai-preferences-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherAiPreferenceTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherAiPreferenceTables();
});

describe("teacher AI preference wires", () => {
  it("persists AI preferences with defaults and per-user isolation", async () => {
    cleanTeacherAiPreferenceTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-ai-preferences-primary-${RUN_ID}@test.edu`,
      name: "AI Preferences Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-ai-preferences-other-${RUN_ID}@test.edu`,
      name: "Other AI Preferences Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body).toEqual({
      status: "success",
      data: {
        language: "English",
        tone: "Professional",
        autoSuggest: true,
        contextualHelp: true,
        historyRetention: "7 days",
      },
    });

    const saved: TeacherAiPreferences = {
      language: "Arabic",
      tone: "Concise",
      autoSuggest: false,
      contextualHelp: true,
      historyRetention: "30 days",
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed AI preference payloads and non-teacher access", async () => {
    cleanTeacherAiPreferenceTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-ai-preferences-invalid-${RUN_ID}@test.edu`,
      name: "Invalid AI Preferences Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-ai-preferences-admin-${RUN_ID}@test.edu`,
      name: "AI Preferences Admin",
    });
    const valid: TeacherAiPreferences = {
      language: "English",
      tone: "Professional",
      autoSuggest: true,
      contextualHelp: true,
      historyRetention: "7 days",
    };

    const invalidLanguageRes = await request(app)
      .put("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          language: "Klingon",
        },
      });
    expect(invalidLanguageRes.status).toBe(400);

    const invalidToneRes = await request(app)
      .put("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          tone: "Sarcastic",
        },
      });
    expect(invalidToneRes.status).toBe(400);

    const invalidRetentionRes = await request(app)
      .put("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          historyRetention: "Forever",
        },
      });
    expect(invalidRetentionRes.status).toBe(400);

    const invalidBooleanRes = await request(app)
      .put("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          autoSuggest: "yes",
        },
      });
    expect(invalidBooleanRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["assistant"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_ai_preferences")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps Teacher AI Settings wired to typed hooks and strict contracts", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/ConciergeAI/Settings/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherAiPreferences.ts",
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
      "shared/teacher-ai-preferences.ts",
    );
    const page = fs.readFileSync(pagePath, "utf8");
    const hook = fs.readFileSync(hookPath, "utf8");
    const barrel = fs.readFileSync(barrelPath, "utf8");
    const route = fs.readFileSync(routePath, "utf8");
    const validation = fs.readFileSync(validationPath, "utf8");
    const shared = fs.readFileSync(sharedPath, "utf8");
    const nativeConfirmCall = ["window", "confirm"].join(".");

    expect(page).toContain("useTeacherAiPreferences");
    expect(page).toContain("useUpdateTeacherAiPreferences");
    expect(page).toContain("teacherAiPreferenceDefaults");
    expect(page).toContain("useAIProvider");
    expect(page).not.toContain("useUserPreferences");
    expect(page).not.toContain("useSaveUserPreferences");
    expect(page).not.toContain(nativeConfirmCall);
    expect(hook).toContain("/user-preferences/teacher_ai_preferences");
    expect(hook).toContain("TEACHER_AI_PREFERENCES_QUERY_KEY");
    expect(barrel).toContain('export * from "./useTeacherAiPreferences"');
    expect(route).toContain("normalizeTeacherAiPreferences");
    expect(route).toContain("teacherAiPreferencesDataSchema");
    expect(validation).toContain("teacherAiPreferencesStoredSchema");
    expect(shared).toContain("teacherAiPreferenceLanguages");
    expect(shared).toContain("TeacherAiPreferences");
  });
});
