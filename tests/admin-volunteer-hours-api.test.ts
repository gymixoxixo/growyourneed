import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import volunteerHoursRouter from "../backend/routes/admin/volunteer-hours";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-volunteer-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-volunteer-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-volunteer-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let studentId: string;
let parentId: string;
let staffId: string;
let foreignStudentId: string;
let foreignRecordId: string;

describe("admin volunteer hours APIs", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/admin/volunteer-hours",
      router: volunteerHoursRouter,
    });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Volunteer Admin",
    });
    adminToken = admin.token;

    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
      name: "Service Staff",
    });
    staffToken = staff.token;
    staffId = staff.id;

    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
      name: "Service Student",
    });
    studentToken = student.token;
    studentId = student.id;

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
      name: "Service Parent",
    });
    parentToken = parent.token;
    parentId = parent.id;

    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;

    foreignStudentId = createTestUser({
      role: "student",
      school_id: OTHER_SCHOOL,
      email: `foreign-student@${EMAIL_DOMAIN}`,
      name: "Foreign Student",
    }).id;
    foreignRecordId = uuidv4();
    db.prepare(
      `INSERT INTO service_hours (
         id, user_id, user_type, activity, hours, activity_date, verified,
         verified_by, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignRecordId,
      foreignStudentId,
      "student",
      "Foreign activity",
      2,
      "2026-03-01",
      0,
      null,
      null,
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("service_hours", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows admin users to create, list, verify, leaderboard, and delete service hours", async () => {
    const emptyListRes = await request(app)
      .get("/api/admin/volunteer-hours")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/admin/volunteer-hours")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        user_id: studentId,
        user_type: "student",
        activity: "Peer tutoring",
        hours: 1.5,
        activity_date: "2026-02-10",
        notes: "",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        user_id: studentId,
        user_type: "student",
        activity: "Peer tutoring",
        hours: 1.5,
        verified: 0,
        notes: null,
        user_name: "Service Student",
        verified_by_name: null,
        school_id: SCHOOL,
      }),
    });

    const recordId = String(createRes.body.data.id);
    const verifyRes = await request(app)
      .patch(`/api/admin/volunteer-hours/${recordId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        verified: 1,
        verified_by_name: "Volunteer Admin",
      }),
    );

    const filteredRes = await request(app)
      .get("/api/admin/volunteer-hours?verified=true&user_type=student")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({ id: recordId, verified: 1 }),
    ]);

    const userFilteredRes = await request(app)
      .get(`/api/admin/volunteer-hours?verified=1&user_id=${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(userFilteredRes.status).toBe(200);
    expect(userFilteredRes.body.data).toEqual([
      expect.objectContaining({ id: recordId, user_id: studentId, verified: 1 }),
    ]);

    const leaderboardRes = await request(app)
      .get("/api/admin/volunteer-hours/leaderboard")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(leaderboardRes.status).toBe(200);
    expect(leaderboardRes.body.data).toEqual([
      expect.objectContaining({
        user_id: studentId,
        user_name: "Service Student",
        total_hours: 1.5,
        activity_count: 1,
      }),
    ]);

    const deleteRes = await request(app)
      .delete(`/api/admin/volunteer-hours/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: recordId },
    });
  });

  it("preserves existing staff access while denying other roles and schoolless admins", async () => {
    const staffListRes = await request(app)
      .get("/api/admin/volunteer-hours")
      .set("Authorization", `Bearer ${staffToken}`);

    expect(staffListRes.status).toBe(200);

    for (const token of [teacherToken, studentToken, parentToken, providerToken]) {
      const res = await request(app)
        .get("/api/admin/volunteer-hours")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/admin/volunteer-hours")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid queries, params, bodies, mismatched users, and cross-school users", async () => {
    const [
      invalidQueryRes,
      invalidVerifiedRes,
      invalidParamRes,
      invalidBodyRes,
      invalidCalendarDateRes,
      mismatchedUserRes,
      foreignUserRes,
    ] = await Promise.all([
      request(app)
        .get("/api/admin/volunteer-hours?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/admin/volunteer-hours?verified=maybe")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .delete("/api/admin/volunteer-hours/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/admin/volunteer-hours")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          user_id: studentId,
          user_type: "student",
          activity: "A",
          hours: 0,
          activity_date: "not-a-date",
        }),
      request(app)
        .post("/api/admin/volunteer-hours")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          user_id: studentId,
          user_type: "student",
          activity: "Calendar service",
          hours: 1,
          activity_date: "2026-02-31",
        }),
      request(app)
        .post("/api/admin/volunteer-hours")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          user_id: parentId,
          user_type: "student",
          activity: "Parent mismatch",
          hours: 1,
          activity_date: "2026-02-10",
        }),
      request(app)
        .post("/api/admin/volunteer-hours")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          user_id: foreignStudentId,
          user_type: "student",
          activity: "Wrong school",
          hours: 1,
          activity_date: "2026-02-10",
        }),
    ]);

    expect(invalidQueryRes.status).toBe(400);
    expect(invalidVerifiedRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(invalidBodyRes.status).toBe(400);
    expect(invalidCalendarDateRes.status).toBe(400);
    expect(mismatchedUserRes.status).toBe(404);
    expect(foreignUserRes.status).toBe(404);
  });

  it("keeps volunteer-hour mutations school-scoped", async () => {
    const [foreignVerifyRes, foreignDeleteRes] = await Promise.all([
      request(app)
        .patch(`/api/admin/volunteer-hours/${foreignRecordId}/verify`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .delete(`/api/admin/volunteer-hours/${foreignRecordId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(foreignVerifyRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });

  it("allows parent and staff records when the selected user type matches the user role", async () => {
    for (const [userId, userType] of [
      [parentId, "parent"],
      [staffId, "staff"],
    ] as const) {
      const createRes = await request(app)
        .post("/api/admin/volunteer-hours")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          user_id: userId,
          user_type: userType,
          activity: `${userType} service`,
          hours: 1,
          activity_date: "2026-04-01",
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data).toEqual(
        expect.objectContaining({
          user_id: userId,
          user_type: userType,
        }),
      );
    }
  });
});
