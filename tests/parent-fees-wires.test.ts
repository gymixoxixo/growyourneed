import { readFileSync } from "fs";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentFeesRouter from "../backend/routes/parent/fees";
import {
  parentFeePaymentsListSchema,
  parentFeesListSchema,
} from "../backend/validations";
import {
  getParentFeeBalance,
  getParentPaymentRecordedAt,
  PARENT_FEE_PAYMENTS_QUERY_KEY,
  PARENT_FEES_QUERY_KEY,
  useParentFeePayments,
  useParentFees,
  type ParentFeePaymentsListResponse,
  type ParentFeesListResponse,
} from "../src/hooks/parent";
import type { ParentFee, ParentFeePayment } from "../shared/parent-fees";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-fees-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-fees-other-${RUN_ID}`;

let app: ReturnType<typeof buildApp>;

interface StudentSeed {
  schoolId: string;
  parentEmail: string;
  name: string;
}

interface InvoiceSeed {
  schoolId: string;
  studentId: string;
  invoiceNumber: string;
  amount: number;
  status?: ParentFee["status"];
  dueDate?: string;
  deleted?: boolean;
}

interface PaymentSeed {
  schoolId: string;
  studentId: string;
  invoiceId: string | null;
  amount: number;
  status?: ParentFeePayment["status"];
  processedAt?: string;
}

function cleanParentFeesTables() {
  db.prepare("DELETE FROM payment_transactions WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM invoices WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare(
    "DELETE FROM guardian_student_relationships WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM students WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM users WHERE school_id IN (?, ?) OR email LIKE ?").run(
    SCHOOL,
    OTHER_SCHOOL,
    `fees-%-${RUN_ID}@test.edu`,
  );
}

function seedStudent({ schoolId, parentEmail, name }: StudentSeed): string {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, ?, ?, 'Grade 6', 'active', 'Fees Parent', ?, ?)`,
  ).run(id, name, `${id}@student.test`, parentEmail, schoolId);

  return id;
}

function seedInvoice({
  schoolId,
  studentId,
  invoiceNumber,
  amount,
  status = "pending",
  dueDate = "2026-07-01",
  deleted = false,
}: InvoiceSeed): string {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO invoices (
       id,
       invoice_number,
       type,
       student_id,
       vendor_name,
       amount,
       status,
       due_date,
       description,
       school_id,
       deleted_at
     ) VALUES (?, ?, 'sent', ?, NULL, ?, ?, ?, 'Parent-visible fee', ?, ?)`,
  ).run(
    id,
    invoiceNumber,
    studentId,
    amount,
    status,
    dueDate,
    schoolId,
    deleted ? new Date().toISOString() : null,
  );

  return id;
}

function seedPayment({
  schoolId,
  studentId,
  invoiceId,
  amount,
  status = "completed",
  processedAt = "2026-06-07T10:00:00.000Z",
}: PaymentSeed): string {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO payment_transactions (
       id,
       invoice_id,
       student_id,
       amount,
       currency,
       method,
       status,
       gateway_ref,
       processed_at,
       is_autopay,
       school_id
     ) VALUES (?, ?, ?, ?, 'USD', 'card', ?, ?, ?, 0, ?)`,
  ).run(
    id,
    invoiceId,
    studentId,
    amount,
    status,
    `fees-gateway-${id}`,
    processedAt,
    schoolId,
  );

  return id;
}

