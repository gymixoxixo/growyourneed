import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import paymentsRouter from "../backend/routes/admin/payments";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-payments-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-payments-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-payments-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let studentId: string;
let otherSchoolStudentId: string;
let invoiceId: string;
let cancelledInvoiceId: string;
let foreignInvoiceId: string;
let foreignPaymentId: string;

function insertStudent(schoolId: string, name: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (id, name, email, grade, status, school_id)
     VALUES (?, ?, ?, ?, 'active', ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, "Grade 1", schoolId);
  return id;
}

function insertInvoice(params: {
  schoolId: string;
  student: string;
  amount: number;
  status?: "paid" | "pending" | "overdue" | "cancelled";
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id
     ) VALUES (?, ?, 'sent', ?, ?, ?, ?, ?)`,
  ).run(
    id,
    `INV-${id.slice(0, 8)}`,
    params.student,
    params.amount,
    params.status ?? "pending",
    "2027-06-01",
    params.schoolId,
  );
  return id;
}

describe("admin payment APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/admin/payments", router: paymentsRouter });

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

    studentId = insertStudent(SCHOOL, "Payment Student");
    otherSchoolStudentId = insertStudent(OTHER_SCHOOL, "Foreign Student");
    invoiceId = insertInvoice({ schoolId: SCHOOL, student: studentId, amount: 100 });
    cancelledInvoiceId = insertInvoice({
      schoolId: SCHOOL,
      student: studentId,
      amount: 40,
      status: "cancelled",
    });
    foreignInvoiceId = insertInvoice({
      schoolId: OTHER_SCHOOL,
      student: otherSchoolStudentId,
      amount: 50,
    });

    foreignPaymentId = uuidv4();
    db.prepare(
      `INSERT INTO payment_transactions (
        id, invoice_id, student_id, amount, currency, method, status,
        gateway_ref, processed_at, is_autopay, school_id
      ) VALUES (?, ?, ?, ?, 'USD', 'card', 'completed', ?, CURRENT_TIMESTAMP, 0, ?)`,
    ).run(
      foreignPaymentId,
      foreignInvoiceId,
      otherSchoolStudentId,
      50,
      "foreign-ref",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("payment_transactions", schoolId);
      cleanTable("invoices", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to list, summarize, record, and refund payments", async () => {
    const emptyListRes = await request(app)
      .get("/api/admin/payments")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const emptySummaryRes = await request(app)
      .get("/api/admin/payments/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptySummaryRes.status).toBe(200);
    expect(emptySummaryRes.body).toEqual({
      status: "success",
      data: {
        total_collected: 0,
        total_pending: 0,
        completed_count: 0,
        failed_count: 0,
        total_transactions: 0,
      },
    });

    const createRes = await request(app)
      .post("/api/admin/payments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        invoice_id: invoiceId,
        student_id: studentId,
        amount: 100,
        currency: "usd",
        method: "cash",
        gateway_ref: " receipt-100 ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        invoice_id: invoiceId,
        invoice_number: expect.any(String),
        student_id: studentId,
        student_name: "Payment Student",
        amount: 100,
        currency: "USD",
        method: "cash",
        status: "completed",
        gateway_ref: "receipt-100",
        school_id: SCHOOL,
      }),
    });
    const paymentId = String(createRes.body.data.id);

    const paidInvoice = db
      .prepare("SELECT status FROM invoices WHERE id = ? AND school_id = ?")
      .get(invoiceId, SCHOOL) as { status: string };
    expect(paidInvoice.status).toBe("paid");

    const filteredListRes = await request(app)
      .get("/api/admin/payments")
      .query({ status: "completed", method: "cash", student_id: studentId })
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredListRes.status).toBe(200);
    expect(filteredListRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: paymentId, method: "cash" })],
    });

    const summaryRes = await request(app)
      .get("/api/admin/payments/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toEqual({
      total_collected: 100,
      total_pending: 0,
      completed_count: 1,
      failed_count: 0,
      total_transactions: 1,
    });

    const refundRes = await request(app)
      .patch(`/api/admin/payments/${paymentId}/refund`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(refundRes.status).toBe(200);
    expect(refundRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: paymentId,
        status: "refunded",
        invoice_id: invoiceId,
      }),
    });

    const pendingInvoice = db
      .prepare("SELECT status FROM invoices WHERE id = ? AND school_id = ?")
      .get(invoiceId, SCHOOL) as { status: string };
    expect(pendingInvoice.status).toBe("pending");

    const repeatRefundRes = await request(app)
      .patch(`/api/admin/payments/${paymentId}/refund`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(repeatRefundRes.status).toBe(400);
  });

  it("denies payment APIs to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, summaryRes, createRes] = await Promise.all([
        request(app)
          .get("/api/admin/payments")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .get("/api/admin/payments/summary")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/admin/payments")
          .set("Authorization", `Bearer ${token}`)
          .send({
            invoice_id: invoiceId,
            student_id: studentId,
            amount: 10,
            method: "cash",
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(summaryRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/admin/payments")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/admin/payments");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid payment params, queries, and bodies", async () => {
    const [unknownQueryRes, invalidStatusRes, invalidMethodRes, invalidIdRes] =
      await Promise.all([
        request(app)
          .get("/api/admin/payments?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/admin/payments?status=paid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/admin/payments?method=wire")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .patch("/api/admin/payments/not-a-uuid/refund")
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidMethodRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);

    const invalidBodyRes = await request(app)
      .post("/api/admin/payments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        invoice_id: invoiceId,
        student_id: studentId,
        amount: -1,
        currency: "US1",
        method: "wire",
        unexpected: true,
      });

    expect(invalidBodyRes.status).toBe(400);
  });

  it("rejects cross-school students, cross-school invoices, and cancelled invoices", async () => {
    const crossStudentRes = await request(app)
      .post("/api/admin/payments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: otherSchoolStudentId,
        amount: 10,
        method: "cash",
      });

    expect(crossStudentRes.status).toBe(404);

    const crossInvoiceRes = await request(app)
      .post("/api/admin/payments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        invoice_id: foreignInvoiceId,
        student_id: studentId,
        amount: 10,
        method: "cash",
      });

    expect(crossInvoiceRes.status).toBe(404);

    const cancelledInvoiceRes = await request(app)
      .post("/api/admin/payments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        invoice_id: cancelledInvoiceId,
        student_id: studentId,
        amount: 10,
        method: "cash",
      });

    expect(cancelledInvoiceRes.status).toBe(400);

    const foreignRefundRes = await request(app)
      .patch(`/api/admin/payments/${foreignPaymentId}/refund`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(foreignRefundRes.status).toBe(404);
  });
});
