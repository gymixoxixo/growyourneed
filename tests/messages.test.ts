import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import messagesRouter from "../backend/routes/messages";
import uploadsRouter from "../backend/routes/uploads";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-messages-school-${RUN_ID}`;
const OTHER_SCHOOL = `test-messages-other-school-${RUN_ID}`;
const EMAIL_DOMAIN = `messages-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let senderToken: string;
let senderId: string;
let receiverId: string;
let otherReceiverId: string;
let studentSenderToken: string;
let studentSenderId: string;
let classmateId: string;
let providerToken: string;
let createdThreadId: string;
let legacyMessageId: string;
let messageAttachmentId: string;

describe("Messages API", () => {
  beforeAll(() => {
    const sender = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      name: "Sender",
      email: `sender@${EMAIL_DOMAIN}`,
    });
    senderToken = sender.token;
    senderId = sender.id;

    const receiver = createTestUser({
      role: "student",
      school_id: SCHOOL,
      name: "Receiver",
      email: `receiver@${EMAIL_DOMAIN}`,
    });
    receiverId = receiver.id;

    const studentSender = createTestUser({
      role: "student",
      school_id: SCHOOL,
      name: "Student Sender",
      email: `student-sender@${EMAIL_DOMAIN}`,
    });
    studentSenderToken = studentSender.token;
    studentSenderId = studentSender.id;

    const classmate = createTestUser({
      role: "student",
      school_id: SCHOOL,
      name: "Classmate",
      email: `classmate@${EMAIL_DOMAIN}`,
    });
    classmateId = classmate.id;

    const otherReceiver = createTestUser({
      role: "student",
      school_id: OTHER_SCHOOL,
      name: "Other Receiver",
      email: `other-receiver@${EMAIL_DOMAIN}`,
    });
    otherReceiverId = otherReceiver.id;

    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      name: "Provider",
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;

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
    db.prepare("DELETE FROM users WHERE school_id = ?").run(OTHER_SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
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
    legacyMessageId = String(res.body.data.id);
    expect(res.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: legacyMessageId,
        receiver_id: receiverId,
        sender_id: senderId,
        school_id: SCHOOL,
      }),
    });
  });

  it("lists legacy messages for the sender", async () => {
    const res = await request(app)
      .get("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.pagination).toEqual(
      expect.objectContaining({
        page: 1,
        limit: 25,
      }),
    );
    expect(res.body).not.toHaveProperty("results");
  });

  it("updates and deletes legacy direct messages with exact envelopes", async () => {
    const updateRes = await request(app)
      .put(`/api/messages/${legacyMessageId}`)
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        subject: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: legacyMessageId,
        subject: null,
        content: "Test message body",
      }),
    });

    const deleteCreateRes = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        receiver_id: receiverId,
        subject: "Delete me",
        content: "Delete body",
      });
    const deleteTargetId = String(deleteCreateRes.body.data.id);

    const deleteRes = await request(app)
      .delete(`/api/messages/${deleteTargetId}`)
      .set("Authorization", `Bearer ${senderToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: deleteTargetId },
    });
    expect(deleteRes.body).not.toHaveProperty("message");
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

  it("enforces student recipient policy across shared messaging routes", async () => {
    const contactsRes = await request(app)
      .get("/api/messages/contacts")
      .set("Authorization", `Bearer ${studentSenderToken}`);

    expect(contactsRes.status).toBe(200);
    const contacts = contactsRes.body.data as Array<{
      id: string;
      role: string;
    }>;
    expect(contacts.map((contact) => contact.id)).toContain(senderId);
    expect(contacts.some((contact) => contact.role === "student")).toBe(false);

    const allowedThreadRes = await request(app)
      .post("/api/messages/threads")
      .set("Authorization", `Bearer ${studentSenderToken}`)
      .send({
        participant_ids: [senderId],
        subject: "Allowed question",
        content: "Can you help with today's assignment?",
      });

    expect(allowedThreadRes.status).toBe(201);

    const blockedThreadRes = await request(app)
      .post("/api/messages/threads")
      .set("Authorization", `Bearer ${studentSenderToken}`)
      .send({
        participant_ids: [classmateId],
        content: "Classmate bypass attempt",
      });

    expect(blockedThreadRes.status).toBe(403);
    expect(blockedThreadRes.body.message).toContain(
      "Students can message school administrators, teachers, staff, and parents only.",
    );

    const blockedLegacyRes = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${studentSenderToken}`)
      .send({
        receiver_id: classmateId,
        content: "Legacy classmate bypass attempt",
      });

    expect(blockedLegacyRes.status).toBe(403);

    const forbiddenThreadId = uuidv4();
    db.prepare(
      `INSERT INTO message_threads (
         id,
         thread_type,
         school_id,
         created_by,
         last_message_at
       ) VALUES (?, 'direct', ?, ?, CURRENT_TIMESTAMP)`,
    ).run(forbiddenThreadId, SCHOOL, studentSenderId);
    db.prepare(
      `INSERT INTO message_thread_participants (
         thread_id,
         user_id
       ) VALUES (?, ?), (?, ?)`,
    ).run(forbiddenThreadId, studentSenderId, forbiddenThreadId, classmateId);

    const threadsRes = await request(app)
      .get("/api/messages/threads")
      .set("Authorization", `Bearer ${studentSenderToken}`);

    expect(threadsRes.status).toBe(200);
    const threads = threadsRes.body.data as Array<{
      id: string;
      participants: Array<{ user_id: string; role: string }>;
    }>;
    expect(threads.some((thread) => thread.id === forbiddenThreadId)).toBe(false);
    expect(
      threads.some((thread) =>
        thread.participants.some(
          (participant) => participant.user_id === classmateId,
        ),
      ),
    ).toBe(false);

    const blockedReadRes = await request(app)
      .get(`/api/messages/threads/${forbiddenThreadId}`)
      .set("Authorization", `Bearer ${studentSenderToken}`);

    expect(blockedReadRes.status).toBe(403);

    const blockedSendRes = await request(app)
      .post(`/api/messages/threads/${forbiddenThreadId}/messages`)
      .set("Authorization", `Bearer ${studentSenderToken}`)
      .send({
        content: "Existing disallowed thread bypass attempt",
      });

    expect(blockedSendRes.status).toBe(403);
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
    messageAttachmentId = String(uploadRes.body.data.id);

    const sendRes = await request(app)
      .post(`/api/messages/threads/${createdThreadId}/messages`)
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        content: "Attachment included",
        subject: "Attachment",
        attachment_ids: [messageAttachmentId],
      });

    expect(sendRes.status).toBe(201);
    expect(sendRes.body.data.attachments).toHaveLength(1);
    expect(sendRes.body.data.attachments[0].original_name).toBe("note.txt");
    expect(sendRes.body.data.attachments[0].file_url).toMatch(
      /^\/uploads\/general\//,
    );
  });

  it("sanitizes unsafe stored attachment URLs in thread responses", async () => {
    db.prepare(
      `UPDATE uploaded_files
       SET file_url = 'javascript:alert(1)'
       WHERE id = ? AND school_id = ?`,
    ).run(messageAttachmentId, SCHOOL);

    const threadRes = await request(app)
      .get(`/api/messages/threads/${createdThreadId}`)
      .set("Authorization", `Bearer ${senderToken}`);

    expect(threadRes.status).toBe(200);
    const messages = threadRes.body.data.messages as Array<{
      attachments: Array<{
        id: string;
        file_url: string | null;
      }>;
    }>;
    const attachment = messages
      .flatMap((message) => message.attachments)
      .find((item) => item.id === messageAttachmentId);

    expect(attachment).toEqual(
      expect.objectContaining({
        id: messageAttachmentId,
        file_url: null,
      }),
    );

    const attachmentsRes = await request(app)
      .get(`/api/messages/threads/${createdThreadId}/attachments`)
      .set("Authorization", `Bearer ${senderToken}`);

    expect(attachmentsRes.status).toBe(200);
    expect(attachmentsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: messageAttachmentId,
          file_url: null,
        }),
      ]),
    );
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

  it("requires school-scoped accounts for shared school messaging", async () => {
    const res = await request(app)
      .get("/api/messages/contacts")
      .set("Authorization", `Bearer ${providerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toContain("School-scoped messaging access required");
  });

  it("rejects cross-school recipients and invalid message inputs", async () => {
    const crossSchoolRes = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        receiver_id: otherReceiverId,
        content: "Cross school attempt",
      });

    expect(crossSchoolRes.status).toBe(404);

    const [
      unknownQueryRes,
      invalidThreadRes,
      invalidCallRes,
      emptyUpdateRes,
      extraCreateKeyRes,
    ] = await Promise.all([
      request(app)
        .get("/api/messages?unexpected=1")
        .set("Authorization", `Bearer ${senderToken}`),
      request(app)
        .get("/api/messages/threads/not-a-thread")
        .set("Authorization", `Bearer ${senderToken}`),
      request(app)
        .post(`/api/messages/calls/${uuidv4()}/join?unexpected=1`)
        .set("Authorization", `Bearer ${senderToken}`),
      request(app)
        .put(`/api/messages/${legacyMessageId}`)
        .set("Authorization", `Bearer ${senderToken}`)
        .send({}),
      request(app)
        .post("/api/messages/threads")
        .set("Authorization", `Bearer ${senderToken}`)
        .send({
          participant_ids: [receiverId],
          content: "Extra key",
          unsupported: true,
        }),
    ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidThreadRes.status).toBe(400);
    expect(invalidCallRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(extraCreateKeyRes.status).toBe(400);
  });
});
