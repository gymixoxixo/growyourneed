import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import enrollmentFunnelRouter from "../backend/routes/admin/enrollment-funnel";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-funnel-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-funnel-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-funnel-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminId: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignAdminId: string;
let foreignLeadId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedLead({
  id = uuidv4(),
  schoolId = SCHOOL,
  name = "Seed Lead",
  email = "seed@example.com",
  source = "website",
  stage = "inquiry",
  assignedTo = null,
}: {
  id?: string;
  schoolId?: string;
  name?: string;
  email?: string | null;
  source?: string | null;
  stage?: string;
  assignedTo?: string | null;
}) {
  db.prepare(
    `INSERT INTO enrollment_leads (
       id,
       name,
       email,
       phone,
       grade_level,
       source,
       stage,
       notes,
       assigned_to,
       expected_year,
       school_id
     ) VALUES (?, ?, ?, '555-0100', 'Grade 4', ?, ?, 'Seed notes', ?, '2026', ?)`,
  ).run(id, name, email, source, stage, assignedTo, schoolId);
  return id;
}

describe("admin enrollment funnel APIs", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/admin/enrollment-funnel",
      router: enrollmentFunnelRouter,
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Admin Owner",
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
    foreignAdminId = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `foreign-admin@${EMAIL_DOMAIN}`,
    }).id;
  });

  beforeEach(() => {
    cleanTable("enrollment_leads", SCHOOL);
    cleanTable("enrollment_leads", OTHER_SCHOOL);
    foreignLeadId = seedLead({
      schoolId: OTHER_SCHOOL,
      name: "Foreign Lead",
      source: "event",
      stage: "applied",
      assignedTo: foreignAdminId,
    });
  });

  afterAll(() => {
    cleanTable("enrollment_leads", SCHOOL);
    cleanTable("enrollment_leads", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    cleanTable("users", OTHER_SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, filter, update, delete, and read stats", async () => {
    const createRes = await request(app)
      .post("/api/admin/enrollment-funnel")
      .set(authHeader(adminToken))
      .send({
        name: "Amina Prospect",
        email: "",
        phone: "555-1000",
        grade_level: "Grade 5",
        source: "website",
        stage: "enrolled",
        notes: "",
        assigned_to: adminId,
        expected_year: "2026",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Amina Prospect",
        email: null,
        source: "website",
        stage: "enrolled",
        assigned_to: adminId,
        assigned_name: "Admin Owner",
        school_id: SCHOOL,
      }),
    });
    const leadId = String(createRes.body.data.id);

    seedLead({ name: "Bashir Prospect", source: "referral", stage: "inquiry" });

    const filteredRes = await request(app)
      .get("/api/admin/enrollment-funnel?stage=enrolled&source=website")
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: leadId, stage: "enrolled" })],
    });

    const statsRes = await request(app)
      .get("/api/admin/enrollment-funnel/stats")
      .set(authHeader(adminToken));

    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      status: "success",
      data: {
        by_stage: {
          inquiry: 1,
          contacted: 0,
          toured: 0,
          applied: 0,
          enrolled: 1,
          lost: 0,
        },
        by_stage_source: expect.arrayContaining([
          { stage: "enrolled", source: "website", count: 1 },
          { stage: "inquiry", source: "referral", count: 1 },
        ]),
        total: 2,
        conversion_rate: 50,
      },
    });

    const updateRes = await request(app)
      .put(`/api/admin/enrollment-funnel/${leadId}`)
      .set(authHeader(adminToken))
      .send({
        stage: "contacted",
        source: "other",
        phone: "",
        notes: "Followed up",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: leadId,
        stage: "contacted",
        source: "other",
        phone: null,
        notes: "Followed up",
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/admin/enrollment-funnel/${leadId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: leadId },
    });
  });

  it("denies enrollment funnel routes to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, statsRes, createRes] = await Promise.all([
        request(app).get("/api/admin/enrollment-funnel").set(authHeader(token)),
        request(app)
          .get("/api/admin/enrollment-funnel/stats")
          .set(authHeader(token)),
        request(app)
          .post("/api/admin/enrollment-funnel")
          .set(authHeader(token))
          .send({ name: "Denied Lead" }),
      ]);
      expect(listRes.status).toBe(403);
      expect(statsRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/admin/enrollment-funnel")
      .set(authHeader(adminNoSchoolToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe(
      "School-scoped enrollment funnel access required",
    );

    const anonymousRes = await request(app).get("/api/admin/enrollment-funnel");
    expect(anonymousRes.status).toBe(401);
  });

  it("keeps leads and assigned users school-scoped", async () => {
    const localLeadId = seedLead({ name: "Local Lead" });

    const foreignListRes = await request(app)
      .get("/api/admin/enrollment-funnel?stage=applied")
      .set(authHeader(adminToken));

    expect(foreignListRes.status).toBe(200);
    expect(foreignListRes.body.data).toEqual([]);

    for (const reqBuilder of [
      request(app)
        .put(`/api/admin/enrollment-funnel/${foreignLeadId}`)
        .send({ stage: "lost" }),
      request(app).delete(`/api/admin/enrollment-funnel/${foreignLeadId}`),
    ]) {
      const res = await reqBuilder.set(authHeader(adminToken));
      expect(res.status).toBe(404);
    }

    const foreignAssigneeRes = await request(app)
      .put(`/api/admin/enrollment-funnel/${localLeadId}`)
      .set(authHeader(adminToken))
      .send({ assigned_to: foreignAdminId });

    expect(foreignAssigneeRes.status).toBe(404);
    expect(foreignAssigneeRes.body.message).toBe("Assigned user not found");
  });

  it("rejects invalid query params, UUID params, malformed bodies, and empty updates", async () => {
    const leadId = seedLead({ name: "Validation Lead" });
    const invalidRequests = [
      request(app)
        .get("/api/admin/enrollment-funnel?unexpected=1")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/admin/enrollment-funnel?stage=visited")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/admin/enrollment-funnel?source=Website")
        .set(authHeader(adminToken)),
      request(app)
        .get("/api/admin/enrollment-funnel/stats?unexpected=1")
        .set(authHeader(adminToken)),
      request(app)
        .post("/api/admin/enrollment-funnel")
        .set(authHeader(adminToken))
        .send({ name: "", source: "website" }),
      request(app)
        .post("/api/admin/enrollment-funnel")
        .set(authHeader(adminToken))
        .send({ name: "Bad Email", email: "not-an-email" }),
      request(app)
        .post("/api/admin/enrollment-funnel")
        .set(authHeader(adminToken))
        .send({ name: "Bad Source", source: "walk-in" }),
      request(app)
        .post("/api/admin/enrollment-funnel")
        .set(authHeader(adminToken))
        .send({ name: "Unexpected", unexpected: true }),
      request(app)
        .put("/api/admin/enrollment-funnel/not-a-uuid")
        .set(authHeader(adminToken))
        .send({ stage: "lost" }),
      request(app)
        .put(`/api/admin/enrollment-funnel/${leadId}`)
        .set(authHeader(adminToken))
        .send({}),
      request(app)
        .delete("/api/admin/enrollment-funnel/not-a-uuid")
        .set(authHeader(adminToken)),
    ];

    const responses = await Promise.all(invalidRequests);
    for (const res of responses) {
      expect(res.status).toBe(400);
    }
  });
});
