import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherMessagesAppearancePreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-messages-appearance-${RUN_ID}`;

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherMessagesAppearanceTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherMessagesAppearanceTables();
});

describe("teacher messages appearance preference wires", () => {
  it("persists messages appearance settings with defaults and per-user isolation", async () => {
    cleanTeacherMessagesAppearanceTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-messages-appearance-primary-${RUN_ID}@test.edu`,
      name: "Messages Appearance Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-messages-appearance-other-${RUN_ID}@test.edu`,
      name: "Other Messages Appearance Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body).toEqual({
      status: "success",
      data: {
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
      },
    });

    const saved: TeacherMessagesAppearancePreference = {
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

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed messages appearance payloads and non-teacher access", async () => {
    cleanTeacherMessagesAppearanceTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-messages-appearance-invalid-${RUN_ID}@test.edu`,
      name: "Invalid Messages Appearance Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-messages-appearance-admin-${RUN_ID}@test.edu`,
      name: "Messages Appearance Admin",
    });
    const valid: TeacherMessagesAppearancePreference = {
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
        text: "Regards",
        showAvatar: true,
      },
    };

    const badColorRes = await request(app)
      .put("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          theme: { ...valid.theme, accentColor: "indigo" },
        },
      });
    expect(badColorRes.status).toBe(400);

    const badFontSizeRes = await request(app)
      .put("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          theme: { ...valid.theme, fontSize: "giant" },
        },
      });
    expect(badFontSizeRes.status).toBe(400);

    const badSortRes = await request(app)
      .put("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          layout: { ...valid.layout, sortBy: "random" },
        },
      });
    expect(badSortRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["classroom"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_messages_appearance")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Messages Appearance page wired to typed hooks and strict contracts", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Messages/Appearance/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherMessagesAppearance.ts",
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
    expect(barrel).toContain(
      'export * from "./useTeacherMessagesAppearance"',
    );
    expect(route).toContain("normalizeTeacherMessagesAppearance");
    expect(route).toContain("teacherMessagesAppearanceDataSchema");
    expect(validation).toContain("teacherMessagesAppearanceStoredSchema");
    expect(shared).toContain("teacherMessagesAppearanceFontSizes");
    expect(shared).toContain("TeacherMessagesAppearancePreference");
  });
});
