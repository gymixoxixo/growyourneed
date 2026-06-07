import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentMessagesRouter from "../backend/routes/student/messages";
import type { StudentMessage } from "../shared/student-messages";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-messages-wires";
const OTHER_SCHOOL = "test-student-messages-wires-other";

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
  ).run(id, id, id, `${id}@example.com`);
}

function createStudentWorkspace(email: string, schoolId = SCHOOL) {
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Message Student",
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

function createSchoolUser(
  role: "admin" | "teacher" | "parent" | "staff" | "student",
  schoolId = SCHOOL,
) {
  seedSchool(schoolId);
  return createTestUser({
    role,
    school_id: schoolId,
    email: `${role}-${uuidv4()}@example.com`,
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

describe("student messages wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/messages",
      router: studentMessagesRouter,
    });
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
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only the signed-in active student's school-scoped messages", async () => {
    const { user } = createStudentWorkspace(
      `messages-list-${uuidv4()}@example.com`,
    );
    const teacher = createSchoolUser("teacher");
    const otherStudent = createStudentWorkspace(
      `messages-list-other-${uuidv4()}@example.com`,
    );
    const inboundId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: user.id,
      subject: "Inbound message",
      read: 0,
    });
    const outboundId = seedMessage({
      schoolId: SCHOOL,
      senderId: user.id,
      receiverId: teacher.id,
      subject: "Outbound message",
      read: 1,
    });
    seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: otherStudent.user.id,
      subject: "Other student message",
    });
    seedMessage({
      schoolId: OTHER_SCHOOL,
      senderId: teacher.id,
      receiverId: user.id,
      subject: "Wrong school message",
    });

    const res = await request(app)
      .get("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const messages = (res.body as { data: StudentMessage[] }).data;
    expect(messages.map((message) => message.id).sort()).toEqual(
      [inboundId, outboundId].sort(),
    );
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: inboundId,
          sender_name: "teacher contact",
          sender_role: "teacher",
          receiver_name: "Message Student",
          receiver_role: "student",
          is_read: 0,
          delivery_status: "sent",
          school_id: SCHOOL,
        }),
      ]),
    );

    const invalidQuery = await request(app)
      .get("/api/student/messages?page=1")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidQuery.status).toBe(400);
  });

  it("enforces student-only access and returns an empty list without an active student profile", async () => {
    const admin = createSchoolUser("admin");
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `messages-missing-${uuidv4()}@example.com`,
      name: "Missing Student",
    });
    const teacher = createSchoolUser("teacher");
    seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: studentUserOnly.id,
    });

    const adminRes = await request(app)
      .get("/api/student/messages")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingRes = await request(app)
      .get("/api/student/messages")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingRes.status).toBe(200);
    expect(missingRes.body).toEqual({ status: "success", data: [] });
  });

  it("sends real direct messages through the shared thread service with strict validation", async () => {
    const { user } = createStudentWorkspace(
      `messages-send-${uuidv4()}@example.com`,
    );
    const teacher = createSchoolUser("teacher");
    const classmate = createStudentWorkspace(
      `messages-send-classmate-${uuidv4()}@example.com`,
    );
    const otherSchoolTeacher = createSchoolUser("teacher", OTHER_SCHOOL);

    const invalidReceiver = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: "not-a-uuid",
        content: "Valid content",
      });

    expect(invalidReceiver.status).toBe(400);

    const emptyContent = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: teacher.id,
        content: "   ",
      });

    expect(emptyContent.status).toBe(400);

    const extraField = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: teacher.id,
        content: "Valid content",
        priority: "urgent",
      });

    expect(extraField.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/student/messages?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: teacher.id,
        content: "Valid content",
      });

    expect(unsupportedCreateQuery.status).toBe(400);

    const crossSchool = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: otherSchoolTeacher.id,
        content: "Cross-school message",
      });

    expect(crossSchool.status).toBe(404);

    const classmateRes = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: classmate.user.id,
        content: "Classmate bypass attempt",
      });

    expect(classmateRes.status).toBe(403);
    expect(classmateRes.body.message).toContain(
      "Students can message school administrators, teachers, staff, and parents only.",
    );

    const createRes = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        receiver_id: teacher.id,
        subject: "  Question about homework  ",
        content: "  Can you review my assignment?  ",
      });

    expect(createRes.status).toBe(201);
    const message = (createRes.body as { data: StudentMessage }).data;
    expect(message).toEqual(
      expect.objectContaining({
        sender_id: user.id,
        receiver_id: teacher.id,
        subject: "Question about homework",
        content: "Can you review my assignment?",
        is_read: 0,
        delivery_status: "sent",
        school_id: SCHOOL,
      }),
    );
    expect(message.thread_id).toBeTruthy();

    const participantCount = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM message_thread_participants
         WHERE thread_id = ?`,
      )
      .get(message.thread_id) as { count: number };
    expect(participantCount.count).toBe(2);
  });

  it("rejects writes when the student user has no active student profile", async () => {
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `messages-write-missing-${uuidv4()}@example.com`,
      name: "Missing Student",
    });
    const teacher = createSchoolUser("teacher");

    const createRes = await request(app)
      .post("/api/student/messages")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({
        receiver_id: teacher.id,
        content: "Valid message",
      });

    expect(createRes.status).toBe(404);

    const messageId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: studentUserOnly.id,
    });

    const readRes = await request(app)
      .put(`/api/student/messages/${messageId}/read`)
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({});

    expect(readRes.status).toBe(404);
  });

  it("marks only owned received messages as read", async () => {
    const { user } = createStudentWorkspace(
      `messages-read-${uuidv4()}@example.com`,
    );
    const teacher = createSchoolUser("teacher");
    const otherStudent = createStudentWorkspace(
      `messages-read-other-${uuidv4()}@example.com`,
    );
    const inboundId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: user.id,
      read: 0,
    });
    const sentByStudentId = seedMessage({
      schoolId: SCHOOL,
      senderId: user.id,
      receiverId: teacher.id,
      read: 0,
    });
    const otherStudentId = seedMessage({
      schoolId: SCHOOL,
      senderId: teacher.id,
      receiverId: otherStudent.user.id,
      read: 0,
    });

    const invalidParam = await request(app)
      .put("/api/student/messages/not-a-message/read")
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(invalidParam.status).toBe(400);

    const sentMessage = await request(app)
      .put(`/api/student/messages/${sentByStudentId}/read`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(sentMessage.status).toBe(404);

    const foreignMessage = await request(app)
      .put(`/api/student/messages/${otherStudentId}/read`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(foreignMessage.status).toBe(404);

    const unsupportedReadQuery = await request(app)
      .put(`/api/student/messages/${inboundId}/read?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(unsupportedReadQuery.status).toBe(400);

    const unsupportedReadBody = await request(app)
      .put(`/api/student/messages/${inboundId}/read`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ read: true });

    expect(unsupportedReadBody.status).toBe(400);

    const readRes = await request(app)
      .put(`/api/student/messages/${inboundId}/read`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(readRes.status).toBe(200);
    const responseMessage = (readRes.body as { data: StudentMessage }).data;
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
});
