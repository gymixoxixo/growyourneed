import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  BulkNotification,
  BulkNotificationSendResult,
} from "../shared/bulk-notifications";
import db from "../backend/db";
import bulkNotificationsRouter from "../backend/routes/bulk-notifications";
import notificationsRouter from "../backend/routes/notifications";
import { processDueBulkNotifications } from "../backend/services/bulk-notifications";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-bulk-notifications-school-${RUN_ID}`;
const EMAIL_DOMAIN = `bulk-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let teacherId: string;

interface NotificationFanoutRow {
  id: string;
  user_id: string | null;
  broadcast_id: string | null;
  title: string;
  message: string;
  school_id: string | null;
}

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

describe("Bulk Notifications API", () => {
  beforeAll(() => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Bulk Admin",
    });
    const adminNoSchool = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
      name: "Schoolless Bulk Admin",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
      name: "Bulk Teacher",
    });
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
      name: "Bulk Student",
    });
    const provider = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      name: "Bulk Provider",
      is_super_admin: 1,
    });
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
      name: "Bulk Parent",
    });
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
      name: "Bulk Staff",
    });

    adminToken = admin.token;
    adminNoSchoolToken = adminNoSchool.token;
    teacherToken = teacher.token;
    studentToken = student.token;
    parentToken = parent.token;
    staffToken = staff.token;
    providerToken = provider.token;
    teacherId = teacher.id;

    app = buildApp(
      {
        path: "/api/bulk-notifications",
        router: bulkNotificationsRouter,
      },
      { path: "/api/notifications", router: notificationsRouter },
    );
  });

  afterAll(() => {
    cleanTable("notifications", SCHOOL);
    cleanTable("bulk_notifications", SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("keeps bulk notification reads and writes school-admin only", async () => {
    const deniedTokens = [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ];

    for (const token of deniedTokens) {
      const [listRes, createRes, sendRes] = await Promise.all([
        request(app)
          .get("/api/bulk-notifications")
          .set(authHeader(token)),
        request(app)
          .post("/api/bulk-notifications")
          .set(authHeader(token))
          .send({
            title: "Denied",
            message: "Only school admins may manage bulk notifications.",
          }),
        request(app)
          .post(`/api/bulk-notifications/${uuidv4()}/send`)
          .set(authHeader(token)),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
      expect(sendRes.status).toBe(403);
    }
  });

  it("rejects school-admin access without a school context", async () => {
    const res = await request(app)
      .get("/api/bulk-notifications")
      .set(authHeader(adminNoSchoolToken));

    expect(res.status).toBe(403);
    expect(res.body.message).toContain("School-scoped admin access required");
  });

  it("rejects unsupported channel values before they reach SQLite", async () => {
    const res = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Unsupported Channel",
        message: "This should not pass validation.",
        channel: "push",
        target_audience: "teachers",
      });

    expect(res.status).toBe(400);
  });

  it("rejects client-side status spoofing for delivery states", async () => {
    const spoofedCreateRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Spoofed Sent Status",
        message: "The API must reject this payload.",
        channel: "email",
        target_audience: "teachers",
        status: "sent",
      });

    expect(spoofedCreateRes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Valid Draft Status",
        message: "The API must keep this as a draft.",
        channel: "email",
        target_audience: "teachers",
      });

    expect(createRes.status).toBe(201);
    const notificationId = createRes.body.data.id as string;
    const row = db
      .prepare(
        `SELECT id, status
         FROM bulk_notifications
         WHERE id = ? AND school_id = ?`,
      )
      .get(notificationId, SCHOOL) as
      | {
          id: string;
          status: string;
        }
      | undefined;
    expect(row).toEqual({
      id: notificationId,
      status: "draft",
    });

    const updateRes = await request(app)
      .put(`/api/bulk-notifications/${notificationId}`)
      .set(authHeader(adminToken))
      .send({ status: "sent" });
    expect(updateRes.status).toBe(400);
  });

  it("rejects invalid query keys, invalid UUIDs, empty updates, and unknown bodies", async () => {
    const [
      unknownQueryRes,
      invalidStatusRes,
      invalidIdRes,
      emptyUpdateRes,
      invalidScheduledCreateRes,
      invalidScheduledUpdateRes,
    ] = await Promise.all([
      request(app)
        .get("/api/bulk-notifications?unexpected=1")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/bulk-notifications?status=queued")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/bulk-notifications/not-a-uuid")
        .set(authHeader(adminToken)),
      request(app)
        .put(`/api/bulk-notifications/${uuidv4()}`)
        .set(authHeader(adminToken))
        .send({}),
      request(app)
        .post("/api/bulk-notifications")
        .set(authHeader(adminToken))
        .send({
          title: "Invalid Scheduled Date",
          message: "Impossible calendar dates should not be accepted.",
          scheduled_at: "2026-02-31T10:00",
        }),
      request(app)
        .put(`/api/bulk-notifications/${uuidv4()}`)
        .set(authHeader(adminToken))
        .send({
          scheduled_at: "2026-06-06T25:00",
        }),
    ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(invalidScheduledCreateRes.status).toBe(400);
    expect(invalidScheduledUpdateRes.status).toBe(400);

    const unknownBodyRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Unknown Body",
        message: "Unknown keys should not be accepted.",
        unexpected: true,
      });

    expect(unknownBodyRes.status).toBe(400);
  });

  it("returns exact response envelopes for list, update, and delete", async () => {
    const createRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Envelope Notice",
        message: "This notice checks mutation envelopes.",
        channel: "email",
        target_audience: "teachers",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: { id: expect.any(String) },
    });
    const notificationId = String(createRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/bulk-notifications/${notificationId}`)
      .set(authHeader(adminToken))
      .send({
        status: "cancelled",
        scheduled_at: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: { id: notificationId },
    });

    const listRes = await request(app)
      .get("/api/bulk-notifications")
      .query({ status: "cancelled" })
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: notificationId,
          status: "cancelled",
          scheduled_at: null,
        }),
      ],
    });

    const deleteRes = await request(app)
      .delete(`/api/bulk-notifications/${notificationId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: notificationId },
    });
  });

  it("fans out a sent campaign into real notification records", async () => {
    const createRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Teacher Briefing",
        message: "The faculty briefing starts at 8:00.",
        channel: "sms",
        target_audience: "teachers",
      });

    expect(createRes.status).toBe(201);
    const notificationId = createRes.body.data.id as string;

    const sendRes = await request(app)
      .post(`/api/bulk-notifications/${notificationId}/send`)
      .set(authHeader(adminToken));

    expect(sendRes.status).toBe(200);
    expect(sendRes.body.status).toBe("success");
    const sendResult = sendRes.body.data as BulkNotificationSendResult;
    expect(sendResult).toEqual({
      id: notificationId,
      recipient_count: 1,
      delivered_count: 1,
      failed_count: 0,
      email_recipient_count: 0,
      sms_recipient_count: 0,
    });

    const fanoutRows = db
      .prepare(
        `SELECT id, user_id, broadcast_id, title, message, school_id
         FROM notifications
         WHERE school_id = ? AND broadcast_id = ?`,
      )
      .all(SCHOOL, notificationId) as NotificationFanoutRow[];
    expect(fanoutRows).toHaveLength(1);
    expect(fanoutRows[0]).toEqual(
      expect.objectContaining({
        user_id: teacherId,
        broadcast_id: notificationId,
        title: "Teacher Briefing",
        message: "The faculty briefing starts at 8:00.",
        school_id: SCHOOL,
      }),
    );

    const teacherNotificationsRes = await request(app)
      .get("/api/notifications")
      .set(authHeader(teacherToken));
    expect(teacherNotificationsRes.status).toBe(200);
    expect(teacherNotificationsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: fanoutRows[0].id,
          title: "Teacher Briefing",
        }),
      ]),
    );

    const sentListRes = await request(app)
      .get("/api/bulk-notifications")
      .query({ status: "sent", channel: "sms" })
      .set(authHeader(adminToken));
    expect(sentListRes.status).toBe(200);
    const sentRows = sentListRes.body.data as BulkNotification[];
    expect(sentRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: notificationId,
          status: "sent",
          recipient_count: 1,
          delivered_count: 1,
          failed_count: 0,
        }),
      ]),
    );

    const duplicateSendRes = await request(app)
      .post(`/api/bulk-notifications/${notificationId}/send`)
      .set(authHeader(adminToken));
    expect(duplicateSendRes.status).toBe(409);
  });

  it("processes due scheduled campaigns and leaves future campaigns queued", async () => {
    const dueCreateRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Due Teacher Notice",
        message: "This scheduled notice is due now.",
        channel: "email",
        target_audience: "teachers",
        scheduled_at: new Date(Date.now() - 60_000).toISOString(),
      });
    expect(dueCreateRes.status).toBe(201);
    const dueId = dueCreateRes.body.data.id as string;

    const futureCreateRes = await request(app)
      .post("/api/bulk-notifications")
      .set(authHeader(adminToken))
      .send({
        title: "Future Teacher Notice",
        message: "This scheduled notice should wait.",
        channel: "email",
        target_audience: "teachers",
        scheduled_at: new Date(Date.now() + 60 * 60_000).toISOString(),
      });
    expect(futureCreateRes.status).toBe(201);
    const futureId = futureCreateRes.body.data.id as string;

    const result = processDueBulkNotifications(new Date(), 10);
    expect(result).toEqual({ processed: 1, sent: 1, failed: 0 });

    const dueRow = db
      .prepare(
        `SELECT id, status, recipient_count, delivered_count
         FROM bulk_notifications
         WHERE id = ? AND school_id = ?`,
      )
      .get(dueId, SCHOOL) as
      | {
          id: string;
          status: string;
          recipient_count: number;
          delivered_count: number;
        }
      | undefined;
    expect(dueRow).toEqual({
      id: dueId,
      status: "sent",
      recipient_count: 1,
      delivered_count: 1,
    });

    const dueFanoutRows = db
      .prepare(
        `SELECT id, user_id, broadcast_id, title, message, school_id
         FROM notifications
         WHERE school_id = ? AND broadcast_id = ?`,
      )
      .all(SCHOOL, dueId) as NotificationFanoutRow[];
    expect(dueFanoutRows).toHaveLength(1);
    expect(dueFanoutRows[0]).toEqual(
      expect.objectContaining({
        user_id: teacherId,
        title: "Due Teacher Notice",
        school_id: SCHOOL,
      }),
    );

    const futureRow = db
      .prepare(
        `SELECT id, status, recipient_count, delivered_count
         FROM bulk_notifications
         WHERE id = ? AND school_id = ?`,
      )
      .get(futureId, SCHOOL) as
      | {
          id: string;
          status: string;
          recipient_count: number;
          delivered_count: number;
        }
      | undefined;
    expect(futureRow).toEqual({
      id: futureId,
      status: "draft",
      recipient_count: 0,
      delivered_count: 0,
    });
  });
});
