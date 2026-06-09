import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import db from "../backend/db";
import providerConciergeRouter from "../backend/routes/provider/concierge";
import searchRouter from "../backend/routes/search";
import * as conciergeProvider from "../backend/services/concierge-provider";
import * as conciergeRuntime from "../backend/services/concierge-runtime";
import type { ConciergeProviderInfo } from "../shared/concierge";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdUserIds = new Set<string>();

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const readyProviderInfo: ConciergeProviderInfo = {
  provider: "ollama",
  model: "llama3.1",
  providerStatus: "connected",
  ready: true,
  statusMessage: "Connected to Ollama. Chat is ready.",
  autoStartSupported: false,
  capabilities: {
    chat: true,
    training: false,
  },
};

const trackUser = <User extends { id: string }>(user: User): User => {
  createdUserIds.add(user.id);
  return user;
};

const createProviderOwner = () =>
  trackUser(
    createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 1,
      email: `provider-jarvis-${uuidv4()}@example.com`,
      name: "Provider Jarvis Owner",
    }),
  );

const cleanupProviderJarvisRows = (userId: string) => {
  db.prepare(
    `DELETE FROM chat_messages
     WHERE conversation_id IN (
       SELECT id
       FROM conversations
       WHERE user_id = ?
         AND school_id IS NULL
         AND individual_account_id IS NULL
     )`,
  ).run(userId);
  db.prepare(
    `DELETE FROM conversations
     WHERE user_id = ?
       AND school_id IS NULL
       AND individual_account_id IS NULL`,
  ).run(userId);
};

