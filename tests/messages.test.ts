import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import messagesRouter from "../backend/routes/messages";
import uploadsRouter from "../backend/routes/uploads";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-messages-school";

let app: ReturnType<typeof buildApp>;
let senderToken: string;
let senderId: string;
let receiverId: string;
let createdThreadId: string;

describe("Messages API", () => {
  beforeAll(() => {
    const sender = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      name: "Sender",
    });
    senderToken = sender.token;
    senderId = sender.id;

    const receiver = createTestUser({
      role: "student",
      school_id: SCHOOL,
      name: "Receiver",
    });
    receiverId = receiver.id;

    app = buildApp(
      { path: "/api/messages", router: messagesRouter },
      { path: "/api/uploads", router: uploadsRouter },
    );
  });

  afterAll(() => {
    db.prepare("DELETE FROM analytics_events WHERE school_id = ?").run(SCHOOL);
    db.prepare("DELETE FROM notifications WHERE school_id = ?").run(SCHOOL);
    db.prepare("DELETE FROM uploaded_files WHERE school_id = ?").run(SCHOOL);
    db.prepare("DELETE FROM messages WHERE school_id = ?").run(SCHOOL);
    db.prepare("DELETE FROM message_thread_participants WHERE thread_id IN (SELECT id FROM message_threads WHERE school_id = ?)").run(
      SCHOOL,
    );
    db.prepare("DELETE FROM message_threads WHERE school_id = ?").run(SCHOOL);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
  });

  it("sends a legacy direct message", async () => {
    const res = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        receiver_id: receiverId,
        subject: "Hello",
        content: "Test message body",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
  });

  it("lists legacy messages for the sender", async () => {
    const res = await request(app)
      .get("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("returns school contacts and active threads", async () => {
    const contactsRes = await request(app)
      .get("/api/messages/contacts")
      .set("Authorization", `Bearer ${senderToken}`);

    expect(contactsRes.status).toBe(200);
    expect(contactsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: receiverId,
          role: "student",
        }),
      ]),
    );

    const threadsRes = await request(app)
      .get("/api/messages/threads")
      .set("Authorization", `Bearer ${senderToken}`);

    expect(threadsRes.status).toBe(200);
    expect(threadsRes.body.data.length).toBeGreaterThanOrEqual(1);
    createdThreadId = threadsRes.body.data[0].id as string;
    expect(createdThreadId).toBeTruthy();
  });

  it("uploads an attachment and sends it through the thread workflow", async () => {
    const uploadRes = await request(app)
      .post("/api/uploads/general")
      .set("Authorization", `Bearer ${senderToken}`)
      .field("purpose", "message-attachment")
      .attach("file", Buffer.from("hello attachment"), {
        filename: "note.txt",
        contentType: "text/plain",
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.id).toBeDefined();

    const sendRes = await request(app)
      .post(`/api/messages/threads/${createdThreadId}/messages`)
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        content: "Attachment included",
        subject: "Attachment",
        attachment_ids: [uploadRes.body.data.id],
      });

    expect(sendRes.status).toBe(201);
    expect(sendRes.body.data.attachments).toHaveLength(1);
    expect(sendRes.body.data.attachments[0].original_name).toBe("note.txt");
  });

  it("returns thread messages and marks receiver messages readable", async () => {
    const threadRes = await request(app)
      .get(`/api/messages/threads/${createdThreadId}`)
      .set("Authorization", `Bearer ${senderToken}`);

    expect(threadRes.status).toBe(200);
    expect(threadRes.body.data.thread.id).toBe(createdThreadId);
    expect(threadRes.body.data.messages.length).toBeGreaterThanOrEqual(2);
  });

  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/messages");
    expect(res.status).toBe(401);
  });
});
