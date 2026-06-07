import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import allLogsRouter from "../backend/routes/allLogs";
import recentRouter from "../backend/routes/recent";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-activity-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-activity-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-activity-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminId: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedAuditLog({
  id = uuidv4(),
  userId = adminId,
  action,
  entityType = "SESSION",
  entityId = uuidv4(),
  details,
  schoolId = SCHOOL,
  createdAt,
}: {
  id?: string;
  userId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  details?: string | null;
  schoolId?: string;
  createdAt: string;
}) {
  db.prepare(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       ip_address,
       school_id,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    action,
    entityType,
    entityId,
    details ?? null,
    "127.0.0.1",
    schoolId,
    createdAt,
  );
  return id;
}

describe("admin activity log APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/all-logs", router: allLogsRouter },
      { path: "/api/recent", router: recentRouter },
    );

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Activity Admin",
    });
    adminToken = admin.token;
    adminId = admin.id;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
  });

  beforeEach(() => {
    cleanTable("audit_logs", SCHOOL);
    cleanTable("audit_logs", OTHER_SCHOOL);
  });

  afterAll(() => {
    cleanTable("audit_logs", SCHOOL);
    cleanTable("audit_logs", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("lists, filters, searches, and paginates only the admin school audit logs", async () => {
    const loginId = seedAuditLog({
      action: "LOGIN",
      details: "Administrator signed in",
      createdAt: "2026-01-03T10:00:00.000Z",
    });
    const createId = seedAuditLog({
      action: "CREATE",
      entityType: "STUDENT",
      details: "Created Ada student record",
      createdAt: "2026-01-04T10:00:00.000Z",
    });
    seedAuditLog({
      action: "DELETE",
      details: "Other school event",
      schoolId: OTHER_SCHOOL,
      createdAt: "2026-01-05T10:00:00.000Z",
    });

    const listRes = await request(app)
      .get("/api/all-logs?limit=2&page=1")
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: createId,
          action: "CREATE",
          entity_type: "STUDENT",
          details: "Created Ada student record",
          ip_address: "127.0.0.1",
          school_id: SCHOOL,
          user_name: "Activity Admin",
        }),
        expect.objectContaining({
          id: loginId,
          action: "LOGIN",
          school_id: SCHOOL,
          user_name: "Activity Admin",
        }),
      ],
      pagination: {
        page: 1,
        limit: 2,
        total: 2,
        totalPages: 1,
      },
    });
    expect(listRes.body).not.toHaveProperty("results");

    const actionFilteredRes = await request(app)
      .get("/api/all-logs?action=LOGIN")
      .set(authHeader(adminToken));

    expect(actionFilteredRes.status).toBe(200);
    expect(actionFilteredRes.body.data).toEqual([
      expect.objectContaining({ id: loginId, action: "LOGIN" }),
    ]);

    const searchRes = await request(app)
      .get("/api/all-logs?search=Ada")
      .set(authHeader(adminToken));

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toEqual([
      expect.objectContaining({ id: createId, action: "CREATE" }),
    ]);
  });

  it("returns recent logs with a strict success envelope", async () => {
    seedAuditLog({
      action: "LOGIN",
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    const recentId = seedAuditLog({
      action: "EXPORT",
      entityType: "STUDENTS",
      createdAt: "2026-01-02T10:00:00.000Z",
    });
    seedAuditLog({
      action: "OTHER_SCHOOL_EXPORT",
      schoolId: OTHER_SCHOOL,
      createdAt: "2026-01-03T10:00:00.000Z",
    });

    const res = await request(app)
      .get("/api/recent?limit=1")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: recentId,
          action: "EXPORT",
          entity_type: "STUDENTS",
          school_id: SCHOOL,
        }),
      ],
    });
    expect(res.body).not.toHaveProperty("results");
  });

  it("allows a school admin to create a scoped manual audit log", async () => {
    const createRes = await request(app)
      .post("/api/all-logs")
      .set(authHeader(adminToken))
      .send({
        action: "MANUAL_REVIEW",
        entity_type: "AUDIT",
        entity_id: "manual-review-1",
        details: "Reviewed activity log exports",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: {
        id: expect.any(String),
        action: "MANUAL_REVIEW",
      },
    });

    const listRes = await request(app)
      .get("/api/all-logs?action=MANUAL_REVIEW")
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({
        id: createRes.body.data.id,
        action: "MANUAL_REVIEW",
        entity_type: "AUDIT",
        entity_id: "manual-review-1",
        details: "Reviewed activity log exports",
        school_id: SCHOOL,
      }),
    ]);
  });

  it("denies audit logs to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, recentRes, createRes] = await Promise.all([
        request(app).get("/api/all-logs").set(authHeader(token)),
        request(app).get("/api/recent").set(authHeader(token)),
        request(app)
          .post("/api/all-logs")
          .set(authHeader(token))
          .send({ action: "DENIED" }),
      ]);

      expect(listRes.status).toBe(403);
      expect(recentRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const [schoollessListRes, schoollessRecentRes, anonymousRes] =
      await Promise.all([
        request(app).get("/api/all-logs").set(authHeader(adminNoSchoolToken)),
        request(app).get("/api/recent").set(authHeader(adminNoSchoolToken)),
        request(app).get("/api/all-logs"),
      ]);

    expect(schoollessListRes.status).toBe(403);
    expect(schoollessListRes.body.message).toBe(
      "School-scoped audit log access required",
    );
    expect(schoollessRecentRes.status).toBe(403);
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid list, recent, and create payloads", async () => {
    const invalidRequests = [
      request(app)
        .get("/api/all-logs?unexpected=1")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/all-logs?page=0")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/all-logs?limit=101")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/all-logs?user_id=not-a-uuid")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/recent?limit=51")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/recent?unexpected=1")
        .set(authHeader(adminToken)),
      request(app)
        .post("/api/all-logs")
        .set(authHeader(adminToken))
        .send({ action: "" }),
      request(app)
        .post("/api/all-logs")
        .set(authHeader(adminToken))
        .send({ action: "VALID", unexpected: "nope" }),
    ];

    const responses = await Promise.all(invalidRequests);
    for (const res of responses) {
      expect(res.status).toBe(400);
    }
  });
});
