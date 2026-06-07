import fs from "fs";
import path from "path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherCommentBankPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-comment-bank";

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherCommentBankTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherCommentBankTables();
});

describe("teacher comment bank preference wires", () => {
  it("persists teacher comment bank entries with defaults and per-user isolation", async () => {
    cleanTeacherCommentBankTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-comment-bank-primary@test.edu",
      name: "Comment Bank Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-comment-bank-other@test.edu",
      name: "Other Comment Bank Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.status).toBe("success");
    expect(defaultsRes.body.data.comments).toHaveLength(5);
    expect(defaultsRes.body.data.comments[0]).toEqual({
      id: "default_1",
      text: "Excellent work! Shows deep understanding of the material.",
      category: "positive",
    });

    const saved: TeacherCommentBankPreference = {
      comments: [
        {
          id: "comment-strong-evidence",
          text: "Strong evidence and clear reasoning throughout.",
          category: "positive",
        },
        {
          id: "comment-revise",
          text: "Revise the conclusion and cite your evidence.",
          category: "improvement",
        },
      ],
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed comment bank payloads and non-teacher access", async () => {
    cleanTeacherCommentBankTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-comment-bank-invalid@test.edu",
      name: "Invalid Comment Bank Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "teacher-comment-bank-admin@test.edu",
      name: "Comment Bank Admin",
    });
    const valid: TeacherCommentBankPreference = {
      comments: [
        {
          id: "comment-valid",
          text: "Valid reusable comment.",
          category: "neutral",
        },
      ],
    };

    const emptyTextRes = await request(app)
      .put("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          comments: [
            {
              ...valid.comments[0],
              text: "",
            },
          ],
        },
      });
    expect(emptyTextRes.status).toBe(400);

    const badCategoryRes = await request(app)
      .put("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          comments: [
            {
              ...valid.comments[0],
              category: "marketing",
            },
          ],
        },
      });
    expect(badCategoryRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          labels: ["private"],
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_comment_bank")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher Comment Bank page wired to typed hooks, UUID ids, and ConfirmModal", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Gradebook/CommentBank/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherCommentBank.ts",
    );
    const page = fs.readFileSync(pagePath, "utf8");
    const hook = fs.readFileSync(hookPath, "utf8");

    expect(page).toContain("useTeacherCommentBank");
    expect(page).toContain("useUpdateTeacherCommentBank");
    expect(page).toContain("ConfirmModal");
    expect(page).toContain("uuidv4()");
    expect(page).not.toContain("Date.now()");
    expect(page).not.toContain("useUserPreferences");
    expect(page).not.toContain("useSaveUserPreferences");
    expect(hook).toContain("/user-preferences/teacher_comment_bank");
    expect(hook).toContain("TEACHER_COMMENT_BANK_QUERY_KEY");
  });
});
