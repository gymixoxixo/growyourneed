import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import invoicesRouter from "../backend/routes/invoices";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-invoices-school-${RUN_ID}`;
const OTHER_SCHOOL = `test-invoices-other-${RUN_ID}`;
const EMAIL_DOMAIN = `invoices-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let staffToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let studentId: string;
let otherStudentId: string;
let foreignInvoiceId: string;

describe("admin invoices API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/invoices", router: invoicesRouter });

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
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student-user@${EMAIL_DOMAIN}`,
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

    studentId = uuidv4();
    otherStudentId = uuidv4();
    foreignInvoiceId = uuidv4();

    db.prepare(
      "INSERT INTO students (id, name, email, grade, status, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      studentId,
      "Invoice Student",
      `student@${EMAIL_DOMAIN}`,
      "10",
      "active",
      SCHOOL,
    );
    db.prepare(
      "INSERT INTO students (id, name, email, grade, status, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      otherStudentId,
      "Foreign Student",
      `foreign-student@${EMAIL_DOMAIN}`,
      "10",
      "active",
      OTHER_SCHOOL,
    );
    db.prepare(
      `INSERT INTO invoices (
         id, invoice_number, type, student_id, vendor_name, amount, status,
         due_date, description, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignInvoiceId,
      "INV-2026-9999",
      "sent",
      otherStudentId,
      null,
      100,
      "pending",
      "2026-06-30",
      "Foreign invoice",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("audit_logs", schoolId);
      cleanTable("invoices", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, filter, update, and void invoices", async () => {
    const emptyListRes = await request(app)
      .get("/api/invoices")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({
      status: "success",
      data: [],
      pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
    });

    const sentRes = await request(app)
      .post("/api/invoices")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        type: "sent",
        student_id: studentId,
        amount: 500,
        due_date: "2026-06-30",
        description: "Tuition fee Q2",
        status: "pending",
      });

    expect(sentRes.status).toBe(201);
    expect(sentRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        invoice_number: expect.stringMatching(/^INV-\d{4}-\d{4}$/),
        type: "sent",
        student_id: studentId,
        student_name: "Invoice Student",
        amount: 500,
        status: "pending",
        school_id: SCHOOL,
      }),
    });

    const invoiceId = String(sentRes.body.data.id);
    const receivedRes = await request(app)
      .post("/api/invoices")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        type: "received",
        vendor_name: "Textbook Supplier Co.",
        amount: 1200,
        due_date: "2026-07-15",
        status: "pending",
      });

    expect(receivedRes.status).toBe(201);
    expect(receivedRes.body.data).toEqual(
      expect.objectContaining({
        type: "received",
        vendor_name: "Textbook Supplier Co.",
        student_id: null,
      }),
    );

    const paidRes = await request(app)
      .put(`/api/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "paid", description: "" });

    expect(paidRes.status).toBe(200);
    expect(paidRes.body.data).toEqual(
      expect.objectContaining({
        id: invoiceId,
        amount: 500,
        status: "paid",
        description: null,
      }),
    );

    const filterRes = await request(app)
      .get(`/api/invoices?type=sent&status=paid&student_id=${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filterRes.status).toBe(200);
    expect(filterRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: invoiceId, status: "paid" })],
      pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
    });

    const deleteRes = await request(app)
      .delete(`/api/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: { id: invoiceId } });

    const getDeletedRes = await request(app)
      .get(`/api/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getDeletedRes.status).toBe(404);
  });

  it("denies invoices to non-admin, schoolless admin, and unauthenticated users", async () => {
    for (const token of [
      teacherToken,
      staffToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/invoices")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/invoices")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/invoices");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid params, queries, bodies, and cross-school students", async () => {
    const cases = [
      request(app)
        .get("/api/invoices?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/invoices?status=draft")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/invoices/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "sent",
          amount: 500,
          due_date: "2026-06-30",
        }),
      request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "received",
          amount: 500,
          due_date: "2026-06-30",
        }),
      request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "sent",
          student_id: otherStudentId,
          amount: 500,
          due_date: "2026-06-30",
        }),
      request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "sent",
          student_id: studentId,
          amount: 500,
          due_date: "2026-02-31",
        }),
      request(app)
        .put(`/api/invoices/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          due_date: "not-a-date",
        }),
      request(app)
        .put(`/api/invoices/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
    ];

    const responses = await Promise.all(cases);
    expect(responses.map((res) => res.status)).toEqual([
      400,
      400,
      400,
      400,
      400,
      404,
      400,
      400,
      400,
    ]);
  });

  it("hides cross-school invoices", async () => {
    const getRes = await request(app)
      .get(`/api/invoices/${foreignInvoiceId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const updateRes = await request(app)
      .put(`/api/invoices/${foreignInvoiceId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "paid" });
    const deleteRes = await request(app)
      .delete(`/api/invoices/${foreignInvoiceId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getRes.status).toBe(404);
    expect(updateRes.status).toBe(404);
    expect(deleteRes.status).toBe(404);
  });
});