describe("provider Jarvis concierge", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/provider/concierge", router: providerConciergeRouter },
      { path: "/api/search", router: searchRouter },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const userId of createdUserIds) {
      cleanupProviderJarvisRows(userId);
      cleanupUser(userId);
    }
    createdUserIds.clear();
  });

  it("returns provider AI readiness through the provider-owned surface", async () => {
    const provider = createProviderOwner();
    vi.spyOn(conciergeProvider, "probeConciergeProvider").mockResolvedValue(readyProviderInfo);

    const res = await request(app)
      .get("/api/provider/concierge/ai-provider")
      .set(authHeader(provider.token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: readyProviderInfo,
    });
  });

  it("creates provider-scoped Jarvis conversations and persists real assistant replies", async () => {
    const provider = createProviderOwner();
    const generateSpy = vi
      .spyOn(conciergeRuntime, "generateConciergeResponse")
      .mockResolvedValue("Review support SLA pressure and overdue invoices first.");
    vi.spyOn(conciergeProvider, "assertConciergeChatReady").mockResolvedValue(readyProviderInfo);

    const res = await request(app)
      .post("/api/provider/concierge/chat")
      .set(authHeader(provider.token))
      .send({ message: "Which risks should I review?" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.reply).toBe("Review support SLA pressure and overdue invoices first.");
    expect(res.body.data.conversationId).toEqual(expect.any(String));
    expect(res.body.data.messageId).toEqual(expect.any(String));
    expect(res.body.data.userMessageId).toEqual(expect.any(String));

    const prompt = generateSpy.mock.calls.at(0)?.[0];
    expect(prompt).toEqual(expect.stringContaining("You are Jarvis"));
    expect(prompt).toEqual(expect.stringContaining("Live provider telemetry"));
    expect(prompt).toEqual(expect.stringContaining("/pv/support/tickets"));
    expect(prompt).toEqual(
      expect.stringContaining("Provider question: Which risks should I review?"),
    );

    const conversation = db
      .prepare(
        `SELECT id, user_id, title, school_id, individual_account_id
         FROM conversations
         WHERE id = ?`,
      )
      .get(res.body.data.conversationId) as
      | {
          id: string;
          user_id: string;
          title: string;
          school_id: string | null;
          individual_account_id: string | null;
        }
      | undefined;

    expect(conversation).toEqual(
      expect.objectContaining({
        user_id: provider.id,
        school_id: null,
        individual_account_id: null,
      }),
    );

    const messages = db
      .prepare(
        `SELECT role, content, school_id, individual_account_id
         FROM chat_messages
         WHERE conversation_id = ?
         ORDER BY created_at ASC`,
      )
      .all(res.body.data.conversationId) as Array<{
      role: string;
      content: string;
      school_id: string | null;
      individual_account_id: string | null;
    }>;

    expect(messages).toEqual([
      {
        role: "user",
        content: "Which risks should I review?",
        school_id: null,
        individual_account_id: null,
      },
      {
        role: "assistant",
        content: "Review support SLA pressure and overdue invoices first.",
        school_id: null,
        individual_account_id: null,
      },
    ]);

    const listRes = await request(app)
      .get("/api/provider/concierge/conversations")
      .set(authHeader(provider.token));
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: res.body.data.conversationId,
          user_id: provider.id,
          school_id: null,
          individual_account_id: null,
        }),
      ]),
    );

    const messagesRes = await request(app)
      .get(`/api/provider/concierge/conversations/${res.body.data.conversationId}/messages`)
      .set(authHeader(provider.token));
    expect(messagesRes.status).toBe(200);
    expect(messagesRes.body.data).toHaveLength(2);
  });

  it("streams Jarvis replies and saves the completed provider assistant message", async () => {
    const provider = createProviderOwner();
    vi.spyOn(conciergeProvider, "assertConciergeChatReady").mockResolvedValue(readyProviderInfo);
    vi.spyOn(conciergeRuntime, "streamConciergeResponse").mockImplementation(
      async function* streamProviderJarvisTestResponse() {
        yield "Readiness is healthy. ";
        yield "Review billing next.";
      },
    );

    const res = await request(app)
      .post("/api/provider/concierge/chat/stream")
      .set(authHeader(provider.token))
      .send({ message: "Give me a concise status." });

    expect(res.status).toBe(200);
    expect(res.headers["x-conversation-id"]).toEqual(expect.any(String));
    expect(res.text).toContain('"type":"meta"');
    expect(res.text).toContain('"type":"chunk","text":"Readiness is healthy. "');
    expect(res.text).toContain('"type":"chunk","text":"Review billing next."');
    expect(res.text).toContain('"type":"done"');

    const saved = db
      .prepare(
        `SELECT role, content, school_id, individual_account_id
         FROM chat_messages
         WHERE conversation_id = ?
         ORDER BY created_at ASC`,
      )
      .all(res.headers["x-conversation-id"]) as Array<{
      role: string;
      content: string;
      school_id: string | null;
      individual_account_id: string | null;
    }>;

    expect(saved).toEqual([
      {
        role: "user",
        content: "Give me a concise status.",
        school_id: null,
        individual_account_id: null,
      },
      {
        role: "assistant",
        content: "Readiness is healthy. Review billing next.",
        school_id: null,
        individual_account_id: null,
      },
    ]);
  });

  it("exposes Jarvis provider routes through global provider search", async () => {
    const provider = createProviderOwner();

    const res = await request(app)
      .get("/api/search")
      .set(authHeader(provider.token))
      .query({ q: "jarvis" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "provider-jarvis-chat",
          type: "navigation",
          path: "/pv/jarvis/chat",
        }),
        expect.objectContaining({
          id: "provider-jarvis-readiness",
          type: "navigation",
          path: "/pv/jarvis/readiness",
        }),
      ]),
    );
  });

  it("rejects non-owner providers and school users", async () => {
    const regularProvider = trackUser(
      createTestUser({
        role: "provider",
        school_id: null,
        is_super_admin: 0,
      }),
    );
    const schoolAdmin = trackUser(
      createTestUser({
        role: "admin",
        school_id: `jarvis-school-${uuidv4()}`,
        is_super_admin: 1,
      }),
    );

    const regularProviderRes = await request(app)
      .get("/api/provider/concierge/conversations")
      .set(authHeader(regularProvider.token));
    expect(regularProviderRes.status).toBe(403);

    const schoolAdminRes = await request(app)
      .get("/api/provider/concierge/conversations")
      .set(authHeader(schoolAdmin.token));
    expect(schoolAdminRes.status).toBe(403);
  });

  it("prevents provider owners from writing into another owner conversation", async () => {
    const owner = createProviderOwner();
    const otherOwner = createProviderOwner();
    const otherConversationId = uuidv4();

    db.prepare(
      `INSERT INTO conversations (id, user_id, title, school_id, individual_account_id)
       VALUES (?, ?, 'Other owner Jarvis session', NULL, NULL)`,
    ).run(otherConversationId, otherOwner.id);

    vi.spyOn(conciergeProvider, "assertConciergeChatReady").mockResolvedValue(readyProviderInfo);
    const generateSpy = vi
      .spyOn(conciergeRuntime, "generateConciergeResponse")
      .mockResolvedValue("This must not be called.");

    const res = await request(app)
      .post("/api/provider/concierge/chat")
      .set(authHeader(owner.token))
      .send({
        message: "Use another owner's conversation.",
        conversationId: otherConversationId,
      });

    expect(res.status).toBe(404);
    expect(res.body.message).toContain("Conversation not found");
    expect(generateSpy).not.toHaveBeenCalled();

    const leakedMessages = db
      .prepare("SELECT COUNT(*) AS count FROM chat_messages WHERE conversation_id = ?")
      .get(otherConversationId) as { count: number };
    expect(leakedMessages.count).toBe(0);
  });
});
