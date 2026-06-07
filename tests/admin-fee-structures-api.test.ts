import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import feeStructuresRouter from "../backend/routes/fee-structures";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-fee-structures-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-fee-structures-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-fee-structures-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignFeeId: string;

describe("admin fee structure APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/fee-structures", router: feeStructuresRouter });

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

    foreignFeeId = uuidv4();
    db.prepare(
      `INSERT INTO fee_structures (
        id, name, grade, amount, frequency, category, academic_year, status, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignFeeId,
      "Foreign tuition",
      "Grade 9",
      500,
      "monthly",
      "tuition",
      "2026-2027",
      "active",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("fee_structures", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage fee structures with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/fee-structures")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/fee-structures")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Grade 1 Tuition",
        grade: "Grade 1",
        amount: 0,
        frequency: "semester",
        category: "tuition",
        academic_year: "2026-2027",
        status: "active",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Grade 1 Tuition",
        grade: "Grade 1",
        amount: 0,
        frequency: "semester",
        category: "tuition",
        academic_year: "2026-2027",
        status: "active",
        school_id: SCHOOL,
      }),
    });
    const feeId = String(createRes.body.data.id);

    const filteredListRes = await request(app)
      .get("/api/fee-structures")
      .query({
        grade: "Grade 1",
        category: "tuition",
        academic_year: "2026-2027",
        status: "active",
      })
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredListRes.status).toBe(200);
    expect(filteredListRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: feeId, name: "Grade 1 Tuition" })],
    });

    const readRes = await request(app)
      .get(`/api/fee-structures/${feeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id: feeId, school_id: SCHOOL }),
    });

    const updateRes = await request(app)
      .put(`/api/fee-structures/${feeId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        grade: "",
        academic_year: "",
        amount: 25,
        status: "inactive",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: feeId,
        name: "Grade 1 Tuition",
        grade: null,
        amount: 25,
        academic_year: null,
        status: "inactive",
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/fee-structures/${feeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: feeId },
    });

    const readDeletedRes = await request(app)
      .get(`/api/fee-structures/${feeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readDeletedRes.status).toBe(404);
  });

  it("denies fee structure reads and writes to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/fee-structures")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/fee-structures")
          .set("Authorization", `Bearer ${token}`)
          .send({ name: "Denied fee", amount: 10 }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/fee-structures")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/fee-structures");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid fee structure params, queries, bodies, and empty updates", async () => {
    const [unknownQueryRes, invalidQueryRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/fee-structures?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/fee-structures?status=archived")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/fee-structures/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/fee-structures/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/fee-structures")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Bad fee",
        amount: -1,
        frequency: "weekly",
        category: "boarding",
        unexpected: true,
      });

    expect(invalidCreateRes.status).toBe(400);

    const validCreateRes = await request(app)
      .post("/api/fee-structures")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Validation base",
        amount: 30,
      });
    const feeId = String(validCreateRes.body.data.id);

    const invalidUpdateRes = await request(app)
      .put(`/api/fee-structures/${feeId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "paused" });

    expect(invalidUpdateRes.status).toBe(400);

    await request(app)
      .delete(`/api/fee-structures/${feeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("keeps fee structures school-scoped", async () => {
    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/fee-structures/${foreignFeeId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/fee-structures/${foreignFeeId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ name: "Should not update" }),
        request(app)
          .delete(`/api/fee-structures/${foreignFeeId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
