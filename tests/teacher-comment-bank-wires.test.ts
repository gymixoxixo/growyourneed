import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherCommentBankPreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-comment-bank";

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const savedTeacherCommentBank: TeacherCommentBankPreference = {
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

const validTeacherCommentBank: TeacherCommentBankPreference = {
  comments: [
    {
      id: "comment-valid",
      text: "Valid reusable comment.",
      category: "neutral",
    },
  ],
};

type TestUser = ReturnType<typeof createTestUser>;

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function cleanTeacherCommentBankTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function createTeacherCommentBankTeacher(email: string, name: string): TestUser {
  return createTestUser({
    role: "teacher",
    school_id: SCHOOL,
    email,
    name,
  });
}

function createTeacherCommentBankAdmin() {
  return createTestUser({
    role: "admin",
    school_id: SCHOOL,
    email: "teacher-comment-bank-admin@test.edu",
    name: "Comment Bank Admin",
  });
}

function fetchTeacherCommentBank(token: string) {
  return request(app)
    .get("/api/user-preferences/teacher_comment_bank")
    .set("Authorization", authorizationHeader(token));
}

function saveTeacherCommentBank(token: string, preferences: TeacherCommentBankPreference) {
  return request(app)
    .put("/api/user-preferences/teacher_comment_bank")
    .set("Authorization", authorizationHeader(token))
    .send({ preferences });
}

type PreferenceResponse = Awaited<ReturnType<typeof fetchTeacherCommentBank>>;

function expectDefaultCommentBankResponse(defaultsRes: PreferenceResponse) {
  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body.status).toBe("success");
  expect(defaultsRes.body.data.comments).toHaveLength(5);
  expect(defaultsRes.body.data.comments[0]).toEqual({
    id: "default_1",
    text: "Excellent work! Shows deep understanding of the material.",
    category: "positive",
  });
}

async function expectStoredTeacherCommentBank(token: string) {
  const storedRes = await fetchTeacherCommentBank(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(savedTeacherCommentBank);
}

async function expectOtherTeacherCommentDefaults(token: string, defaultsRes: PreferenceResponse) {
  const otherTeacherRes = await fetchTeacherCommentBank(token);
  expect(otherTeacherRes.status).toBe(200);
  expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
}

async function persistCommentBankWithIsolation() {
  cleanTeacherCommentBankTables();
  const teacher = createTeacherCommentBankTeacher(
    "teacher-comment-bank-primary@test.edu",
    "Comment Bank Teacher",
  );
  const otherTeacher = createTeacherCommentBankTeacher(
    "teacher-comment-bank-other@test.edu",
    "Other Comment Bank Teacher",
  );
  const defaultsRes = await fetchTeacherCommentBank(teacher.token);
  expectDefaultCommentBankResponse(defaultsRes);

  const saveRes = await saveTeacherCommentBank(teacher.token, savedTeacherCommentBank);
  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: savedTeacherCommentBank });

  await expectStoredTeacherCommentBank(teacher.token);
  await expectOtherTeacherCommentDefaults(otherTeacher.token, defaultsRes);
}

async function expectEmptyCommentTextRejected(token: string) {
  const emptyTextRes = await request(app)
    .put("/api/user-preferences/teacher_comment_bank")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        comments: [{ ...validTeacherCommentBank.comments[0], text: "" }],
      },
    });
  expect(emptyTextRes.status).toBe(400);
}

async function expectInvalidCommentCategoryRejected(token: string) {
  const badCategoryRes = await request(app)
    .put("/api/user-preferences/teacher_comment_bank")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        comments: [{ ...validTeacherCommentBank.comments[0], category: "marketing" }],
      },
    });
  expect(badCategoryRes.status).toBe(400);
}

async function expectUnknownCommentBankKeysRejected(token: string) {
  const unknownKeyRes = await request(app)
    .put("/api/user-preferences/teacher_comment_bank")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        ...validTeacherCommentBank,
        labels: ["private"],
      },
    });
  expect(unknownKeyRes.status).toBe(400);
}

async function rejectMalformedCommentBankAndNonTeacherAccess() {
  cleanTeacherCommentBankTables();
  const teacher = createTeacherCommentBankTeacher(
    "teacher-comment-bank-invalid@test.edu",
    "Invalid Comment Bank Teacher",
  );
  const admin = createTeacherCommentBankAdmin();

  await expectEmptyCommentTextRejected(teacher.token);
  await expectInvalidCommentCategoryRejected(teacher.token);
  await expectUnknownCommentBankKeysRejected(teacher.token);

  const adminRes = await fetchTeacherCommentBank(admin.token);
  expect(adminRes.status).toBe(403);
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function verifyTeacherCommentBankPageWires() {
  const page = readProjectFile("apps/web/src/pages/teacher/Gradebook/CommentBank/index.tsx");
  const hook = readProjectFile("apps/web/src/hooks/teacher/useTeacherCommentBank.ts");

  expect(page).toContain("useTeacherCommentBank");
  expect(page).toContain("useUpdateTeacherCommentBank");
  expect(page).toContain("ConfirmModal");
  expect(page).toContain("uuidv4()");
  expect(page).not.toContain("Date.now()");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(hook).toContain("/user-preferences/teacher_comment_bank");
  expect(hook).toContain("TEACHER_COMMENT_BANK_QUERY_KEY");
}

afterEach(cleanTeacherCommentBankTables);

describe("teacher comment bank preference wires", () => {
  it(
    "persists teacher comment bank entries with defaults and per-user isolation",
    persistCommentBankWithIsolation,
  );
  it(
    "rejects malformed comment bank payloads and non-teacher access",
    rejectMalformedCommentBankAndNonTeacherAccess,
  );
  it(
    "keeps the Teacher Comment Bank page wired to typed hooks, UUID ids, and ConfirmModal",
    verifyTeacherCommentBankPageWires,
  );
});
