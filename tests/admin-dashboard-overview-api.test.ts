import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import overviewRouter from "../backend/routes/overview";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-dashboard-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-dashboard-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-dashboard-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let individualToken: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedDashboardRows(): void {
  const studentOne = uuidv4();
  const studentTwo = uuidv4();
  const foreignStudent = uuidv4();
  const courseId = uuidv4();
  const foreignCourseId = uuidv4();

  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id, created_at
     ) VALUES (?, ?, ?, ?, 'active', ?, datetime('now'))`,
  ).run(
    studentOne,
    "Dashboard Student One",
    `student-one@${EMAIL_DOMAIN}`,
    "10",
    SCHOOL,
  );
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id, created_at
     ) VALUES (?, ?, ?, ?, 'active', ?, datetime('now'))`,
  ).run(
    studentTwo,
    "Dashboard Student Two",
    `student-two@${EMAIL_DOMAIN}`,
    "11",
    SCHOOL,
  );
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id, created_at
     ) VALUES (?, ?, ?, ?, 'active', ?, datetime('now'))`,
  ).run(
    foreignStudent,
    "Foreign Dashboard Student",
    `foreign-student@${EMAIL_DOMAIN}`,
    "9",
    OTHER_SCHOOL,
  );

  db.prepare(
    `INSERT INTO courses (
       id, name, code, credits, status, school_id
     ) VALUES (?, ?, ?, 3, 'active', ?)`,
  ).run(courseId, "Dashboard Algebra", `DASH-${RUN_ID}`, SCHOOL);
  db.prepare(
    `INSERT INTO courses (
       id, name, code, credits, status, school_id
     ) VALUES (?, ?, ?, 3, 'active', ?)`,
  ).run(
    foreignCourseId,
    "Foreign Dashboard Course",
    `DASH-F-${RUN_ID}`,
    OTHER_SCHOOL,
  );

  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, amount, status, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, ?, ?, datetime('now'))`,
  ).run(uuidv4(), `DASH-PAID-${RUN_ID}`, 300, "paid", SCHOOL);
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, amount, status, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, ?, ?, datetime('now'))`,
  ).run(uuidv4(), `DASH-PENDING-${RUN_ID}`, 100, "pending", SCHOOL);
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, amount, status, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, ?, ?, datetime('now'))`,
  ).run(uuidv4(), `DASH-FOREIGN-${RUN_ID}`, 999, "paid", OTHER_SCHOOL);

  db.prepare(
    `INSERT INTO audit_logs (
       id, user_id, action, entity_type, entity_id, details, school_id, created_at
     ) VALUES (?, ?, ?, 'dashboard', ?, ?, ?, datetime('now', '-1 minute'))`,
  ).run(
    uuidv4(),
    null,
    "dashboard.previous",
    "previous",
    "Previous dashboard activity",
    SCHOOL,
  );
  db.prepare(
    `INSERT INTO audit_logs (
       id, user_id, action, entity_type, entity_id, details, school_id, created_at
     ) VALUES (?, ?, ?, 'dashboard', ?, ?, ?, datetime('now'))`,
  ).run(
    uuidv4(),
    null,
    "dashboard.current",
    "current",
    "Current dashboard activity",
    SCHOOL,
  );
  db.prepare(
    `INSERT INTO audit_logs (
       id, user_id, action, entity_type, entity_id, details, school_id, created_at
     ) VALUES (?, ?, ?, 'dashboard', ?, ?, ?, datetime('now'))`,
  ).run(
    uuidv4(),
    null,
    "dashboard.foreign",
    "foreign",
    "Foreign dashboard activity",
    OTHER_SCHOOL,
  );
}

describe("admin dashboard overview API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/overview", router: overviewRouter });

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
    individualToken = createTestUser({
      role: "individual",
      school_id: null,
      individual_account_id: `individual-dashboard-${RUN_ID}`,
      email: `individual@${EMAIL_DOMAIN}`,
    }).token;

    seedDashboardRows();
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("audit_logs", schoolId);
      cleanTable("invoices", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns the school-scoped dashboard overview through the success envelope", async () => {
    const res = await request(app)
      .get("/api/overview")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        active_users: 5,
        total_students: 2,
        total_courses: 1,
        revenue: 300,
        pending_revenue: 100,
        system_status: "Optimal",
        user_growth: 100,
        revenue_growth: 100,
        student_trend: "Growing",
      }),
    });
    expect(res.body.data.recent_activity).toHaveLength(2);
    expect(res.body.data.recent_activity[0]).toEqual(
      expect.objectContaining({
        action: "dashboard.current",
        school_id: SCHOOL,
      }),
    );
    expect(
      res.body.data.recent_activity.some(
        (activity: { action: string }) => activity.action === "dashboard.foreign",
      ),
    ).toBe(false);
    expect(res.body).not.toHaveProperty("results");
  });

  it("denies non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
      individualToken,
    ]) {
      const res = await request(app)
        .get("/api/overview")
        .set(authHeader(token));

      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/overview")
      .set(authHeader(adminNoSchoolToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe("School context is required");
  });

  it("rejects unsupported query params", async () => {
    const res = await request(app)
      .get("/api/overview?period=month")
      .set(authHeader(adminToken));

    expect(res.status).toBe(400);
  });
});
