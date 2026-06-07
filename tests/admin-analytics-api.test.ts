import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import analyticsRouter from "../backend/routes/analytics";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-analytics-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-analytics-other-${RUN_ID}`;
const INDIVIDUAL_ACCOUNT = `test-admin-analytics-individual-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-analytics-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let staffToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let individualToken: string;
let teacherId: string;
let otherTeacherId: string;
let staffId: string;
let studentOneId: string;
let studentTwoId: string;
let courseId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function insertStudent(id: string, schoolId: string, name: string, grade: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id, created_at
     ) VALUES (?, ?, ?, ?, 'active', ?, datetime('now'))`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, grade, schoolId);
}

function insertCourse(
  id: string,
  schoolId: string,
  ownerTeacherId: string,
  name: string,
  code: string,
) {
  db.prepare(
    `INSERT INTO courses (
       id, name, code, teacher_id, description, credits, status, school_id
     ) VALUES (?, ?, ?, ?, NULL, 3, 'active', ?)`,
  ).run(id, name, code, ownerTeacherId, schoolId);
}

function seedAnalyticsRows() {
  studentOneId = uuidv4();
  studentTwoId = uuidv4();
  const foreignStudentId = uuidv4();
  courseId = uuidv4();
  const foreignCourseId = uuidv4();

  insertStudent(studentOneId, SCHOOL, "Analytics Student One", "10");
  insertStudent(studentTwoId, SCHOOL, "Analytics Student Two", "11");
  insertStudent(foreignStudentId, OTHER_SCHOOL, "Foreign Student", "12");

  insertCourse(
    courseId,
    SCHOOL,
    teacherId,
    "Analytics Algebra",
    `ANA-${RUN_ID}`,
  );
  insertCourse(
    foreignCourseId,
    OTHER_SCHOOL,
    otherTeacherId,
    "Foreign Analytics Course",
    `ANF-${RUN_ID}`,
  );

  for (const studentId of [studentOneId, studentTwoId]) {
    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, date('now'), 'active', ?)`,
    ).run(uuidv4(), studentId, courseId, SCHOOL);
  }
  db.prepare(
    `INSERT INTO enrollments (
       id, student_id, course_id, enrollment_date, status, school_id
     ) VALUES (?, ?, ?, date('now'), 'active', ?)`,
  ).run(uuidv4(), foreignStudentId, foreignCourseId, OTHER_SCHOOL);

  const attendanceRows = [
    [studentOneId, "present", "-2 days"],
    [studentOneId, "absent", "-1 days"],
    [studentTwoId, "present", "-1 days"],
  ] as const;
  for (const [studentId, status, offset] of attendanceRows) {
    db.prepare(
      `INSERT INTO attendance (
         id, student_id, date, status, school_id
       ) VALUES (?, ?, date('now', ?), ?, ?)`,
    ).run(uuidv4(), studentId, offset, status, SCHOOL);
  }
  db.prepare(
    `INSERT INTO attendance (
       id, student_id, date, status, school_id
     ) VALUES (?, ?, date('now', '-1 days'), 'absent', ?)`,
  ).run(uuidv4(), foreignStudentId, OTHER_SCHOOL);

  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, score, semester, school_id
     ) VALUES (?, ?, ?, 'A', 90, 'Term 1', ?)`,
  ).run(uuidv4(), studentOneId, courseId, SCHOOL);
  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, score, semester, school_id
     ) VALUES (?, ?, ?, 'F', 50, 'Term 1', ?)`,
  ).run(uuidv4(), studentTwoId, courseId, SCHOOL);
  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, score, semester, school_id
     ) VALUES (?, ?, ?, 'F', 20, 'Term 1', ?)`,
  ).run(uuidv4(), foreignStudentId, foreignCourseId, OTHER_SCHOOL);

  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, 200, 'paid', date('now'), ?, datetime('now'))`,
  ).run(uuidv4(), `ANA-PAID-${RUN_ID}`, studentOneId, SCHOOL);
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, 100, 'pending', date('now', '+7 days'), ?, datetime('now'))`,
  ).run(uuidv4(), `ANA-PENDING-${RUN_ID}`, studentOneId, SCHOOL);
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, 50, 'overdue', date('now', '-7 days'), ?, datetime('now'))`,
  ).run(uuidv4(), `ANA-OVERDUE-${RUN_ID}`, studentTwoId, SCHOOL);
  db.prepare(
    `INSERT INTO invoices (
       id, invoice_number, type, student_id, amount, status, due_date, school_id, created_at
     ) VALUES (?, ?, 'sent', ?, 999, 'paid', date('now'), ?, datetime('now'))`,
  ).run(uuidv4(), `ANA-FOREIGN-${RUN_ID}`, foreignStudentId, OTHER_SCHOOL);

  const submittedAssignmentId = uuidv4();
  const overdueAssignmentId = uuidv4();
  const pendingAssignmentId = uuidv4();
  for (const [id, title, dueDate] of [
    [submittedAssignmentId, "Submitted assignment", "+2 days"],
    [overdueAssignmentId, "Overdue assignment", "-2 days"],
    [pendingAssignmentId, "Pending assignment", "+5 days"],
  ] as const) {
    db.prepare(
      `INSERT INTO assignments (
         id, course_id, title, max_score, due_date, status, school_id
       ) VALUES (?, ?, ?, 100, date('now', ?), 'active', ?)`,
    ).run(id, courseId, title, dueDate, SCHOOL);
  }
  db.prepare(
    `INSERT INTO submissions (
       id, assignment_id, student_id, status, score, school_id
     ) VALUES (?, ?, ?, 'graded', 88, ?)`,
  ).run(uuidv4(), submittedAssignmentId, studentOneId, SCHOOL);
  db.prepare(
    `INSERT INTO assignments (
       id, course_id, title, max_score, due_date, status, school_id
     ) VALUES (?, ?, 'Foreign assignment', 100, date('now'), 'active', ?)`,
  ).run(uuidv4(), foreignCourseId, OTHER_SCHOOL);

  db.prepare(
    `INSERT INTO classes (
       id, course_id, room, schedule, capacity, school_id
     ) VALUES (?, ?, '101', 'MWF', 30, ?)`,
  ).run(uuidv4(), courseId, SCHOOL);
  db.prepare(
    `INSERT INTO classes (
       id, course_id, room, schedule, capacity, school_id
     ) VALUES (?, ?, '201', 'TR', 30, ?)`,
  ).run(uuidv4(), foreignCourseId, OTHER_SCHOOL);

  db.prepare(
    `INSERT INTO leave_requests (
       id, user_id, type, start_date, end_date, status, reason, school_id, created_at
     ) VALUES (?, ?, 'sick', date('now'), date('now'), 'approved', 'Illness', ?, datetime('now'))`,
  ).run(uuidv4(), teacherId, SCHOOL);
  db.prepare(
    `INSERT INTO leave_requests (
       id, user_id, type, start_date, end_date, status, reason, school_id, created_at
     ) VALUES (?, ?, 'vacation', date('now'), date('now'), 'pending', 'Travel', ?, datetime('now'))`,
  ).run(uuidv4(), staffId, SCHOOL);
  db.prepare(
    `INSERT INTO payroll (
       id, user_id, amount, status, pay_period, pay_date, school_id
     ) VALUES (?, ?, 5000, 'paid', '2026-06', date('now'), ?)`,
  ).run(uuidv4(), teacherId, SCHOOL);
  db.prepare(
    `INSERT INTO recruitment (
       id, job_title, department, status, school_id
     ) VALUES (?, 'Math Teacher', 'Academics', 'open', ?)`,
  ).run(uuidv4(), SCHOOL);
  db.prepare(
    `INSERT INTO recruitment (
       id, job_title, department, status, school_id
     ) VALUES (?, 'Counselor', 'Student Support', 'closed', ?)`,
  ).run(uuidv4(), SCHOOL);
}