describe("parent fees wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/parent/fees",
      router: parentFeesRouter,
    });
  });

  afterEach(() => {
    cleanParentFeesTables();
  });

  it("models parent fees and payments as shared success envelopes", () => {
    const fee: ParentFee = {
      id: "invoice-1",
      invoice_number: "INV-PARENT-001",
      type: "sent",
      student_id: "student-1",
      student_name: "Amina Student",
      vendor_name: null,
      amount: 250,
      status: "pending",
      due_date: "2026-07-01",
      description: "Term tuition",
      paid_amount: 100,
      balance_due: 150,
      payment_count: 1,
      last_payment_amount: 100,
      last_payment_currency: "USD",
      last_payment_method: "card",
      last_payment_status: "completed",
      last_payment_at: "2026-06-07T10:00:00.000Z",
      school_id: SCHOOL,
      created_at: "2026-06-01T00:00:00.000Z",
      updated_at: "2026-06-07T10:00:00.000Z",
    };
    const payment: ParentFeePayment = {
      id: "payment-1",
      invoice_id: fee.id,
      invoice_number: fee.invoice_number,
      student_id: "student-1",
      student_name: "Amina Student",
      amount: 100,
      currency: "USD",
      method: "card",
      status: "completed",
      gateway_ref: "txn-parent",
      processed_at: "2026-06-07T10:00:00.000Z",
      is_autopay: 0,
      school_id: SCHOOL,
      created_at: "2026-06-07T09:59:00.000Z",
    };
    const feesResponse: ParentFeesListResponse = {
      status: "success",
      data: [fee],
    };
    const paymentsResponse: ParentFeePaymentsListResponse = {
      status: "success",
      data: [payment],
    };

    expect(feesResponse.data[0].status).toBe("pending");
    expect(paymentsResponse.data[0].method).toBe("card");
    expect(getParentFeeBalance(fee)).toBe(150);
    expect(getParentPaymentRecordedAt(payment)).toBe(payment.processed_at);
    expect(PARENT_FEES_QUERY_KEY).toEqual(["parent-fees"]);
    expect(PARENT_FEE_PAYMENTS_QUERY_KEY).toEqual(["parent-fee-payments"]);
    expect(typeof useParentFees).toBe("function");
    expect(typeof useParentFeePayments).toBe("function");
  });

  it("rejects unsupported parent fee request inputs", () => {
    expect(
      parentFeesListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentFeesListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentFeePaymentsListSchema.safeParse({
        params: {},
        query: { invoice_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
  });

  it("lists fees and payments only for parent-linked children in the current school", async () => {
    cleanParentFeesTables();

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `fees-parent-${RUN_ID}@test.edu`,
      name: "Fees Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `fees-other-parent-${RUN_ID}@test.edu`,
      name: "Other Fees Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `fees-cross-parent-${RUN_ID}@test.edu`,
      name: "Cross Fees Parent",
    });
    const childId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Fees Student",
    });
    const otherChildId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: otherParent.email,
      name: "Other Fees Student",
    });
    const crossSchoolChildId = seedStudent({
      schoolId: OTHER_SCHOOL,
      parentEmail: crossSchoolParent.email,
      name: "Cross Fees Student",
    });

    const pendingInvoiceId = seedInvoice({
      schoolId: SCHOOL,
      studentId: childId,
      invoiceNumber: "INV-FEES-PENDING",
      amount: 250,
      dueDate: "2026-07-01",
    });
    const paidInvoiceId = seedInvoice({
      schoolId: SCHOOL,
      studentId: childId,
      invoiceNumber: "INV-FEES-PAID",
      amount: 125,
      status: "paid",
      dueDate: "2026-06-01",
    });
    seedPayment({
      schoolId: SCHOOL,
      studentId: childId,
      invoiceId: paidInvoiceId,
      amount: 125,
    });
    seedInvoice({
      schoolId: SCHOOL,
      studentId: childId,
      invoiceNumber: "INV-FEES-DELETED",
      amount: 999,
      deleted: true,
    });
    seedInvoice({
      schoolId: SCHOOL,
      studentId: otherChildId,
      invoiceNumber: "INV-FEES-OTHER-FAMILY",
      amount: 80,
    });
    seedPayment({
      schoolId: SCHOOL,
      studentId: otherChildId,
      invoiceId: null,
      amount: 80,
    });
    seedInvoice({
      schoolId: OTHER_SCHOOL,
      studentId: crossSchoolChildId,
      invoiceNumber: "INV-FEES-CROSS-SCHOOL",
      amount: 100,
    });

    const [feesRes, paymentsRes] = await Promise.all([
      request(app)
        .get("/api/parent/fees")
        .set("Authorization", `Bearer ${parent.token}`),
      request(app)
        .get("/api/parent/fees/payments")
        .set("Authorization", `Bearer ${parent.token}`),
    ]);

    expect(feesRes.status).toBe(200);
    const fees = feesRes.body.data as ParentFee[];
    expect(fees.map((fee) => fee.invoice_number)).toEqual([
      "INV-FEES-PAID",
      "INV-FEES-PENDING",
    ]);
    expect(fees.map((fee) => fee.id)).toContain(pendingInvoiceId);
    expect(fees.map((fee) => fee.invoice_number)).not.toContain(
      "INV-FEES-DELETED",
    );
    expect(fees.map((fee) => fee.invoice_number)).not.toContain(
      "INV-FEES-OTHER-FAMILY",
    );
    expect(fees.map((fee) => fee.invoice_number)).not.toContain(
      "INV-FEES-CROSS-SCHOOL",
    );
    expect(fees.find((fee) => fee.id === paidInvoiceId)).toEqual(
      expect.objectContaining({
        paid_amount: 125,
        balance_due: 0,
        payment_count: 1,
        last_payment_method: "card",
        last_payment_status: "completed",
      }),
    );

    expect(paymentsRes.status).toBe(200);
    const payments = paymentsRes.body.data as ParentFeePayment[];
    expect(payments).toHaveLength(1);
    expect(payments[0]).toEqual(
      expect.objectContaining({
        invoice_id: paidInvoiceId,
        student_id: childId,
        amount: 125,
        status: "completed",
      }),
    );
  });

  it("keeps parent fee routes parent-only and strictly validated", async () => {
    cleanParentFeesTables();

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `fees-guard-parent-${RUN_ID}@test.edu`,
      name: "Fees Guard Parent",
    });
    const schoollessParent = createTestUser({
      role: "parent",
      school_id: null,
      email: `fees-schoolless-parent-${RUN_ID}@test.edu`,
      name: "Schoolless Parent",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `fees-admin-${RUN_ID}@test.edu`,
      name: "Fees Admin",
    });

    const [adminRes, invalidFeesRes, invalidPaymentsRes, schoollessRes] =
      await Promise.all([
        request(app)
          .get("/api/parent/fees")
          .set("Authorization", `Bearer ${admin.token}`),
        request(app)
          .get("/api/parent/fees?student_id=not-allowed")
          .set("Authorization", `Bearer ${parent.token}`),
        request(app)
          .get("/api/parent/fees/payments?invoice_id=not-allowed")
          .set("Authorization", `Bearer ${parent.token}`),
        request(app)
          .get("/api/parent/fees")
          .set("Authorization", `Bearer ${schoollessParent.token}`),
      ]);

    expect(adminRes.status).toBe(403);
    expect(invalidFeesRes.status).toBe(400);
    expect(invalidPaymentsRes.status).toBe(400);
    expect(schoollessRes.status).toBe(403);
  });

  it("keeps route, hook, page, dashboard, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-fees.ts", "utf8");
    const route = readFileSync("backend/routes/parent/fees.ts", "utf8");
    const hook = readFileSync("src/hooks/parent/useParentFees.ts", "utf8");
    const page = readFileSync("src/pages/parent/Fees/index.tsx", "utf8");
    const dashboard = readFileSync(
      "src/pages/parent/Dashboard/index.tsx",
      "utf8",
    );
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentFee");
    expect(sharedContract).toContain("ParentFeesListResponse");
    expect(route).toContain("restrictTo(\"parent\")");
    expect(route).toContain("validate(parentFeesListSchema)");
    expect(route).toContain("validate(parentFeePaymentsListSchema)");
    expect(route).toContain("Response<ParentFeesListResponse>");
    expect(hook).toContain("ParentFeesListResponse");
    expect(hook).toContain("PARENT_FEES_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("getParentFeeBalance");
    expect(dashboard).toContain("getParentPaymentRecordedAt");
    expect(server).toContain('app.use("/api/parent/fees", parentFeesRouter)');
  });
});
