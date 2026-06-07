import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import db from "../backend/db";
import conciergeRouter from "../backend/routes/concierge";
import * as conciergeProvider from "../backend/services/concierge-provider";
import { buildApp, cleanupSchoolWorkspace, createTestUser } from "./helpers";

const SCHOOL = "test-admin-concierge-school";
const OTHER_SCHOOL = "test-admin-concierge-other-school";

let app: ReturnType<typeof buildApp>;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedConversation(userId: string, schoolId: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO conversations (
       id,
       user_id,
       title,
       school_id,
       individual_account_id
     ) VALUES (?, ?, 'Scoped conversation', ?, NULL)`,
  ).run(id, userId, schoolId);
  return id;
}

describe("admin concierge API hardening", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/concierge", router: conciergeRouter });
  });

  afterEach(() => {
    cleanupSchoolWorkspace(SCHOOL);
    cleanupSchoolWorkspace(OTHER_SCHOOL);
    vi.restoreAllMocks();
    conciergeProvider.invalidateConciergeProviderProbe();
  });

  it("rejects unsupported params, queries, and bodies for concierge routes", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
    });

    const invalidListQuery = await request(app)
      .get("/api/concierge/conversations?debug=true")
      .set(authHeader(admin.token));
    expect(invalidListQuery.status).toBe(400);
    expect(invalidListQuery.body.message).toContain("Unrecognized key");

    const invalidMessagesParam = await request(app)
      .get("/api/concierge/conversations/not-a-uuid/messages")
      .set(authHeader(admin.token));
    expect(invalidMessagesParam.status).toBe(400);
    expect(invalidMessagesParam.body.message).toContain(
      "Invalid conversation ID",
    );

    const invalidRenameParam = await request(app)
      .put("/api/concierge/conversations/not-a-uuid")
      .set(authHeader(admin.token))
      .send({ title: "Nope" });
    expect(invalidRenameParam.status).toBe(400);
    expect(invalidRenameParam.body.message).toContain("Invalid conversation ID");

    const invalidChatBody = await request(app)
      .post("/api/concierge/chat")
      .set(authHeader(admin.token))
      .send({ message: "Hello", unsupported: true });
    expect(invalidChatBody.status).toBe(400);
    expect(invalidChatBody.body.message).toContain("Unrecognized key");

    const invalidFeedbackBody = await request(app)
      .post("/api/concierge/feedback")
      .set(authHeader(admin.token))
      .send({ messageId: "not-a-message", rating: "up" });
    expect(invalidFeedbackBody.status).toBe(400);
    expect(invalidFeedbackBody.body.message).toContain("Invalid message ID");

    const invalidDocumentParam = await request(app)
      .delete("/api/concierge/documents/bad%20id")
      .set(authHeader(admin.token));
    expect(invalidDocumentParam.status).toBe(400);
    expect(invalidDocumentParam.body.message).toContain("Invalid document ID");
  });

  it("denies school-admin chat against conversations outside their scope", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
    });
    const otherAdmin = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
    });
    const otherConversationId = seedConversation(
      otherAdmin.id,
      OTHER_SCHOOL,
    );
    vi.spyOn(conciergeProvider, "assertConciergeChatReady").mockResolvedValue(
      undefined,
    );

    const res = await request(app)
      .post("/api/concierge/chat")
      .set(authHeader(admin.token))
      .send({
        message: "Use the other school conversation",
        conversationId: otherConversationId,
      });

    expect(res.status).toBe(404);
    expect(res.body.message).toContain("Conversation not found");

    const leakedMessages = db
      .prepare("SELECT COUNT(*) AS count FROM chat_messages WHERE conversation_id = ?")
      .get(otherConversationId) as { count: number };
    expect(leakedMessages.count).toBe(0);
  });
});
