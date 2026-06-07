import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import alumniRouter from "../backend/routes/alumni";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-alumni-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-alumni-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-alumni-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignAlumniId: string;

describe("admin alumni APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/alumni", router: alumniRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless-admin@${EMAIL_DOMAIN}`,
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

    foreignAlumniId = uuidv4();
    db.prepare(
      `INSERT INTO alumni (
        id, name, email, graduation_year, engagement_level, total_donations,
        school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignAlumniId,
      "Foreign Graduate",
      `foreign@${EMAIL_DOMAIN}`,
      2015,
      "active",
      500,
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("alumni_donations", schoolId);
      cleanTable("alumni", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage alumni and donations with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/alumni")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/alumni")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Morgan Alumni",
        email: `morgan@${EMAIL_DOMAIN}`,
        phone: "",
        graduation_year: 2018,
        degree: "BSc",
        department: "Science",
        current_company: "Edu Labs",
        current_position: "Research Lead",
        location: "Boston",
        linkedin_url: "",
        engagement_level: "moderate",
        notes: "Mentorship program",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Morgan Alumni",
        email: `morgan@${EMAIL_DOMAIN}`,
        phone: null,
        graduation_year: 2018,
        engagement_level: "moderate",
        total_donations: 0,
        school_id: SCHOOL,
      }),
    });
    const alumniId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/alumni?engagement_level=moderate&graduation_year=2018")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toHaveLength(1);
    expect(filteredRes.body.data[0].id).toBe(alumniId);

    const initialStatsRes = await request(app)
      .get("/api/alumni/stats/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(initialStatsRes.status).toBe(200);
    expect(initialStatsRes.body).toEqual({
      status: "success",
      data: {
        total: 1,
        active: 0,
        total_donations: 0,
        by_year: [{ graduation_year: 2018, count: 1 }],
      },
    });
    expect(initialStatsRes.body.data).not.toHaveProperty("total_alumni");

    const updateRes = await request(app)
      .put(`/api/alumni/${alumniId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        email: "",
        engagement_level: "active",
        notes: "Updated notes",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: alumniId,
        email: null,
        engagement_level: "active",
        notes: "Updated notes",
      }),
    });

    const detailRes = await request(app)
      .get(`/api/alumni/${alumniId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).toEqual(
      expect.objectContaining({
        id: alumniId,
        donations: [],
      }),
    );

    const donationRes = await request(app)
      .post(`/api/alumni/${alumniId}/donations`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        amount: 1250,
        purpose: "Scholarship fund",
        date: "2026-02-15",
        payment_method: "bank_transfer",
        receipt_number: "R-1250",
        status: "completed",
      });

    expect(donationRes.status).toBe(201);
    expect(donationRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        alumni_id: alumniId,
        alumni_name: "Morgan Alumni",
        amount: 1250,
        purpose: "Scholarship fund",
        payment_method: "bank_transfer",
        receipt_number: "R-1250",
        status: "completed",
        school_id: SCHOOL,
      }),
    });

    const donationsRes = await request(app)
      .get(`/api/alumni/${alumniId}/donations`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(donationsRes.status).toBe(200);
    expect(donationsRes.body.data).toEqual([
      expect.objectContaining({
        alumni_id: alumniId,
        alumni_name: "Morgan Alumni",
        status: "completed",
      }),
    ]);

    const finalStatsRes = await request(app)
      .get("/api/alumni/stats/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(finalStatsRes.status).toBe(200);
    expect(finalStatsRes.body.data).toEqual(
      expect.objectContaining({
        total: 1,
        active: 1,
        total_donations: 1250,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/alumni/${alumniId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: alumniId },
    });

    const readDeletedRes = await request(app)
      .get(`/api/alumni/${alumniId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readDeletedRes.status).toBe(404);
  });

  it("denies alumni reads and writes to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app).get("/api/alumni").set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/alumni")
          .set("Authorization", `Bearer ${token}`)
          .send({
            name: "Denied Graduate",
            graduation_year: 2020,
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/alumni")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/alumni");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid alumni params, queries, bodies, and empty updates", async () => {
    const [unknownQueryRes, invalidFilterRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/alumni?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/alumni?engagement_level=lost-contact")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/alumni/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/alumni/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidFilterRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/alumni")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Invalid Graduate",
        graduation_year: 2020,
        engagement_level: "lost-contact",
      });

    expect(invalidCreateRes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/alumni")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Donation Validation Graduate",
        graduation_year: 2021,
      });
    const alumniId = String(createRes.body.data.id);

    const [invalidDonationRes, invalidDonationQueryRes] = await Promise.all([
      request(app)
        .post(`/api/alumni/${alumniId}/donations`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          amount: -1,
          date: "not-a-date",
          payment_method: "wire",
          status: "pending",
        }),
      request(app)
        .get(`/api/alumni/${alumniId}/donations?unexpected=1`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(invalidDonationRes.status).toBe(400);
    expect(invalidDonationQueryRes.status).toBe(400);

    await request(app)
      .delete(`/api/alumni/${alumniId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("keeps alumni records and donations school-scoped", async () => {
    const [foreignReadRes, foreignUpdateRes, foreignDonationRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/alumni/${foreignAlumniId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/alumni/${foreignAlumniId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ notes: "Should not update" }),
        request(app)
          .post(`/api/alumni/${foreignAlumniId}/donations`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            amount: 10,
            date: "2026-01-01",
            payment_method: "cash",
          }),
        request(app)
          .delete(`/api/alumni/${foreignAlumniId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDonationRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
