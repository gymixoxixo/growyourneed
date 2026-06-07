import request from "supertest";
import { readFileSync } from "fs";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import config from "../backend/config";
import db from "../backend/db";
import studentAiTutorRouter from "../backend/routes/student/ai-tutor";
import {
  studentAiTutorDefaultConversationTitle,
  studentAiTutorMessageMaxLength,
} from "../shared/student-ai-tutor";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-ai-tutor-wires";
const OTHER_SCHOOL = "test-student-ai-tutor-wires-other";

let app: ReturnType<typeof buildApp>;
const originalAiProvider = config.aiProvider;
const originalGeminiApiKey = config.geminiApiKey;
const originalOllamaBaseUrl = config.ollamaBaseUrl;
const originalOllamaModel = config.ollamaModel;
const originalFetch = globalThis.fetch;

interface ChatMessageRow {
  role: string;
  content: string;
}

interface FetchBody {
  model?: string;
  prompt?: string;
  stream?: boolean;
}

interface FetchCallRecord {
  input: RequestInfo | URL;
  init?: RequestInit;
}

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function createStudentWorkspace(email: string, schoolId = SCHOOL) {
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Tutor Student",
  });
  const studentId = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 10', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedConversation(userId: string, schoolId: string, title = "Seeded session") {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO conversations (id, user_id, title, school_id)
     VALUES (?, ?, ?, ?)`,
  ).run(id, userId, title, schoolId);
  return id;
}

function findConversation(id: string, schoolId = SCHOOL) {
  return db
    .prepare(
      `SELECT id,
              title,
              school_id
       FROM conversations
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(id, schoolId) as
    | {
        id: string;
        title: string;
        school_id: string;
      }
    | undefined;
}

function seedMessage(
  conversationId: string,
  schoolId: string,
  role: "user" | "assistant",
  content: string,
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO chat_messages (id, conversation_id, role, content, school_id)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, conversationId, role, content, schoolId);
  return id;
}

function installTutorFetchResponder(response: Response) {
  const calls: FetchCallRecord[] = [];
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ input, init });
    return response;
  };
  return { calls };
}

function parseFetchBody(fetchRecorder: ReturnType<typeof installTutorFetchResponder>): FetchBody {
  const init = fetchRecorder.calls[0]?.init;
  if (typeof init?.body !== "string") {
    return {};
  }

  return JSON.parse(init.body) as FetchBody;
}

