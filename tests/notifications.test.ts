import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import notificationsRouter from "../backend/routes/notifications";
import {
  buildApp,
  cleanTable,
  cleanupIndividualWorkspace,
  createIndividualTestWorkspace,
  createTestUser,
} from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-notif-school-${RUN_ID}`;
const OTHER_SCHOOL = `test-notif-other-${RUN_ID}`;
const EMAIL_DOMAIN = `notifications-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminId: string;
let staffToken: string;
let teacherToken: string;
let teacherId: string;
let otherTeacherId: string;
let studentToken: string;
let studentId: string;
let otherStudentId: string;
let parentToken: string;
let parentId: string;
let otherParentId: string;
let providerToken: string;
let schoollessAdminToken: string;
let otherAdminId: string;
let individualToken: string;
let individualUserId: string;
let individualAccountId: string;

interface NotificationReadState {
  read: number | boolean;
}

const getNotificationReadState = (
  id: string,
): NotificationReadState | undefined => {
  return db.prepare("SELECT read FROM notifications WHERE id = ?").get(id) as
    | NotificationReadState
    | undefined;
};

describe("Notifications API", () => {
  beforeAll(() => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    });
    adminToken = admin.token;
    adminId = admin.id;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    });
    teacherToken = teacher.token;
    teacherId = teacher.id;
    otherTeacherId = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-other@${EMAIL_DOMAIN}`,
    }).id;
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
    });
    studentToken = student.token;
    studentId = student.id;
    otherStudentId = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student-other@${EMAIL_DOMAIN}`,
    }).id;
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    });
    parentToken = parent.token;
    parentId = parent.id;
    otherParentId = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent-other@${EMAIL_DOMAIN}`,
    }).id;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 1,
      email: `provider@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless@${EMAIL_DOMAIN}`,
    }).token;
    otherAdminId = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `other-admin@${EMAIL_DOMAIN}`,
    }).id;
    const individual = createIndividualTestWorkspace({
      email: `individual@${EMAIL_DOMAIN}`,
      accountId: `test-notif-individual-${RUN_ID}`,
      accountName: "Notification Individual Test",
    });
    individualToken = individual.token;
    individualUserId = individual.id;
    individualAccountId = individual.individual_account_id;

    app = buildApp({
      path: "/api/notifications",
      router: notificationsRouter,
    });
  });

  afterAll(() => {
    cleanTable("notifications", SCHOOL);
    cleanTable("notifications", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    cleanTable("users", OTHER_SCHOOL);
    cleanupIndividualWorkspace(individualAccountId);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns a strict empty school notification envelope", async () => {
    const res = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "success", data: [] });
  });

  it("creates, reads, marks, and deletes school notifications with exact envelopes", async () => {
    const createRes = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: " Test Alert ",
        message: " This is a test notification ",
        type: "info",
        link: "/admin/settings/notifications",
    });

    expect(createRes.status).toBe(201);
    const notificationId = String(createRes.body.data.id);
    expect(notificationId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: notificationId,
        user_id: null,
        title: "Test Alert",
        message: "This is a test notification",
        type: "info",
        read: false,
        link: "/admin/settings/notifications",
        school_id: SCHOOL,
        individual_account_id: null,
      }),
    });

    const listRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({
        id: notificationId,
        title: "Test Alert",
        read: false,
      }),
    ]);

    const markReadRes = await request(app)
      .patch(`/api/notifications/${notificationId}/read`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body).toEqual({
      status: "success",
      data: { id: notificationId },
    });

    const markAllRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body).toEqual({
      status: "success",
      data: { updated: true },
    });

    const deleteRes = await request(app)
      .delete(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: notificationId },
    });
  });

  it("keeps targeted notifications visible only to the intended same-school user", async () => {
    const createRes = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Targeted",
        message: "For one user",
        user_id: adminId,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.user_id).toBe(adminId);

    const [adminListRes, teacherListRes] = await Promise.all([
      request(app)
        .get("/api/notifications")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/notifications")
        .set("Authorization", `Bearer ${teacherToken}`),
    ]);

    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createRes.body.data.id,
          title: "Targeted",
        }),
      ]),
    );
    expect(teacherListRes.status).toBe(200);
    expect(
      teacherListRes.body.data.some(
        (notification: { id: string }) =>
          notification.id === createRes.body.data.id,
      ),
    ).toBe(false);
  });

  it("lets students manage only their visible school-scoped notifications", async () => {
    const privateNotificationId = uuidv4();
    const broadcastNotificationId = uuidv4();
    const otherStudentNotificationId = uuidv4();
    const otherSchoolNotificationId = uuidv4();

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      privateNotificationId,
      studentId,
      "Student private alert",
      "Visible only to the signed-in student",
      "info",
      0,
      "/s/today/command-center",
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      broadcastNotificationId,
      "Student broadcast alert",
      "Visible to all students in the school",
      "warning",
      0,
      "/s/support/help-center",
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      otherStudentNotificationId,
      otherStudentId,
      "Other student alert",
      "Must stay hidden from the signed-in student",
      "info",
      0,
      null,
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      otherSchoolNotificationId,
      studentId,
      "Other school alert",
      "Must stay hidden across school scope",
      "error",
      0,
      null,
      OTHER_SCHOOL,
    );

    const listRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${studentToken}`);

    expect(listRes.status).toBe(200);
    const listedIds = new Set(
      (listRes.body.data as Array<{ id: string }>).map(
        (notification) => notification.id,
      ),
    );
    expect(listedIds.has(privateNotificationId)).toBe(true);
    expect(listedIds.has(broadcastNotificationId)).toBe(true);
    expect(listedIds.has(otherStudentNotificationId)).toBe(false);
    expect(listedIds.has(otherSchoolNotificationId)).toBe(false);

    const markReadRes = await request(app)
      .patch(`/api/notifications/${privateNotificationId}/read`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body).toEqual({
      status: "success",
      data: { id: privateNotificationId },
    });

    const forbiddenMarkRes = await request(app)
      .patch(`/api/notifications/${otherStudentNotificationId}/read`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(forbiddenMarkRes.status).toBe(404);

    const forbiddenCrossSchoolMarkRes = await request(app)
      .patch(`/api/notifications/${otherSchoolNotificationId}/read`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(forbiddenCrossSchoolMarkRes.status).toBe(404);

    const markAllRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${studentToken}`);

    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body).toEqual({
      status: "success",
      data: { updated: true },
    });

    expect(getNotificationReadState(privateNotificationId)?.read).toBe(1);
    expect(getNotificationReadState(broadcastNotificationId)?.read).toBe(1);
    expect(getNotificationReadState(otherStudentNotificationId)?.read).toBe(0);
    expect(getNotificationReadState(otherSchoolNotificationId)?.read).toBe(0);

    const forbiddenCrossUserDeleteRes = await request(app)
      .delete(`/api/notifications/${otherStudentNotificationId}`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(forbiddenCrossUserDeleteRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/notifications/${broadcastNotificationId}`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: broadcastNotificationId },
    });

    const forbiddenDeleteRes = await request(app)
      .delete(`/api/notifications/${otherSchoolNotificationId}`)
      .set("Authorization", `Bearer ${studentToken}`);

    expect(forbiddenDeleteRes.status).toBe(404);
    expect(getNotificationReadState(otherStudentNotificationId)).toBeDefined();
    expect(getNotificationReadState(otherSchoolNotificationId)).toBeDefined();

    const studentCreateRes = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({
        title: "Student cannot create",
        message: "Notification creation remains staff/admin-owned",
      });

    expect(studentCreateRes.status).toBe(403);
  });

  it("lets teachers manage only their visible school-scoped notifications", async () => {
    const privateNotificationId = uuidv4();
    const broadcastNotificationId = uuidv4();
    const otherTeacherNotificationId = uuidv4();
    const otherSchoolNotificationId = uuidv4();

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      privateNotificationId,
      teacherId,
      "Teacher private alert",
      "Visible only to the signed-in teacher",
      "info",
      0,
      "/t/today/command-center",
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      broadcastNotificationId,
      "Teacher broadcast alert",
      "Visible to all school staff in the teacher shell",
      "warning",
      0,
      "/t/messages/inbox",
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      otherTeacherNotificationId,
      otherTeacherId,
      "Other teacher alert",
      "Must stay hidden from the signed-in teacher",
      "info",
      0,
      null,
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      otherSchoolNotificationId,
      teacherId,
      "Other school teacher alert",
      "Must stay hidden across school scope",
      "error",
      0,
      null,
      OTHER_SCHOOL,
    );

    const listRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(listRes.status).toBe(200);
    const listedIds = new Set(
      (listRes.body.data as Array<{ id: string }>).map(
        (notification) => notification.id,
      ),
    );
    expect(listedIds.has(privateNotificationId)).toBe(true);
    expect(listedIds.has(broadcastNotificationId)).toBe(true);
    expect(listedIds.has(otherTeacherNotificationId)).toBe(false);
    expect(listedIds.has(otherSchoolNotificationId)).toBe(false);

    const markReadRes = await request(app)
      .patch(`/api/notifications/${privateNotificationId}/read`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body).toEqual({
      status: "success",
      data: { id: privateNotificationId },
    });

    const forbiddenMarkRes = await request(app)
      .patch(`/api/notifications/${otherTeacherNotificationId}/read`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(forbiddenMarkRes.status).toBe(404);

    const markAllRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body).toEqual({
      status: "success",
      data: { updated: true },
    });

    const deleteRes = await request(app)
      .delete(`/api/notifications/${broadcastNotificationId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: broadcastNotificationId },
    });

    const forbiddenDeleteRes = await request(app)
      .delete(`/api/notifications/${otherSchoolNotificationId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(forbiddenDeleteRes.status).toBe(404);
  });

  it("lets parents manage only their visible school-scoped notifications", async () => {
    const privateNotificationId = uuidv4();
    const broadcastNotificationId = uuidv4();
    const otherParentNotificationId = uuidv4();
    const otherSchoolNotificationId = uuidv4();

    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      privateNotificationId,
      parentId,
      "Parent private alert",
      "Visible only to the signed-in parent",
      "info",
      0,
      "/p/dashboard/overview",
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      broadcastNotificationId,
      "Parent broadcast alert",
      "Visible to all parents in the school",
      "warning",
      0,
      "/p/messages/inbox",
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      otherParentNotificationId,
      otherParentId,
      "Other parent alert",
      "Must stay hidden from the signed-in parent",
      "info",
      0,
      null,
      SCHOOL,
    );
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      otherSchoolNotificationId,
      parentId,
      "Other school parent alert",
      "Must stay hidden across school scope",
      "error",
      0,
      null,
      OTHER_SCHOOL,
    );

    const listRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(listRes.status).toBe(200);
    const listedIds = new Set(
      (listRes.body.data as Array<{ id: string }>).map(
        (notification) => notification.id,
      ),
    );
    expect(listedIds.has(privateNotificationId)).toBe(true);
    expect(listedIds.has(broadcastNotificationId)).toBe(true);
    expect(listedIds.has(otherParentNotificationId)).toBe(false);
    expect(listedIds.has(otherSchoolNotificationId)).toBe(false);

    const markReadRes = await request(app)
      .patch(`/api/notifications/${privateNotificationId}/read`)
      .set("Authorization", `Bearer ${parentToken}`);

    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body).toEqual({
      status: "success",
      data: { id: privateNotificationId },
    });

    const forbiddenMarkRes = await request(app)
      .patch(`/api/notifications/${otherParentNotificationId}/read`)
      .set("Authorization", `Bearer ${parentToken}`);

    expect(forbiddenMarkRes.status).toBe(404);

    const markAllRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body).toEqual({
      status: "success",
      data: { updated: true },
    });

    expect(getNotificationReadState(privateNotificationId)?.read).toBe(1);
    expect(getNotificationReadState(broadcastNotificationId)?.read).toBe(1);
    expect(getNotificationReadState(otherParentNotificationId)?.read).toBe(0);
    expect(getNotificationReadState(otherSchoolNotificationId)?.read).toBe(0);

    const forbiddenCrossUserDeleteRes = await request(app)
      .delete(`/api/notifications/${otherParentNotificationId}`)
      .set("Authorization", `Bearer ${parentToken}`);

    expect(forbiddenCrossUserDeleteRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/notifications/${broadcastNotificationId}`)
      .set("Authorization", `Bearer ${parentToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: broadcastNotificationId },
    });

    const forbiddenDeleteRes = await request(app)
      .delete(`/api/notifications/${otherSchoolNotificationId}`)
      .set("Authorization", `Bearer ${parentToken}`);

    expect(forbiddenDeleteRes.status).toBe(404);
    expect(getNotificationReadState(otherParentNotificationId)).toBeDefined();
    expect(getNotificationReadState(otherSchoolNotificationId)).toBeDefined();

    const parentCreateRes = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        title: "Parent cannot create",
        message: "Notification creation remains staff/admin-owned",
      });

    expect(parentCreateRes.status).toBe(403);
  });

  it("allows staff to create but rejects non-admin school roles, providers, and schoolless admins", async () => {
    const staffCreateRes = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${staffToken}`)
      .send({
        title: "Staff Alert",
        message: "Staff can create existing school notifications",
      });

    expect(staffCreateRes.status).toBe(201);

    const [teacherCreateRes, parentCreateRes, providerListRes, schoollessListRes] =
      await Promise.all([
        request(app)
          .post("/api/notifications")
          .set("Authorization", `Bearer ${teacherToken}`)
          .send({
            title: "Denied",
            message: "Teachers cannot create shared notifications",
          }),
        request(app)
          .post("/api/notifications")
          .set("Authorization", `Bearer ${parentToken}`)
          .send({
            title: "Denied",
            message: "Parents cannot create shared notifications",
          }),
        request(app)
          .get("/api/notifications")
          .set("Authorization", `Bearer ${providerToken}`),
        request(app)
          .get("/api/notifications")
          .set("Authorization", `Bearer ${schoollessAdminToken}`),
      ]);

    expect(teacherCreateRes.status).toBe(403);
    expect(parentCreateRes.status).toBe(403);
    expect(providerListRes.status).toBe(403);
    expect(schoollessListRes.status).toBe(403);
  });

  it("rejects unsafe links, invalid params, unknown query/body keys, and cross-school recipients", async () => {
    const [unsafeLinkRes, invalidIdRes, unknownQueryRes, unknownBodyRes] =
      await Promise.all([
        request(app)
          .post("/api/notifications")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            title: "Unsafe Alert",
            message: "Unsafe link",
            type: "warning",
            link: "javascript:alert(1)",
          }),
        request(app)
          .patch("/api/notifications/not-a-uuid/read")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/notifications?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post("/api/notifications")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            title: "Unknown",
            message: "Unknown body key",
            extra: "nope",
          }),
      ]);

    expect(unsafeLinkRes.status).toBe(400);
    expect(unsafeLinkRes.body.message).toContain(
      "Notification link must be an internal path or http(s) URL",
    );
    expect(invalidIdRes.status).toBe(400);
    expect(unknownQueryRes.status).toBe(400);
    expect(unknownBodyRes.status).toBe(400);

    const crossSchoolRes = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Cross school",
        message: "Should not target another tenant",
        user_id: otherAdminId,
      });

    expect(crossSchoolRes.status).toBe(404);
    expect(crossSchoolRes.body.message).toContain(
      "Notification recipient not found",
    );
  });

  it("keeps individual notifications scoped to the individual account", async () => {
    const notificationId = uuidv4();
    db.prepare(
      `INSERT INTO notifications (
         id, user_id, title, message, type, read, link, school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      notificationId,
      individualUserId,
      "Individual alert",
      "Individual scoped notification",
      "success",
      0,
      "/i/home/notifications",
      null,
      individualAccountId,
    );

    const listRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${individualToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({
        id: notificationId,
        school_id: null,
        individual_account_id: individualAccountId,
        read: false,
      }),
    ]);

    const deleteRes = await request(app)
      .delete(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: notificationId },
    });
  });
});
