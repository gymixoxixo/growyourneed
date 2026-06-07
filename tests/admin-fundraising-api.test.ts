import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import fundraisingRouter from "../backend/routes/admin/fundraising";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-fundraising-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-fundraising-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-fundraising-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignCampaignId: string;

function insertCampaign(schoolId: string, title: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO fundraising_campaigns (
      id, title, description, goal_amount, raised_amount, start_date, end_date,
      status, school_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    title,
    "Foreign description",
    500,
    25,
    "2027-01-01",
    "2027-02-01",
    "active",
    schoolId,
  );
  return id;
}

describe("admin fundraising APIs", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/admin/fundraising",
      router: fundraisingRouter,
    });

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

    foreignCampaignId = insertCampaign(OTHER_SCHOOL, "Foreign fundraiser");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("fundraising_donations", schoolId);
      cleanTable("fundraising_campaigns", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage campaigns and donations", async () => {
    const emptyListRes = await request(app)
      .get("/api/admin/fundraising/campaigns")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/admin/fundraising/campaigns")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Science Lab Fund",
        description: "New lab equipment",
        goal_amount: 1000,
        start_date: "2027-01-15",
        end_date: "2027-03-15",
        status: "draft",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        title: "Science Lab Fund",
        description: "New lab equipment",
        goal_amount: 1000,
        raised_amount: 0,
        status: "draft",
        donor_count: 0,
        school_id: SCHOOL,
      }),
    });
    const campaignId = String(createRes.body.data.id);

    const filteredListRes = await request(app)
      .get("/api/admin/fundraising/campaigns?status=draft")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredListRes.status).toBe(200);
    expect(filteredListRes.body.data).toEqual([
      expect.objectContaining({ id: campaignId, status: "draft" }),
    ]);

    const updateRes = await request(app)
      .put(`/api/admin/fundraising/campaigns/${campaignId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Science Lab Fund Updated",
        description: "",
        goal_amount: 1200,
        status: "active",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: campaignId,
        title: "Science Lab Fund Updated",
        description: null,
        goal_amount: 1200,
        status: "active",
      }),
    });

    const emptyDonationsRes = await request(app)
      .get(`/api/admin/fundraising/campaigns/${campaignId}/donations`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyDonationsRes.status).toBe(200);
    expect(emptyDonationsRes.body).toEqual({ status: "success", data: [] });

    const donationRes = await request(app)
      .post(`/api/admin/fundraising/campaigns/${campaignId}/donations`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        donor_name: "Ada Donor",
        donor_email: "ada@example.com",
        amount: 125,
        is_anonymous: false,
        message: "For the lab",
      });

    expect(donationRes.status).toBe(201);
    expect(donationRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        campaign_id: campaignId,
        donor_name: "Ada Donor",
        donor_email: "ada@example.com",
        amount: 125,
        is_anonymous: 0,
        message: "For the lab",
        school_id: SCHOOL,
      }),
    });

    const listAfterDonationRes = await request(app)
      .get("/api/admin/fundraising/campaigns")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listAfterDonationRes.body.data).toEqual([
      expect.objectContaining({
        id: campaignId,
        raised_amount: 125,
        donor_count: 1,
      }),
    ]);

    const deleteRes = await request(app)
      .delete(`/api/admin/fundraising/campaigns/${campaignId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: campaignId },
    });

    const readDeletedDonationsRes = await request(app)
      .get(`/api/admin/fundraising/campaigns/${campaignId}/donations`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readDeletedDonationsRes.status).toBe(404);
  });

  it("denies fundraising APIs to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/admin/fundraising/campaigns")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/admin/fundraising/campaigns")
          .set("Authorization", `Bearer ${token}`)
          .send({
            title: "Denied",
            goal_amount: 10,
            start_date: "2027-01-01",
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/admin/fundraising/campaigns")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get(
      "/api/admin/fundraising/campaigns",
    );
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid fundraising params, queries, bodies, and empty updates", async () => {
    const [unknownQueryRes, invalidStatusRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/admin/fundraising/campaigns?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/admin/fundraising/campaigns?status=paused")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .delete("/api/admin/fundraising/campaigns/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/admin/fundraising/campaigns/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/admin/fundraising/campaigns")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "x",
        goal_amount: -1,
        start_date: "not-a-date",
        status: "paused",
        unexpected: true,
      });

    expect(invalidCreateRes.status).toBe(400);

    const campaignRes = await request(app)
      .post("/api/admin/fundraising/campaigns")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Validation Base",
        goal_amount: 100,
        start_date: "2027-01-01",
      });
    const campaignId = String(campaignRes.body.data.id);

    const invalidDonationRes = await request(app)
      .post(`/api/admin/fundraising/campaigns/${campaignId}/donations`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        donor_name: "",
        amount: -1,
        donor_email: "bad-email",
        campaign_id: campaignId,
      });

    expect(invalidDonationRes.status).toBe(400);

    await request(app)
      .delete(`/api/admin/fundraising/campaigns/${campaignId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("keeps campaigns and donations school-scoped", async () => {
    const [foreignUpdateRes, foreignDeleteRes, foreignDonationsRes] =
      await Promise.all([
        request(app)
          .put(`/api/admin/fundraising/campaigns/${foreignCampaignId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ title: "Should not update" }),
        request(app)
          .delete(`/api/admin/fundraising/campaigns/${foreignCampaignId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post(`/api/admin/fundraising/campaigns/${foreignCampaignId}/donations`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ donor_name: "Denied", amount: 50 }),
      ]);

    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
    expect(foreignDonationsRes.status).toBe(404);
  });
});
