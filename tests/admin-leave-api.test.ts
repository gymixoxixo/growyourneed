import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import leaveRouter from "../backend/routes/leave";
import {
  buildApp,
  cleanTable,
  cleanupSchoolWorkspace,
  createTestUser,
} from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-leave-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-leave-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-leave-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminId: string;
let teacherToken: string;
let teacherId: string;
let studentToken: string;
let adminNoSchoolToken: string;
let providerToken: string;
let foreignLeaveId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function leavePayload(
  overrides: Partial<{
    type: "sick" | "vacation" | "personal" | "maternity" | "other";
    start_date: string;
    end_date: string;
    reason: string;
  }> = {},
) {
  return {
    type: "sick" as const,
    start_date: "2026-06-10",
    end_date: "2026-06-12",
    reason: "Medical appointment",
    ...overrides,
  };
}

function insertLeave(params: {
  id: string;
  userId: string;
  schoolId: string;
  status?: "pending" | "approved" | "rejected";
  type?: "sick" | "vacation" | "personal" | "maternity" | "other";
}) {
  db.prepare(
    `INSERT INTO leave_requests (
       id, user_id, type, start_date, end_date, reason, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    params.userId,
    params.type ?? "personal",
    "2026-07-01",
    "2026-07-02",
    "Seeded leave",
    params.status ?? "pending",
    params.schoolId,
  );
}

describe("admin leave APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/leave", router: leaveRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Leave Admin",
    });
    adminToken = admin.token;
    adminId = admin.id;

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
      name: "Leave Teacher",
    });
    teacherToken = teacher.token;
    teacherId = teacher.id;

    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;

    const foreignUser = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `foreign-admin@${EMAIL_DOMAIN}`,
    });
    foreignLeaveId = uuidv4();
    insertLeave({
      id: foreignLeaveId,
      userId: foreignUser.id,
      schoolId: OTHER_SCHOOL,
    });
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("leave_requests", schoolId);
      cleanupSchoolWorkspace(schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, filter, read, update, approve, and delete leave requests", async () => {
    const emptyRes = await request(app)
      .get("/api/leave")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/leave")
      .set(authHeader(adminToken))
      .send(leavePayload({ reason: "" }));

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        user_id: adminId,
        user_name: "Leave Admin",
        type: "sick",
        reason: null,
        status: "pending",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/leave?status=pending&search=Leave%20Admin")
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id })],
    });

    const getRes = await request(app)
      .get(`/api/leave/${id}`)
      .set(authHeader(adminToken));

    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id, user_name: "Leave Admin" }),
    });

    const updateRes = await request(app)
      .put(`/api/leave/${id}`)
      .set(authHeader(adminToken))
      .send(
        leavePayload({
          type: "vacation",
          start_date: "2026-06-15",
          end_date: "2026-06-17",
          reason: "Family trip",
        }),
      );

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id,
        type: "vacation",
        start_date: "2026-06-15",
        end_date: "2026-06-17",
        reason: "Family trip",
        status: "pending",
      }),
    });

    const statusRes = await request(app)
      .patch(`/api/leave/${id}/status`)
      .set(authHeader(adminToken))
      .send({ status: "approved" });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id, status: "approved" }),
    });

    const deleteRes = await request(app)
      .delete(`/api/leave/${id}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: { id } });
  });

  it("preserves authenticated user self-service while preventing cross-user leave reads", async () => {
    const adminLeaveId = uuidv4();
    insertLeave({ id: adminLeaveId, userId: adminId, schoolId: SCHOOL });

    const createRes = await request(app)
      .post("/api/leave")
      .set(authHeader(teacherToken))
      .send(leavePayload({ type: "personal", reason: "Personal errand" }));

    expect(createRes.status).toBe(201);
    const teacherLeaveId = String(createRes.body.data.id);

    const ownListRes = await request(app)
      .get("/api/leave")
      .set(authHeader(teacherToken));

    expect(ownListRes.status).toBe(200);
    expect(ownListRes.body.data).toEqual([
      expect.objectContaining({ id: teacherLeaveId, user_id: teacherId }),
    ]);

    const otherListRes = await request(app)
      .get(`/api/leave?user_id=${adminId}`)
      .set(authHeader(teacherToken));
    expect(otherListRes.status).toBe(403);

    const otherReadRes = await request(app)
      .get(`/api/leave/${adminLeaveId}`)
      .set(authHeader(teacherToken));
    expect(otherReadRes.status).toBe(403);

    const ownUpdateRes = await request(app)
      .put(`/api/leave/${teacherLeaveId}`)
      .set(authHeader(teacherToken))
      .send(leavePayload({ type: "other", reason: "Updated reason" }));
    expect(ownUpdateRes.status).toBe(200);
    expect(ownUpdateRes.body.data).toEqual(
      expect.objectContaining({ id: teacherLeaveId, type: "other" }),
    );

    const teacherStatusRes = await request(app)
      .patch(`/api/leave/${teacherLeaveId}/status`)
      .set(authHeader(teacherToken))
      .send({ status: "approved" });
    expect(teacherStatusRes.status).toBe(403);

    const ownDeleteRes = await request(app)
      .delete(`/api/leave/${teacherLeaveId}`)
      .set(authHeader(teacherToken));
    expect(ownDeleteRes.status).toBe(200);
    expect(ownDeleteRes.body).toEqual({
      status: "success",
      data: { id: teacherLeaveId },
    });
  });

  it("requires school context and rejects schoolless users", async () => {
    for (const token of [adminNoSchoolToken, providerToken]) {
      const listRes = await request(app)
        .get("/api/leave")
        .set(authHeader(token));
      expect(listRes.status).toBe(403);

      const createRes = await request(app)
        .post("/api/leave")
        .set(authHeader(token))
        .send(leavePayload());
      expect(createRes.status).toBe(403);
    }

    const studentCreateRes = await request(app)
      .post("/api/leave")
      .set(authHeader(studentToken))
      .send(leavePayload({ type: "other" }));
    expect(studentCreateRes.status).toBe(201);
  });

  it("rejects invalid leave params, filters, bodies, and decisions", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/leave?status=cancelled")
      .set(authHeader(adminToken));
    expect(invalidQueryRes.status).toBe(400);

    const unknownQueryRes = await request(app)
      .get("/api/leave?unexpected=1")
      .set(authHeader(adminToken));
    expect(unknownQueryRes.status).toBe(400);

    const invalidUuidRes = await request(app)
      .get("/api/leave/not-a-uuid")
      .set(authHeader(adminToken));
    expect(invalidUuidRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post("/api/leave")
      .set(authHeader(adminToken))
      .send({
        ...leavePayload({ end_date: "2026-06-01" }),
        unsupported: "field",
      });
    expect(badBodyRes.status).toBe(400);

    const impossibleCreateDateRes = await request(app)
      .post("/api/leave")
      .set(authHeader(adminToken))
      .send(
        leavePayload({
          start_date: "2026-02-31",
          end_date: "2026-03-02",
        }),
      );
    expect(impossibleCreateDateRes.status).toBe(400);
    expect(String(impossibleCreateDateRes.body.message)).toContain(
      "Invalid leave date",
    );

    const impossibleUpdateDateRes = await request(app)
      .put(`/api/leave/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send(
        leavePayload({
          start_date: "2026-06-01",
          end_date: "2026-06-31",
        }),
      );
    expect(impossibleUpdateDateRes.status).toBe(400);
    expect(String(impossibleUpdateDateRes.body.message)).toContain(
      "Invalid leave date",
    );

    const badDecisionRes = await request(app)
      .patch(`/api/leave/${uuidv4()}/status`)
      .set(authHeader(adminToken))
      .send({ status: "pending" });
    expect(badDecisionRes.status).toBe(400);
  });

  it("returns not found for cross-school admin mutations", async () => {
    for (const [method, path, body] of [
      ["get", `/api/leave/${foreignLeaveId}`, undefined],
      ["put", `/api/leave/${foreignLeaveId}`, leavePayload()],
      ["patch", `/api/leave/${foreignLeaveId}/status`, { status: "rejected" }],
      ["delete", `/api/leave/${foreignLeaveId}`, undefined],
    ] as const) {
      const res = body
        ? await request(app)[method](path).set(authHeader(adminToken)).send(body)
        : await request(app)[method](path).set(authHeader(adminToken));
      expect(res.status).toBe(404);
    }
  });
});
