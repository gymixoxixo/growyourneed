import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import assetsRouter from "../backend/routes/assets";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-assets-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-assets-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-assets-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let assigneeId: string;
let foreignAssigneeId: string;
let foreignAssetId: string;

describe("admin assets APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/assets", router: assetsRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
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

    assigneeId = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `assignee@${EMAIL_DOMAIN}`,
      name: "Asset Teacher",
    }).id;
    foreignAssigneeId = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-assignee@${EMAIL_DOMAIN}`,
      name: "Foreign Teacher",
    }).id;

    foreignAssetId = uuidv4();
    db.prepare(
      `INSERT INTO assets (
         id, name, asset_tag, category, brand, model, serial_number,
         purchase_cost, condition, location, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignAssetId,
      "Foreign Laptop",
      "FOREIGN-001",
      "laptop",
      "Lenovo",
      "T14",
      "SN-F",
      750,
      "good",
      "Other campus",
      "available",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("assets", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage assets with exact envelopes and stats", async () => {
    const emptyListRes = await request(app)
      .get("/api/assets")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/assets")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Projector A",
        asset_tag: "PROJ-001",
        category: "projector",
        purchase_cost: 0,
        condition: "new",
        location: "Room 101",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        name: "Projector A",
        category: "projector",
        purchase_cost: 0,
        status: "available",
        school_id: SCHOOL,
      }),
    });

    const assetId = String(createRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/assets/${assetId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        asset_tag: "",
        purchase_cost: 0,
        condition: "good",
        notes: "Updated",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: assetId,
        asset_tag: null,
        purchase_cost: 0,
        condition: "good",
        notes: "Updated",
      }),
    );

    const assignRes = await request(app)
      .post(`/api/assets/${assetId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        assigned_to: assigneeId,
        assigned_to_name: "Asset Teacher",
        location: "",
      });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data).toEqual(
      expect.objectContaining({
        id: assetId,
        assigned_to: assigneeId,
        assigned_to_name: "Asset Teacher",
        location: null,
        status: "assigned",
      }),
    );

    const statsRes = await request(app)
      .get("/api/assets/stats/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        total: 1,
        assigned: 1,
        available: 0,
        maintenance: 0,
        retired: 0,
        lost: 0,
        total_value: 0,
        by_category: [{ category: "projector", count: 1 }],
      }),
    });
    expect(statsRes.body.data).not.toHaveProperty("total_assets");

    const unassignRes = await request(app)
      .post(`/api/assets/${assetId}/unassign`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(unassignRes.status).toBe(200);
    expect(unassignRes.body.data).toEqual(
      expect.objectContaining({
        id: assetId,
        assigned_to: null,
        assigned_to_name: null,
        status: "available",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/assets/${assetId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: assetId },
    });
  });

  it("denies asset reads and writes to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app).get("/api/assets").set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/assets")
          .set("Authorization", `Bearer ${token}`)
          .send({
            name: "Denied",
            category: "laptop",
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/assets")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid asset params, queries, bodies, and empty updates", async () => {
    const [unsupportedQueryRes, invalidStatusRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/assets?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/assets?status=checked-out")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/assets/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/assets/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unsupportedQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/assets")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Invalid category",
        category: "electronics",
      });

    expect(invalidCreateRes.status).toBe(400);

    const invalidStatsQueryRes = await request(app)
      .get("/api/assets/stats/summary?status=available")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidStatsQueryRes.status).toBe(400);
  });

  it("keeps asset records and assignees school-scoped", async () => {
    const createRes = await request(app)
      .post("/api/assets")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "School Laptop",
        category: "laptop",
      });
    const assetId = String(createRes.body.data.id);

    const [foreignReadRes, foreignAssignRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/assets/${foreignAssetId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post(`/api/assets/${assetId}/assign`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            assigned_to: foreignAssigneeId,
            assigned_to_name: "Foreign Teacher",
          }),
        request(app)
          .delete(`/api/assets/${foreignAssetId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignAssignRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);

    await request(app)
      .delete(`/api/assets/${assetId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });
});
