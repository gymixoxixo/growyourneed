import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import payrollRouter from "../backend/routes/payroll";
import {
  buildApp,
  cleanTable,
  cleanupSchoolWorkspace,
  createTestUser,
} from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-payroll-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-payroll-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-payroll-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let employeeId: string;
let foreignEmployeeId: string;
let foreignPayrollId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function payrollPayload(
  overrides: Partial<{
    user_id: string;
    amount: number;
    status: "paid" | "pending" | "cancelled";
    pay_period: string;
    pay_date: string;
    deductions: number;
  }> = {},
) {
  return {
    user_id: employeeId,
    amount: 2500,
    status: "pending" as const,
    pay_period: "2026-06",
    pay_date: "",
    deductions: 250,
    ...overrides,
  };
}

function insertPayroll(params: {
  id: string;
  userId: string;
  schoolId: string;
  amount?: number;
  status?: "paid" | "pending" | "cancelled";
}) {
  const amount = params.amount ?? 1000;
  const deductions = 100;
  db.prepare(
    `INSERT INTO payroll (
       id, user_id, amount, status, pay_period, pay_date, deductions,
       net_amount, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    params.userId,
    amount,
    params.status ?? "pending",
    "2026-05",
    null,
    deductions,
    amount - deductions,
    params.schoolId,
  );
}

describe("admin payroll APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/payroll", router: payrollRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Payroll Admin",
    }).token;

    const employee = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `employee@${EMAIL_DOMAIN}`,
      name: "Payroll Employee",
    });
    employeeId = employee.id;
    teacherToken = employee.token;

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
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;

    const foreignEmployee = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-employee@${EMAIL_DOMAIN}`,
      name: "Foreign Employee",
    });
    foreignEmployeeId = foreignEmployee.id;
    foreignPayrollId = uuidv4();
    insertPayroll({
      id: foreignPayrollId,
      userId: foreignEmployeeId,
      schoolId: OTHER_SCHOOL,
    });
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("payroll", schoolId);
      cleanupSchoolWorkspace(schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, filter, read, update, and delete payroll records", async () => {
    const emptyRes = await request(app)
      .get("/api/payroll")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({
      status: "success",
      data: [],
      pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
    });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/payroll")
      .set(authHeader(adminToken))
      .send(payrollPayload());

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        user_id: employeeId,
        employee_name: "Payroll Employee",
        employee_email: `employee@${EMAIL_DOMAIN}`,
        amount: 2500,
        deductions: 250,
        net_amount: 2250,
        pay_date: null,
        status: "pending",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/payroll?status=pending&search=Payroll%20Employee&page=1&limit=5")
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id })],
      pagination: { page: 1, limit: 5, total: 1, totalPages: 1 },
    });

    const getRes = await request(app)
      .get(`/api/payroll/${id}`)
      .set(authHeader(adminToken));
    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(
      expect.objectContaining({ id, employee_name: "Payroll Employee" }),
    );

    const updateRes = await request(app)
      .put(`/api/payroll/${id}`)
      .set(authHeader(adminToken))
      .send(
        payrollPayload({
          amount: 3000,
          deductions: 300,
          status: "paid",
          pay_date: "2026-06-30",
        }),
      );

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id,
        amount: 3000,
        deductions: 300,
        net_amount: 2700,
        status: "paid",
        pay_date: "2026-06-30",
      }),
    });

    const partialUpdateRes = await request(app)
      .put(`/api/payroll/${id}`)
      .set(authHeader(adminToken))
      .send({
        status: "cancelled",
      });

    expect(partialUpdateRes.status).toBe(200);
    expect(partialUpdateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id,
        user_id: employeeId,
        amount: 3000,
        deductions: 300,
        net_amount: 2700,
        pay_period: "2026-06",
        pay_date: "2026-06-30",
        status: "cancelled",
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/payroll/${id}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: { id } });

    const getDeletedRes = await request(app)
      .get(`/api/payroll/${id}`)
      .set(authHeader(adminToken));
    expect(getDeletedRes.status).toBe(404);
  });

  it("allows only school admins and denies schoolless admins", async () => {
    for (const token of [teacherToken, studentToken, parentToken, providerToken]) {
      const res = await request(app)
        .get("/api/payroll")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/payroll")
      .set(authHeader(schoollessAdminToken));
    expect(schoollessRes.status).toBe(403);
  });

  it("rejects cross-school payroll users and cross-school records", async () => {
    const crossUserCreateRes = await request(app)
      .post("/api/payroll")
      .set(authHeader(adminToken))
      .send(payrollPayload({ user_id: foreignEmployeeId }));
    expect(crossUserCreateRes.status).toBe(404);

    for (const [method, path, body] of [
      ["get", `/api/payroll/${foreignPayrollId}`, undefined],
      ["put", `/api/payroll/${foreignPayrollId}`, payrollPayload()],
      ["delete", `/api/payroll/${foreignPayrollId}`, undefined],
    ] as const) {
      const res = body
        ? await request(app)[method](path).set(authHeader(adminToken)).send(body)
        : await request(app)[method](path).set(authHeader(adminToken));
      expect(res.status).toBe(404);
    }
  });

  it("rejects invalid payroll params, queries, and bodies", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/payroll?unexpected=1")
      .set(authHeader(adminToken));
    expect(invalidQueryRes.status).toBe(400);

    const invalidStatusQueryRes = await request(app)
      .get("/api/payroll?status=active")
      .set(authHeader(adminToken));
    expect(invalidStatusQueryRes.status).toBe(400);

    const invalidPageRes = await request(app)
      .get("/api/payroll?page=0")
      .set(authHeader(adminToken));
    expect(invalidPageRes.status).toBe(400);

    const invalidIdRes = await request(app)
      .get("/api/payroll/not-a-uuid")
      .set(authHeader(adminToken));
    expect(invalidIdRes.status).toBe(400);

    const invalidBodyRes = await request(app)
      .post("/api/payroll")
      .set(authHeader(adminToken))
      .send({
        ...payrollPayload({ amount: -1 }),
        employee_name: "Unsupported",
      });
    expect(invalidBodyRes.status).toBe(400);

    const invalidCreateDateRes = await request(app)
      .post("/api/payroll")
      .set(authHeader(adminToken))
      .send(payrollPayload({ pay_date: "2026-02-31" }));
    expect(invalidCreateDateRes.status).toBe(400);

    const emptyUpdateRes = await request(app)
      .put(`/api/payroll/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const invalidUpdateDateRes = await request(app)
      .put(`/api/payroll/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({ pay_date: "2026-06-31" });
    expect(invalidUpdateDateRes.status).toBe(400);
  });
});
