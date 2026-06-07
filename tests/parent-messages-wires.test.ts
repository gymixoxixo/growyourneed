import { readFileSync } from "fs";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import messagesRouter from "../backend/routes/messages";
import parentMessagesRouter from "../backend/routes/parent/messages";
import type { ParentMessage } from "../shared/parent-messages";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-parent-messages-wires";
const OTHER_SCHOOL = "test-parent-messages-wires-other";
const EMAIL_DOMAIN = "parent-messages-wires.test";

let app: ReturnType<typeof buildApp>;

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
  ).run(id, id, id, `${id}@${EMAIL_DOMAIN}`);
}

function createSchoolUser(
  role: "admin" | "teacher" | "parent" | "staff" | "student",
  schoolId = SCHOOL,
) {
  seedSchool(schoolId);
  return createTestUser({
    role,
    school_id: schoolId,
    email: `${role}-${uuidv4()}@${EMAIL_DOMAIN}`,
    name: `${role} contact`,
  });
}

function seedMessage({
  schoolId,
  senderId,
  receiverId,
  subject = "Seeded message",
  content = "Seeded message body",
  read = 0,
  threadId = null,
}: {
  schoolId: string;
  senderId: string;
  receiverId: string;
  subject?: string;
  content?: string;
  read?: number;
  threadId?: string | null;
}) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO messages (
       id,
       thread_id,
       sender_id,
       receiver_id,
       subject,
       content,
       read,
       read_at,
       delivery_status,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'sent', ?)`,
  ).run(id, threadId, senderId, receiverId, subject, content, read, schoolId);
  return id;
}

function readMessage(messageId: string) {
  return db
    .prepare(
      `SELECT id, read, read_at, delivery_status
       FROM messages
       WHERE id = ?`,
    )
    .get(messageId) as
    | {
        id: string;
        read: number;
        read_at: string | null;
        delivery_status: string | null;
      }
    | undefined;
}

describe("parent messages wires", () => {
  beforeAll(() => {
    app = buildApp(
      {
        path: "/api/parent/messages",
        router: parentMessagesRouter,
      },
      {
        path: "/api/messages",
        router: messagesRouter,
      },
    );
  });

  afterEach(() => {
    db.prepare(
      `DELETE FROM analytics_events
       WHERE school_id IN (?, ?)`,
    ).run(SCHOOL, OTHER_SCHOOL);
    db.prepare(
      `DELETE FROM notifications
       WHERE school_id IN (?, ?)`,
    ).run(SCHOOL, OTHER_SCHOOL);
    db.prepare(
      `DELETE FROM messages
       WHERE school_id IN (?, ?)`,
    ).run(SCHOOL, OTHER_SCHOOL);
    db.prepare(
      `DELETE FROM message_thread_participants
       WHERE thread_id IN (
         SELECT id FROM message_threads WHERE school_id IN (?, ?)
       )`,
    ).run(SCHOOL, OTHER_SCHOOL);
    db.prepare(
      `DELETE FROM message_threads
       WHERE school_id IN (?, ?)`,
    ).run(SCHOOL, OTHER_SCHOOL);

    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("lists only the signed-in parent's school-scoped messages", async () => {
    const parent = createSchoolUser("parent");
    const teacher = createSchoolUser("teacher");
    const otherParent = createSchoolUser("parent");
    const inboundId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: parent.id,
      subject: "Inbound parent message",
      read: 0,
    });
    const outboundId = seedMessage({
      schoolId: SCHOOL,
      senderId: parent.id,
      receiverId: teacher.id,
      subject: "Outbound parent message",
      read: 1,
    });
    seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: otherParent.id,
      subject: "Other parent message",
    });
    seedMessage({
      schoolId: OTHER_SCHOOL,
      senderId: teacher.id,
      receiverId: parent.id,
      subject: "Wrong school message",
    });

    const res = await request(app)
      .get("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const messages = (res.body as { data: ParentMessage[] }).data;
    expect(messages.map((message) => message.id).sort()).toEqual(
      [inboundId, outboundId].sort(),
    );
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: inboundId,
          sender_name: "teacher contact",
          sender_role: "teacher",
          receiver_name: "parent contact",
          receiver_role: "parent",
          is_read: 0,
          delivery_status: "sent",
          school_id: SCHOOL,
        }),
      ]),
    );

    const invalidQuery = await request(app)
      .get("/api/parent/messages?page=1")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(invalidQuery.status).toBe(400);
  });

  it("enforces parent-only and school-scoped access", async () => {
    const teacher = createSchoolUser("teacher");
    const schoollessParent = createTestUser({
      role: "parent",
      school_id: null,
      email: `schoolless-parent-${uuidv4()}@${EMAIL_DOMAIN}`,
      name: "Schoolless Parent",
    });

    const teacherRes = await request(app)
      .get("/api/parent/messages")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(teacherRes.status).toBe(403);

    const schoollessRes = await request(app)
      .get("/api/parent/messages")
      .set("Authorization", `Bearer ${schoollessParent.token}`);

    expect(schoollessRes.status).toBe(403);
  });

  it("sends direct messages through the shared thread service with strict validation", async () => {
    const parent = createSchoolUser("parent");
    const teacher = createSchoolUser("teacher");
    const otherParent = createSchoolUser("parent");
    const student = createSchoolUser("student");
    const otherSchoolTeacher = createSchoolUser("teacher", OTHER_SCHOOL);

    const invalidReceiver = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: "not-a-uuid",
        content: "Valid content",
      });

    expect(invalidReceiver.status).toBe(400);

    const emptyContent = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: teacher.id,
        content: "   ",
      });

    expect(emptyContent.status).toBe(400);

    const extraField = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: teacher.id,
        content: "Valid content",
        priority: "urgent",
      });

    expect(extraField.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/parent/messages?unexpected=true")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: teacher.id,
        content: "Valid content",
      });

    expect(unsupportedCreateQuery.status).toBe(400);

    const crossSchool = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: otherSchoolTeacher.id,
        content: "Cross-school message",
      });

    expect(crossSchool.status).toBe(404);

    const studentRes = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: student.id,
        content: "Student bypass attempt",
      });

    expect(studentRes.status).toBe(403);
    expect(studentRes.body.message).toContain(
      "Parents can message school administrators, teachers, and staff only.",
    );

    const parentRes = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: otherParent.id,
        content: "Parent bypass attempt",
      });

    expect(parentRes.status).toBe(403);

    const createRes = await request(app)
      .post("/api/parent/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: teacher.id,
        subject: "  Pickup question  ",
        content: "  Can we confirm pickup details?  ",
      });

    expect(createRes.status).toBe(201);
    const message = (createRes.body as { data: ParentMessage }).data;
    expect(message).toEqual(
      expect.objectContaining({
        sender_id: parent.id,
        receiver_id: teacher.id,
        subject: "Pickup question",
        content: "Can we confirm pickup details?",
        is_read: 0,
        delivery_status: "sent",
        school_id: SCHOOL,
      }),
    );
    expect(message.thread_id).toBeTruthy();
  });

  it("enforces parent recipient policy across the shared thread workspace API", async () => {
    const parent = createSchoolUser("parent");
    const teacher = createSchoolUser("teacher");
    const student = createSchoolUser("student");
    const otherParent = createSchoolUser("parent");

    const contactsRes = await request(app)
      .get("/api/messages/contacts")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(contactsRes.status).toBe(200);
    const contacts = contactsRes.body.data as Array<{
      id: string;
      role: string;
    }>;
    expect(contacts.map((contact) => contact.id)).toContain(teacher.id);
    expect(contacts.some((contact) => contact.id === student.id)).toBe(false);
    expect(contacts.some((contact) => contact.id === otherParent.id)).toBe(
      false,
    );

    const allowedThreadRes = await request(app)
      .post("/api/messages/threads")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        participant_ids: [teacher.id],
        subject: "Allowed parent question",
        content: "Can you help with pickup?",
      });

    expect(allowedThreadRes.status).toBe(201);

    const blockedThreadRes = await request(app)
      .post("/api/messages/threads")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        participant_ids: [student.id],
        content: "Student bypass attempt",
      });

    expect(blockedThreadRes.status).toBe(403);
    expect(blockedThreadRes.body.message).toContain(
      "Parents can message school administrators, teachers, and staff only.",
    );

    const blockedLegacyRes = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        receiver_id: otherParent.id,
        content: "Parent bypass attempt",
      });

    expect(blockedLegacyRes.status).toBe(403);
  });

  it("marks only owned received messages as read", async () => {
    const parent = createSchoolUser("parent");
    const teacher = createSchoolUser("teacher");
    const otherParent = createSchoolUser("parent");
    const inboundId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: parent.id,
      read: 0,
    });
    const sentByParentId = seedMessage({
      schoolId: SCHOOL,
      senderId: parent.id,
      receiverId: teacher.id,
      read: 0,
    });
    const otherParentId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: otherParent.id,
      read: 0,
    });

    const invalidParam = await request(app)
      .put("/api/parent/messages/not-a-message/read")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({});

    expect(invalidParam.status).toBe(400);

    const sentMessage = await request(app)
      .put(`/api/parent/messages/${sentByParentId}/read`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({});

    expect(sentMessage.status).toBe(404);

    const foreignMessage = await request(app)
      .put(`/api/parent/messages/${otherParentId}/read`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({});

    expect(foreignMessage.status).toBe(404);

    const unsupportedReadQuery = await request(app)
      .put(`/api/parent/messages/${inboundId}/read?unexpected=true`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({});

    expect(unsupportedReadQuery.status).toBe(400);

    const unsupportedReadBody = await request(app)
      .put(`/api/parent/messages/${inboundId}/read`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({ read: true });

    expect(unsupportedReadBody.status).toBe(400);

    const readRes = await request(app)
      .put(`/api/parent/messages/${inboundId}/read`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({});

    expect(readRes.status).toBe(200);
    const responseMessage = (readRes.body as { data: ParentMessage }).data;
    expect(responseMessage).toEqual(
      expect.objectContaining({
        id: inboundId,
        is_read: 1,
        delivery_status: "read",
      }),
    );

    const stored = readMessage(inboundId);
    expect(stored).toEqual(
      expect.objectContaining({
        id: inboundId,
        read: 1,
        delivery_status: "read",
      }),
    );
    expect(stored?.read_at).toBeTruthy();
  });

  it("keeps parent messaging policy shared across route, service, hook, and page", () => {
    const contract = readFileSync("shared/parent-messages.ts", "utf8");
    const route = readFileSync("backend/routes/parent/messages.ts", "utf8");
    const service = readFileSync("backend/services/messaging.ts", "utf8");
    const hook = readFileSync("src/hooks/parent/useParentMessages.ts", "utf8");
    const page = readFileSync("src/pages/parent/Messages/index.tsx", "utf8");

    expect(contract).toContain("parentMessageAllowedRecipientRoles");
    expect(route).toContain("restrictTo(\"parent\")");
    expect(route).toContain("validate(parentMessageCreateSchema)");
    expect(service).toContain("isParentMessageAllowedRecipientRole");
    expect(service).toContain(
      "Parents can message school administrators, teachers, and staff only.",
    );
    expect(hook).toContain("ParentMessageListResponse");
    expect(hook).toContain("PARENT_MESSAGES_QUERY_KEY");
    expect(page).toContain("parentMessageAllowedRecipientRoles");
    expect(page).not.toContain(
      'allowedRoles={["admin", "teacher", "staff"]}',
    );
  });
});
