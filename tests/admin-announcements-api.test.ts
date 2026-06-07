import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import announcementsRouter from "../backend/routes/announcements";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-announcements-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-announcements-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-announcements-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminUserId: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignAnnouncementId: string;
let foreignAuthorId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

describe("admin announcements APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/announcements", router: announcementsRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Announcements Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;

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
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
    foreignAuthorId = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `foreign-admin@${EMAIL_DOMAIN}`,
    }).id;

    foreignAnnouncementId = uuidv4();
    db.prepare(
      `INSERT INTO announcements (
         id, title, content, author_id, target_audience, priority, status,
         expires_at, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignAnnouncementId,
      "Foreign announcement",
      "Other school announcement",
      foreignAuthorId,
      "all",
      "normal",
      "published",
      null,
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("notifications", schoolId);
      cleanTable("announcements", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, read, update, publish, and delete announcements", async () => {
    const emptyRes = await request(app)
      .get("/api/announcements")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/announcements")
      .set(authHeader(adminToken))
      .send({
        title: "Operations Update",
        content: "The west entrance is open again.",
        target_audience: "staff",
        priority: "high",
        expires_at: "2999-08-01",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        title: "Operations Update",
        content: "The west entrance is open again.",
        author_id: adminUserId,
        target_audience: "staff",
        priority: "high",
        status: "draft",
        expires_at: "2999-08-01",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/announcements?target_audience=staff&priority=high")
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id })],
    });

    const getRes = await request(app)
      .get(`/api/announcements/${id}`)
      .set(authHeader(adminToken));
    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(expect.objectContaining({ id }));

    const updateRes = await request(app)
      .put(`/api/announcements/${id}`)
      .set(authHeader(adminToken))
      .send({
        content: "The west entrance is open after inspection.",
        expires_at: "",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id,
        content: "The west entrance is open after inspection.",
        expires_at: null,
        status: "draft",
      }),
    );

    const publishRes = await request(app)
      .put(`/api/announcements/${id}`)
      .set(authHeader(adminToken))
      .send({ status: "published" });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data).toEqual(
      expect.objectContaining({ id, status: "published" }),
    );

    const deleteRes = await request(app)
      .delete(`/api/announcements/${id}`)
      .set(authHeader(adminToken));
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id },
    });
  });

  it("allows only school admins and denies schoolless admins", async () => {
    for (const token of [teacherToken, studentToken, parentToken, providerToken]) {
      const res = await request(app)
        .get("/api/announcements")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/announcements")
      .set(authHeader(adminNoSchoolToken));
    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped access required",
    );
  });

  it("rejects invalid inputs and cross-school records", async () => {
    const badQueryRes = await request(app)
      .get("/api/announcements?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badAudienceRes = await request(app)
      .get("/api/announcements?target_audience=guardians")
      .set(authHeader(adminToken));
    expect(badAudienceRes.status).toBe(400);

    const badIdRes = await request(app)
      .get("/api/announcements/not-a-uuid")
      .set(authHeader(adminToken));
    expect(badIdRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post("/api/announcements")
      .set(authHeader(adminToken))
      .send({
        title: "A",
        content: "",
        status: "sent",
      });
    expect(badBodyRes.status).toBe(400);

    const badCalendarDateRes = await request(app)
      .post("/api/announcements")
      .set(authHeader(adminToken))
      .send({
        title: "Impossible date",
        content: "This announcement has an invalid calendar date.",
        expires_at: "2026-02-31",
      });
    expect(badCalendarDateRes.status).toBe(400);

    const emptyUpdateRes = await request(app)
      .put(`/api/announcements/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    for (const method of ["get", "put", "delete"] as const) {
      const req = request(app)[method](
        `/api/announcements/${foreignAnnouncementId}`,
      ).set(authHeader(adminToken));
      const res =
        method === "put"
          ? await req.send({ title: "Cross-school announcement" })
          : await req;
      expect(res.status).toBe(404);
    }
  });
});
