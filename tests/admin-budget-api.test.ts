import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import budgetRouter from "../backend/routes/budget";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-budget-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-budget-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-budget-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignBudgetId: string;

describe("admin budget API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/budget", router: budgetRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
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

    foreignBudgetId = uuidv4();
    db.prepare(
      `INSERT INTO budget (
         id, department, category, allocated, spent, fiscal_year, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignBudgetId,
      "Foreign Operations",
      "Facilities",
      1000,
      100,
      "2026",
      "active",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    cleanTable("budget", SCHOOL);
    cleanTable("budget", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage budget records with strict envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/budget")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/budget")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        department: "Operations",
        category: "",
        allocated: 500,
        spent: 0,
        fiscal_year: "2026",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        department: "Operations",
        category: null,
        allocated: 500,
        spent: 0,
        fiscal_year: "2026",
        status: "active",
        school_id: SCHOOL,
      }),
    });

    const budgetId = String(createRes.body.data.id);
    const getRes = await request(app)
      .get(`/api/budget/${budgetId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id: budgetId, school_id: SCHOOL }),
    });

    const updateRes = await request(app)
      .put(`/api/budget/${budgetId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        allocated: 0,
        spent: 0,
        category: "",
        fiscal_year: "2027",
        status: "frozen",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: budgetId,
        department: "Operations",
        category: null,
        allocated: 0,
        spent: 0,
        fiscal_year: "2027",
        status: "frozen",
        school_id: SCHOOL,
      }),
    });

    const filteredRes = await request(app)
      .get("/api/budget?department=Operations&fiscal_year=2027&status=frozen")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: budgetId,
          department: "Operations",
          fiscal_year: "2027",
          status: "frozen",
        }),
      ],
    });

    const deleteRes = await request(app)
      .delete(`/api/budget/${budgetId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: budgetId },
    });
  });

  it("denies budget access to non-admin school and provider roles", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/budget")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noTokenRes = await request(app).get("/api/budget");
    expect(noTokenRes.status).toBe(401);
  });

  it("denies schoolless admins with a clear school-scoped error", async () => {
    const readRes = await request(app)
      .get("/api/budget")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(readRes.status).toBe(403);
    expect(readRes.body.message).toContain("School-scoped admin access required");

    const createRes = await request(app)
      .post("/api/budget")
      .set("Authorization", `Bearer ${schoollessAdminToken}`)
      .send({
        department: "Operations",
        allocated: 10,
        fiscal_year: "2026",
      });

    expect(createRes.status).toBe(403);
  });

  it("rejects invalid budget params, queries, and bodies", async () => {
    const cases = [
      request(app)
        .get("/api/budget?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/budget?status=pending")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/budget/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/budget")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          department: "Operations",
          allocated: 10,
          fiscal_year: "2026",
          unexpected: true,
        }),
      request(app)
        .post("/api/budget")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          department: "Operations",
          allocated: -1,
          fiscal_year: "2026",
        }),
      request(app)
        .post("/api/budget")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          department: "Operations",
          allocated: 10,
          fiscal_year: "2026",
          status: "pending",
        }),
      request(app)
        .put(`/api/budget/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
    ];

    const responses = await Promise.all(cases);
    for (const res of responses) {
      expect(res.status).toBe(400);
    }
  });

  it("hides cross-school budget records for get, update, and delete", async () => {
    const getRes = await request(app)
      .get(`/api/budget/${foreignBudgetId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const updateRes = await request(app)
      .put(`/api/budget/${foreignBudgetId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ spent: 200 });
    const deleteRes = await request(app)
      .delete(`/api/budget/${foreignBudgetId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getRes.status).toBe(404);
    expect(updateRes.status).toBe(404);
    expect(deleteRes.status).toBe(404);
  });
});