describe("student AI tutor wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/ai-tutor",
      router: studentAiTutorRouter,
    });
  });

  beforeEach(() => {
    config.aiProvider = "ollama";
    config.geminiApiKey = "";
    config.ollamaBaseUrl = "http://ollama.test";
    config.ollamaModel = "test-tutor-model";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    config.aiProvider = originalAiProvider;
    config.geminiApiKey = originalGeminiApiKey;
    config.ollamaBaseUrl = originalOllamaBaseUrl;
    config.ollamaModel = originalOllamaModel;

    db.prepare(
      `DELETE FROM chat_messages
       WHERE school_id IN (?, ?)
          OR conversation_id IN (
            SELECT id
            FROM conversations
            WHERE user_id IN (
              SELECT id FROM users WHERE school_id IN (?, ?)
            )
          )`,
    ).run(SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL);
    db.prepare(
      `DELETE FROM conversations
       WHERE school_id IN (?, ?)
          OR user_id IN (
            SELECT id FROM users WHERE school_id IN (?, ?)
          )`,
    ).run(SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL);

    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only the signed-in active student's conversations", async () => {
    const { user } = createStudentWorkspace(`tutor-list-${uuidv4()}@example.com`);
    const otherUser = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `tutor-other-${uuidv4()}@example.com`,
    });
    const ownedId = seedConversation(user.id, SCHOOL, "My math session");
    seedConversation(otherUser.id, SCHOOL, "Other student session");
    seedConversation(user.id, OTHER_SCHOOL, "Foreign school session");

    const res = await request(app)
      .get("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        id: ownedId,
        title: "My math session",
        school_id: SCHOOL,
      }),
    );

    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `tutor-missing-${uuidv4()}@example.com`,
    });

    const missingRes = await request(app)
      .get("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingRes.status).toBe(200);
    expect(missingRes.body.data).toEqual([]);
  });

  it("creates conversations with strict validation and student-only access", async () => {
    const { user } = createStudentWorkspace(`tutor-create-${uuidv4()}@example.com`);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `tutor-admin-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const unsupportedListQuery = await request(app)
      .get("/api/student/ai-tutor/conversations?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedListQuery.status).toBe(400);

    const invalidTitle = await request(app)
      .post("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "x".repeat(121) });

    expect(invalidTitle.status).toBe(400);

    const extraField = await request(app)
      .post("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid", unexpected: "field" });

    expect(extraField.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/student/ai-tutor/conversations?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(unsupportedCreateQuery.status).toBe(400);

    const defaultTitle = await request(app)
      .post("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(defaultTitle.status).toBe(201);
    expect(defaultTitle.body.data).toEqual(
      expect.objectContaining({
        title: studentAiTutorDefaultConversationTitle,
        school_id: SCHOOL,
      }),
    );

    const customTitle = await request(app)
      .post("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "  Biology review  " });

    expect(customTitle.status).toBe(201);
    expect(customTitle.body.data.title).toBe("Biology review");

    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `tutor-create-missing-${uuidv4()}@example.com`,
    });

    const missingStudent = await request(app)
      .post("/api/student/ai-tutor/conversations")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`)
      .send({});

    expect(missingStudent.status).toBe(404);
  });

  it("returns messages only for owned conversations and validates IDs", async () => {
    const { user } = createStudentWorkspace(`tutor-messages-${uuidv4()}@example.com`);
    const otherUser = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `tutor-message-other-${uuidv4()}@example.com`,
    });
    const ownedId = seedConversation(user.id, SCHOOL);
    const foreignId = seedConversation(otherUser.id, SCHOOL);
    seedMessage(ownedId, SCHOOL, "user", "What is a noun?");
    seedMessage(ownedId, SCHOOL, "assistant", "A noun names a person, place, or thing.");
    seedMessage(foreignId, SCHOOL, "user", "Private question");

    const invalid = await request(app)
      .get("/api/student/ai-tutor/conversations/not-a-uuid/messages")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalid.status).toBe(400);

    const unsupportedQuery = await request(app)
      .get(
        `/api/student/ai-tutor/conversations/${ownedId}/messages?unexpected=true`,
      )
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedQuery.status).toBe(400);

    const foreign = await request(app)
      .get(`/api/student/ai-tutor/conversations/${foreignId}/messages`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreign.status).toBe(404);

    const res = await request(app)
      .get(`/api/student/ai-tutor/conversations/${ownedId}/messages`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((message: ChatMessageRow) => message.content)).toEqual([
      "What is a noun?",
      "A noun names a person, place, or thing.",
    ]);
  });

  it("renames only owned conversations with strict validation", async () => {
    const { user } = createStudentWorkspace(`tutor-rename-${uuidv4()}@example.com`);
    const otherUser = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `tutor-rename-other-${uuidv4()}@example.com`,
    });
    const ownedId = seedConversation(user.id, SCHOOL, "Original session");
    const foreignId = seedConversation(otherUser.id, SCHOOL, "Private session");

    const foreign = await request(app)
      .patch(`/api/student/ai-tutor/conversations/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Nope" });

    expect(foreign.status).toBe(404);
    expect(findConversation(foreignId)).toMatchObject({
      title: "Private session",
    });

    const invalidId = await request(app)
      .patch("/api/student/ai-tutor/conversations/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid title" });

    expect(invalidId.status).toBe(400);

    const emptyTitle = await request(app)
      .patch(`/api/student/ai-tutor/conversations/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "   " });

    expect(emptyTitle.status).toBe(400);

    const tooLong = await request(app)
      .patch(`/api/student/ai-tutor/conversations/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "x".repeat(121) });

    expect(tooLong.status).toBe(400);

    const unsupportedQuery = await request(app)
      .patch(`/api/student/ai-tutor/conversations/${ownedId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Biology review" });

    expect(unsupportedQuery.status).toBe(400);

    const extraField = await request(app)
      .patch(`/api/student/ai-tutor/conversations/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Biology review", subject: "biology" });

    expect(extraField.status).toBe(400);

    const rename = await request(app)
      .patch(`/api/student/ai-tutor/conversations/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "  Biology review  " });

    expect(rename.status).toBe(200);
    expect(rename.body.data).toEqual(
      expect.objectContaining({
        id: ownedId,
        title: "Biology review",
        school_id: SCHOOL,
      }),
    );
    expect(findConversation(ownedId)).toMatchObject({
      title: "Biology review",
    });
  });

  it("sends chat through the configured tutor provider and persists both messages", async () => {
    const { user } = createStudentWorkspace(`tutor-chat-${uuidv4()}@example.com`);
    const conversationId = seedConversation(user.id, SCHOOL);
    seedMessage(conversationId, SCHOOL, "assistant", "Welcome back.");
    const fetchRecorder = installTutorFetchResponder(
      new Response(JSON.stringify({ response: "Use equal parts to compare fractions." }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await request(app)
      .post(`/api/student/ai-tutor/conversations/${conversationId}/chat`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ message: "  Explain fractions  " });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toEqual(
      expect.objectContaining({
        reply: "Use equal parts to compare fractions.",
      }),
    );
    expect(res.body.data.userMessage).toEqual(
      expect.objectContaining({
        id: res.body.data.userMessageId,
        conversation_id: conversationId,
        role: "user",
        content: "Explain fractions",
        school_id: SCHOOL,
      }),
    );
    expect(res.body.data.assistantMessage).toEqual(
      expect.objectContaining({
        id: res.body.data.id,
        conversation_id: conversationId,
        role: "assistant",
        content: "Use equal parts to compare fractions.",
        school_id: SCHOOL,
      }),
    );
    expect(res.body.data.conversation).toEqual(
      expect.objectContaining({
        id: conversationId,
        school_id: SCHOOL,
      }),
    );
    expect(res.body.data.userMessage.created_at.length).toBeGreaterThan(0);
    expect(res.body.data.assistantMessage.created_at.length).toBeGreaterThan(0);
    expect(res.body.data.conversation.updated_at.length).toBeGreaterThan(0);
    expect(fetchRecorder.calls).toHaveLength(1);
    expect(fetchRecorder.calls[0]?.input).toBe("http://ollama.test/api/generate");

    const requestBody = parseFetchBody(fetchRecorder);
    expect(requestBody.model).toBe("test-tutor-model");
    expect(requestBody.stream).toBe(false);
    expect(requestBody.prompt).toContain("Student: Explain fractions");
    expect(requestBody.prompt).toContain("Tutor: Welcome back.");

    const messages = db
      .prepare(
        `SELECT role, content
         FROM chat_messages
         WHERE conversation_id = ? AND school_id = ?
         ORDER BY created_at ASC, rowid ASC`,
      )
      .all(conversationId, SCHOOL) as ChatMessageRow[];

    expect(messages).toEqual([
      { role: "assistant", content: "Welcome back." },
      { role: "user", content: "Explain fractions" },
      { role: "assistant", content: "Use equal parts to compare fractions." },
    ]);
  });

  it("validates chat payloads and does not persist partial messages when the provider fails", async () => {
    const { user } = createStudentWorkspace(`tutor-fail-${uuidv4()}@example.com`);
    const conversationId = seedConversation(user.id, SCHOOL);
    const fetchRecorder = installTutorFetchResponder(
      new Response(JSON.stringify({ response: "" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const emptyMessage = await request(app)
      .post(`/api/student/ai-tutor/conversations/${conversationId}/chat`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ message: "   " });

    expect(emptyMessage.status).toBe(400);

    const tooLong = await request(app)
      .post(`/api/student/ai-tutor/conversations/${conversationId}/chat`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ message: "x".repeat(studentAiTutorMessageMaxLength + 1) });

    expect(tooLong.status).toBe(400);

    const unsupportedQuery = await request(app)
      .post(
        `/api/student/ai-tutor/conversations/${conversationId}/chat?unexpected=true`,
      )
      .set("Authorization", `Bearer ${user.token}`)
      .send({ message: "Explain photosynthesis" });

    expect(unsupportedQuery.status).toBe(400);
    expect(fetchRecorder.calls).toHaveLength(0);

    const failedProvider = await request(app)
      .post(`/api/student/ai-tutor/conversations/${conversationId}/chat`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ message: "Explain photosynthesis" });

    expect(failedProvider.status).toBe(503);
    expect(fetchRecorder.calls).toHaveLength(1);

    const rowCount = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM chat_messages
         WHERE conversation_id = ? AND school_id = ?`,
      )
      .get(conversationId, SCHOOL) as { count: number };
    expect(rowCount.count).toBe(0);
  });

  it("deletes only owned conversations and their messages", async () => {
    const { user } = createStudentWorkspace(`tutor-delete-${uuidv4()}@example.com`);
    const otherUser = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `tutor-delete-other-${uuidv4()}@example.com`,
    });
    const ownedId = seedConversation(user.id, SCHOOL);
    const foreignId = seedConversation(otherUser.id, SCHOOL);
    seedMessage(ownedId, SCHOOL, "user", "Delete me");
    seedMessage(foreignId, SCHOOL, "user", "Keep me");

    const invalid = await request(app)
      .delete("/api/student/ai-tutor/conversations/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalid.status).toBe(400);

    const unsupportedQuery = await request(app)
      .delete(`/api/student/ai-tutor/conversations/${ownedId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedQuery.status).toBe(400);

    const foreign = await request(app)
      .delete(`/api/student/ai-tutor/conversations/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreign.status).toBe(404);

    const owned = await request(app)
      .delete(`/api/student/ai-tutor/conversations/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(owned.status).toBe(200);
    expect(owned.body).toEqual({ status: "success", data: null });

    const deletedConversation = db
      .prepare("SELECT id FROM conversations WHERE id = ?")
      .get(ownedId);
    const deletedMessages = db
      .prepare("SELECT id FROM chat_messages WHERE conversation_id = ?")
      .all(ownedId);
    const foreignConversation = db
      .prepare("SELECT id FROM conversations WHERE id = ?")
      .get(foreignId);
    const foreignMessages = db
      .prepare("SELECT id FROM chat_messages WHERE conversation_id = ?")
      .all(foreignId);

    expect(deletedConversation).toBeUndefined();
    expect(deletedMessages).toHaveLength(0);
    expect(foreignConversation).toEqual({ id: foreignId });
    expect(foreignMessages).toHaveLength(1);
  });

  it("wires conversation rename through the student hook and AI Tutor UI", () => {
    const route = readFileSync("backend/routes/student/ai-tutor.ts", "utf8");
    const hook = readFileSync("src/hooks/student/useStudentAITutor.ts", "utf8");
    const page = readFileSync("src/pages/student/AITutor/index.tsx", "utf8");
    const validations = readFileSync("backend/validations/index.ts", "utf8");

    expect(validations).toContain("studentAiTutorConversationUpdateSchema");
    expect(route).toContain("studentAiTutorConversationUpdateSchema");
    expect(route).toContain("router.patch");
    expect(hook).toContain("useUpdateConversation");
    expect(hook).toContain("/student/ai-tutor/conversations/${conversationId}");
    expect(page).toContain("RenameConversationModal");
    expect(page).toContain("setRenameTarget");
    expect(page).toContain("student.ai_tutor.rename_session");
  });

  it("wires AI tutor mutation responses into conversation and message caches", () => {
    const hook = readFileSync("src/hooks/student/useStudentAITutor.ts", "utf8");

    expect(hook).toContain("STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY");
    expect(hook).toContain("function upsertStudentTutorConversation");
    expect(hook).toContain("function removeStudentTutorConversation");
    expect(hook).toContain("function upsertStudentTutorChatMessages");
    expect(hook).toContain("onSuccess: (conversation)");
    expect(hook).toContain("onSuccess: (chatReply, { conversationId })");
    expect(hook).toContain("queryClient.setQueryData<StudentAiTutorMessage[]>");
    expect(hook).toContain(
      "queryClient.setQueryData<StudentAiTutorConversation[]>",
    );
    expect(hook).toContain("chatReply.conversation");
  });
});
