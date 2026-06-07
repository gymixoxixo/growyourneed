import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import standardsConfigRouter from "../backend/routes/admin/standards-config";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-standards-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-standards-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-standards-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let otherAdminToken: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignConfigId: string;

function seedConfig(overrides: {
  id?: string;
  name?: string;
  school_id?: string;
  is_default?: number;
}) {
  const id = overrides.id ?? uuidv4();
  db.prepare(
    `INSERT INTO grading_standards_config (
       id,
       name,
       levels_json,
       description,
       is_default,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    overrides.name ?? "Seeded Scale",
    JSON.stringify([
      {
        label: "Seed",
        min_score: 0,
        max_score: 100,
        color: "#111827",
      },
    ]),
    "Seeded description",
    overrides.is_default ?? 0,
    overrides.school_id ?? SCHOOL,
  );
  return id;
}

describe("admin standards config APIs", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/admin/standards-config",
      router: standardsConfigRouter,
    });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    otherAdminToken = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `other-admin@${EMAIL_DOMAIN}`,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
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

    foreignConfigId = seedConfig({
      school_id: OTHER_SCHOOL,
      name: "Foreign Scale",
      is_default: 1,
    });
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("grading_standards_config", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, update, and delete grading standards with exact envelopes", async () => {
    const initialListRes = await request(app)
      .get("/api/admin/standards-config")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(initialListRes.status).toBe(200);
    expect(initialListRes.body).toEqual({ status: "success", data: [] });
    expect(initialListRes.body).not.toHaveProperty("results");

    const firstCreateRes = await request(app)
      .post("/api/admin/standards-config")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: " Primary Scale ",
        description: " Primary grading scale ",
        is_default: true,
        levels: [
          {
            label: " Excellent ",
            min_score: 90,
            max_score: 100,
            color: " #16a34a ",
          },
          {
            label: "Needs Support",
            min_score: 0,
            max_score: 89,
          },
        ],
      });

    expect(firstCreateRes.status).toBe(201);
    expect(firstCreateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        name: "Primary Scale",
        description: "Primary grading scale",
        is_default: 1,
        school_id: SCHOOL,
      }),
    });
    expect(JSON.parse(String(firstCreateRes.body.data.levels_json))).toEqual([
      {
        label: "Excellent",
        min_score: 90,
        max_score: 100,
        color: "#16a34a",
      },
      {
        label: "Needs Support",
        min_score: 0,
        max_score: 89,
      },
    ]);

    const firstId = String(firstCreateRes.body.data.id);
    const secondCreateRes = await request(app)
      .post("/api/admin/standards-config")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Secondary Scale",
        is_default: true,
        levels: [
          {
            label: "Pass",
            min_score: 50,
            max_score: 100,
          },
          {
            label: "Review",
            min_score: 0,
            max_score: 49,
          },
        ],
      });

    expect(secondCreateRes.status).toBe(201);
    const secondId = String(secondCreateRes.body.data.id);

    const listAfterSecondDefaultRes = await request(app)
      .get("/api/admin/standards-config")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listAfterSecondDefaultRes.status).toBe(200);
    const listedConfigs = listAfterSecondDefaultRes.body.data as Array<{
      id: string;
      is_default: number;
    }>;
    expect(listedConfigs).toHaveLength(2);
    expect(listedConfigs.find((config) => config.id === firstId)?.is_default).toBe(0);
    expect(listedConfigs.find((config) => config.id === secondId)?.is_default).toBe(1);

    const updateFirstRes = await request(app)
      .put(`/api/admin/standards-config/${firstId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        description: "",
        is_default: true,
        levels: [
          {
            label: "A",
            min_score: 90,
            max_score: 100,
          },
        ],
      });

    expect(updateFirstRes.status).toBe(200);
    expect(updateFirstRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: firstId,
        description: null,
        is_default: 1,
      }),
    });

    const listAfterUpdateRes = await request(app)
      .get("/api/admin/standards-config")
      .set("Authorization", `Bearer ${adminToken}`);
    const configsAfterUpdate = listAfterUpdateRes.body.data as Array<{
      id: string;
      is_default: number;
    }>;
    expect(configsAfterUpdate.find((config) => config.id === firstId)?.is_default).toBe(1);
    expect(configsAfterUpdate.find((config) => config.id === secondId)?.is_default).toBe(0);

    const deleteRes = await request(app)
      .delete(`/api/admin/standards-config/${secondId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: secondId },
    });
  });

  it("denies standards config access to non-admin roles, providers, anonymous users, and schoolless admins", async () => {
    const deniedTokens = [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ];

    for (const token of deniedTokens) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/admin/standards-config")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/admin/standards-config")
          .set("Authorization", `Bearer ${token}`)
          .send({
            name: "Denied Scale",
            levels: [
              {
                label: "Denied",
                min_score: 0,
                max_score: 100,
              },
            ],
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const anonymousRes = await request(app).get("/api/admin/standards-config");
    expect(anonymousRes.status).toBe(401);

    const [schoollessListRes, schoollessCreateRes] = await Promise.all([
      request(app)
        .get("/api/admin/standards-config")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`),
      request(app)
        .post("/api/admin/standards-config")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`)
        .send({
          name: "Schoolless Scale",
          levels: [
            {
              label: "Schoolless",
              min_score: 0,
              max_score: 100,
            },
          ],
        }),
    ]);

    expect(schoollessListRes.status).toBe(403);
    expect(schoollessListRes.body.message).toContain(
      "School-scoped standards config access required",
    );
    expect(schoollessCreateRes.status).toBe(403);
  });

  it("keeps standards configs school-scoped across list, update, and delete", async () => {
    const ownConfigId = seedConfig({
      name: "Own School Scope Scale",
      school_id: SCHOOL,
    });

    const listRes = await request(app)
      .get("/api/admin/standards-config")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    const listedIds = (listRes.body.data as Array<{ id: string }>).map(
      (config) => config.id,
    );
    expect(listedIds).toContain(ownConfigId);
    expect(listedIds).not.toContain(foreignConfigId);

    const [crossUpdateRes, crossDeleteRes] = await Promise.all([
      request(app)
        .put(`/api/admin/standards-config/${foreignConfigId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Cross School Edit" }),
      request(app)
        .delete(`/api/admin/standards-config/${ownConfigId}`)
        .set("Authorization", `Bearer ${otherAdminToken}`),
    ]);

    expect(crossUpdateRes.status).toBe(404);
    expect(crossDeleteRes.status).toBe(404);
  });

  it("rejects invalid query params, UUID params, bodies, level shapes, and empty updates", async () => {
    const validConfigId = seedConfig({ name: "Validation Scale" });
    const responses = await Promise.all([
      request(app)
        .get("/api/admin/standards-config?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put("/api/admin/standards-config/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Bad Param" }),
      request(app)
        .delete("/api/admin/standards-config/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/admin/standards-config/${validConfigId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post("/api/admin/standards-config")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Unknown Field",
          extra: true,
          levels: [
            {
              label: "A",
              min_score: 90,
              max_score: 100,
            },
          ],
        }),
      request(app)
        .post("/api/admin/standards-config")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Camel Case Drift",
          levels: [
            {
              label: "A",
              minScore: 90,
              maxScore: 100,
            },
          ],
        }),
      request(app)
        .post("/api/admin/standards-config")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Bad Score Range",
          levels: [
            {
              label: "A",
              min_score: 100,
              max_score: 90,
            },
          ],
        }),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(400);
    }
  });
});
