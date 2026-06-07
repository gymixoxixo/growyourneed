import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import reportsRouter from "../backend/routes/reports";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-reports-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-reports-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-reports-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminUserId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function insertInvoice(schoolId: string, status: string, amount: number) {
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, amount, status, school_id
     ) VALUES (?, ?, 'sent', ?, ?, ?)`,
  ).run(uuidv4(), `INV-${uuidv4().slice(0, 8)}`, amount, status, schoolId);
}

function insertPayroll(schoolId: string, userId: string, status: string, amount: number) {
  db.prepare(
    `INSERT INTO payroll (
       id, user_id, amount, status, pay_period, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(uuidv4(), userId, amount, status, "2026-06", schoolId);
}

function insertBudget(schoolId: string, department: string, allocated: number, spent: number) {
  db.prepare(
    `INSERT INTO budget (
       id, department, allocated, spent, fiscal_year, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(uuidv4(), department, allocated, spent, "2026", schoolId);
}

function insertCourse(schoolId: string, name: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id, name, code, credits, status, school_id
     ) VALUES (?, ?, ?, 1, 'active', ?)`,
  ).run(id, name, `COURSE-${id.slice(0, 8)}`, schoolId);
  return id;
}

function insertStudent(schoolId: string, name: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id
     ) VALUES (?, ?, ?, '10', 'active', ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, schoolId);
  return id;
}

function insertGrade(schoolId: string, studentId: string, courseId: string, grade: string) {
  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, school_id
     ) VALUES (?, ?, ?, ?, ?)`,
  ).run(uuidv4(), studentId, courseId, grade, schoolId);
}

function insertAttendance(schoolId: string, studentId: string, status: string) {
  db.prepare(
    `INSERT INTO attendance (
       id, student_id, date, status, school_id
     ) VALUES (?, ?, ?, ?, ?)`,
  ).run(uuidv4(), studentId, "2026-06-06", status, schoolId);
}

function insertAuditLog(
  schoolId: string,
  userId: string | null,
  action: string,
  createdAt: string,
) {
  db.prepare(
    `INSERT INTO audit_logs (
       id, user_id, action, entity_type, entity_id, details, ip_address, school_id, created_at
     ) VALUES (?, ?, ?, 'reports', ?, ?, ?, ?, ?)`,
  ).run(
    uuidv4(),
    userId,
    action,
    uuidv4(),
    `${action} details`,
    "127.0.0.1",
    schoolId,
    createdAt,
  );
}

describe("admin legacy reports APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/reports", router: reportsRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Report Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless-admin@${EMAIL_DOMAIN}`,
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
      is_super_admin: 1,
      email: `provider@${EMAIL_DOMAIN}`,
    }).token;

    insertInvoice(SCHOOL, "paid", 125);
    insertInvoice(SCHOOL, "pending", 75);
    insertInvoice(OTHER_SCHOOL, "paid", 999);
    insertPayroll(SCHOOL, adminUserId, "paid", 300);
    insertBudget(SCHOOL, "Operations", 1000, 250);
    insertBudget(OTHER_SCHOOL, "Foreign", 1000, 999);

    const courseId = insertCourse(SCHOOL, "Mathematics");
    const foreignCourseId = insertCourse(OTHER_SCHOOL, "Foreign Math");
    const studentId = insertStudent(SCHOOL, "Ada Reports");
    const foreignStudentId = insertStudent(OTHER_SCHOOL, "Foreign Reports");
    insertGrade(SCHOOL, studentId, courseId, "90");
    insertGrade(OTHER_SCHOOL, foreignStudentId, foreignCourseId, "10");
    insertAttendance(SCHOOL, studentId, "present");
    insertAttendance(SCHOOL, studentId, "absent");
    insertAttendance(OTHER_SCHOOL, foreignStudentId, "present");

    insertAuditLog(SCHOOL, adminUserId, "report.first", "2026-06-06T10:00:00.000Z");
    insertAuditLog(SCHOOL, adminUserId, "report.second", "2026-06-06T11:00:00.000Z");
    insertAuditLog(OTHER_SCHOOL, null, "report.foreign", "2026-06-06T12:00:00.000Z");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("audit_logs", schoolId);
      cleanTable("attendance", schoolId);
      cleanTable("grades", schoolId);
      cleanTable("students", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("budget", schoolId);
      cleanTable("payroll", schoolId);
      cleanTable("invoices", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns exact financial, academic, and audit-log envelopes for school admins", async () => {
    const financialRes = await request(app)
      .get("/api/reports/financial")
      .set(authHeader(adminToken));

    expect(financialRes.status).toBe(200);
    expect(financialRes.body).toEqual({
      status: "success",
      data: {
        invoices: [
          { status: "paid", count: 1, total: 125 },
          { status: "pending", count: 1, total: 75 },
        ],
        payroll: [{ status: "paid", count: 1, total: 300 }],
        budget: [{ department: "Operations", allocated: 1000, spent: 250 }],
      },
    });

    const academicRes = await request(app)
      .get("/api/reports/academic")
      .set(authHeader(adminToken));

    expect(academicRes.status).toBe(200);
    expect(academicRes.body).toEqual({
      status: "success",
      data: {
        grade_averages: [{ name: "Mathematics", avg_grade: 90, count: 1 }],
        attendance_rate: { rate: 50 },
      },
    });

    const logsRes = await request(app)
      .get("/api/reports?page=1&limit=1")
      .set(authHeader(adminToken));

    expect(logsRes.status).toBe(200);
    expect(logsRes.body).toEqual({
      status: "success",
      data: {
        total: 2,
        page: 1,
        limit: 1,
        data: [
          expect.objectContaining({
            action: "report.second",
            school_id: SCHOOL,
            user_name: "Report Admin",
            ip_address: "127.0.0.1",
          }),
        ],
      },
    });
  });

  it("denies legacy reports to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const financialRes = await request(app)
        .get("/api/reports/financial")
        .set(authHeader(token));
      const logsRes = await request(app)
        .get("/api/reports")
        .set(authHeader(token));

      expect(financialRes.status).toBe(403);
      expect(logsRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/reports/financial")
      .set(authHeader(schoollessAdminToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/reports/financial");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid report queries strictly", async () => {
    for (const path of [
      "/api/reports/financial?unexpected=1",
      "/api/reports/academic?unexpected=1",
      "/api/reports?unexpected=1",
      "/api/reports?page=0",
      "/api/reports?limit=101",
      "/api/reports?page=1.5",
    ]) {
      const res = await request(app).get(path).set(authHeader(adminToken));
      expect(res.status).toBe(400);
    }
  });
});