describe("admin analytics API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/analytics", router: analyticsRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    });
    adminToken = admin.token;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;
    otherTeacherId = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
    }).id;
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    });
    staffId = staff.id;
    staffToken = staff.token;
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
    individualToken = createTestUser({
      role: "individual",
      school_id: null,
      individual_account_id: INDIVIDUAL_ACCOUNT,
      email: `individual@${EMAIL_DOMAIN}`,
    }).token;

    seedAnalyticsRows();
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("analytics_events", schoolId);
      cleanTable("submissions", schoolId);
      cleanTable("assignments", schoolId);
      cleanTable("classes", schoolId);
      cleanTable("leave_requests", schoolId);
      cleanTable("payroll", schoolId);
      cleanTable("recruitment", schoolId);
      cleanTable("attendance", schoolId);
      cleanTable("grades", schoolId);
      cleanTable("invoices", schoolId);
      cleanTable("enrollments", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM analytics_events WHERE individual_account_id = ?").run(
      INDIVIDUAL_ACCOUNT,
    );
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns school-scoped admin analytics overview, finance, students, staff, and academic data", async () => {
    const overview = await request(app)
      .get("/api/analytics?period=quarter")
      .set(authHeader(adminToken));

    expect(overview.status).toBe(200);
    expect(overview.body.status).toBe("success");
    expect(overview.body.data.period).toBe("quarter");
    expect(overview.body.data.course_popularity).toContainEqual({
      name: "Analytics Algebra",
      enrollment_count: 2,
    });
    expect(overview.body.data.revenue).toContainEqual({
      status: "paid",
      total: 200,
      count: 1,
    });

    const finance = await request(app)
      .get("/api/analytics/finance?period=month")
      .set(authHeader(adminToken));

    expect(finance.status).toBe(200);
    expect(finance.body.data.collection_summary).toEqual({
      collected: 200,
      outstanding: 150,
      total: 350,
      paid_count: 1,
      total_count: 3,
    });
    expect(
      finance.body.data.outstanding_by_student.some(
        (row: { total_outstanding: number }) => row.total_outstanding === 999,
      ),
    ).toBe(false);

    const students = await request(app)
      .get("/api/analytics/students?period=month")
      .set(authHeader(adminToken));

    expect(students.status).toBe(200);
    expect(students.body.data.subject_averages).toContainEqual({
      subject: "Analytics Algebra",
      avg_score: 70,
      count: 2,
    });
    expect(students.body.data.at_risk_students).toContainEqual(
      expect.objectContaining({
        student_id: studentOneId,
        absent_pct: 50,
      }),
    );

    const staff = await request(app)
      .get("/api/analytics/staff?period=month")
      .set(authHeader(adminToken));

    expect(staff.status).toBe(200);
    expect(staff.body.data.leave_approval_rate).toEqual({
      total: 2,
      approved: 1,
      pending: 1,
      rejected: 0,
    });
    expect(staff.body.data.payroll_trend).toContainEqual(
      expect.objectContaining({ total: 5000, count: 1 }),
    );

    const academic = await request(app)
      .get("/api/analytics/academic")
      .set(authHeader(adminToken));

    expect(academic.status).toBe(200);
    expect(academic.body.data.pass_rates).toContainEqual({
      subject: "Analytics Algebra",
      total: 2,
      passed: 1,
      pass_rate: 50,
      avg_score: 70,
    });
    expect(academic.body.data.assignment_stats).toEqual({
      total_assignments: 3,
      submitted: 1,
      overdue: 1,
      pending: 1,
    });
    expect(academic.body.data.classes_by_level).toContainEqual({
      level: "Analytics Algebra",
      count: 1,
    });
  });

  it("keeps admin analytics reads admin-only and denies schoolless admins", async () => {
    for (const token of [
      teacherToken,
      staffToken,
      studentToken,
      parentToken,
      providerToken,
      individualToken,
    ]) {
      const res = await request(app)
        .get("/api/analytics")
        .set(authHeader(token));

      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/analytics")
      .set(authHeader(schoollessAdminToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe(
      "School-scoped analytics access required",
    );
  });

  it("rejects invalid analytics read queries", async () => {
    const invalidPeriod = await request(app)
      .get("/api/analytics?period=week")
      .set(authHeader(adminToken));

    expect(invalidPeriod.status).toBe(400);

    const unsupportedAcademicQuery = await request(app)
      .get("/api/analytics/academic?period=month")
      .set(authHeader(adminToken));

    expect(unsupportedAcademicQuery.status).toBe(400);
  });

  it("preserves shared analytics event recording for non-admin roles with strict request validation", async () => {
    const eventRes = await request(app)
      .post("/api/analytics/events")
      .set(authHeader(individualToken))
      .send({
        event_name: "page_view",
        route: "/i/home/overview",
        entity_type: "individual_route",
        entity_id: "overview",
        metadata: {
          source: "admin-analytics-test",
          elapsedMs: 15,
          visible: true,
          note: null,
        },
      });

    expect(eventRes.status).toBe(201);
    expect(eventRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        event_name: "page_view",
        school_id: null,
        individual_account_id: INDIVIDUAL_ACCOUNT,
        user_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      }),
    });

    const invalidEvent = await request(app)
      .post("/api/analytics/events?debug=true")
      .set(authHeader(individualToken))
      .send({
        event_name: "page_view",
      });

    expect(invalidEvent.status).toBe(400);
  });
});
