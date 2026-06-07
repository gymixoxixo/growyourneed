import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import kpisRouter from "../backend/routes/kpis";
import milestonesRouter from "../backend/routes/milestones";
import objectivesRouter from "../backend/routes/objectives";
import progressRouter from "../backend/routes/progress";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-strategic-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-strategic-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-strategic-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignObjectiveId: string;
let foreignKpiId: string;
let testStudentId: string;
let otherStudentId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function createStudent(schoolId: string, name: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (id, name, email, grade, status, school_id)
     VALUES (?, ?, ?, ?, 'active', ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, "Grade 8", schoolId);
  return id;
}

describe("admin strategic goals APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/objectives", router: objectivesRouter },
      { path: "/api/kpis", router: kpisRouter },
      { path: "/api/milestones", router: milestonesRouter },
      { path: "/api/progress", router: progressRouter },
    );

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless@${EMAIL_DOMAIN}`,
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

    testStudentId = createStudent(SCHOOL, "Strategic Student");
    otherStudentId = createStudent(OTHER_SCHOOL, "Other Strategic Student");

    foreignObjectiveId = uuidv4();
    foreignKpiId = uuidv4();

    db.prepare(
      `INSERT INTO objectives (
         id, title, description, target_date, status, progress, owner_id, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignObjectiveId,
      "Foreign Objective",
      null,
      null,
      "active",
      10,
      null,
      OTHER_SCHOOL,
    );

    db.prepare(
      `INSERT INTO kpis (
         id, name, value, target, unit, category, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(foreignKpiId, "Foreign KPI", 5, 10, "%", "academic", OTHER_SCHOOL);
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("milestones", schoolId);
      cleanTable("objectives", schoolId);
      cleanTable("kpis", schoolId);
      cleanTable("grades", schoolId);
      cleanTable("attendance", schoolId);
      cleanTable("assignments", schoolId);
      cleanTable("enrollments", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage objectives with exact envelopes and zero progress", async () => {
    const emptyRes = await request(app)
      .get("/api/objectives")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/objectives")
      .set(authHeader(adminToken))
      .send({
        title: "Improve attendance",
        description: "",
        status: "active",
        progress: 0,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        title: "Improve attendance",
        description: null,
        status: "active",
        progress: 0,
        school_id: SCHOOL,
      }),
    });

    const objectiveId = String(createRes.body.data.id);
    const filterRes = await request(app)
      .get("/api/objectives?status=active")
      .set(authHeader(adminToken));

    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data).toEqual([
      expect.objectContaining({ id: objectiveId }),
    ]);

    const updateRes = await request(app)
      .put(`/api/objectives/${objectiveId}`)
      .set(authHeader(adminToken))
      .send({
        progress: 0,
        target_date: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: objectiveId,
        title: "Improve attendance",
        progress: 0,
        target_date: null,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/objectives/${objectiveId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: objectiveId },
    });
  });

  it("allows a school admin to manage KPIs while preserving zero values", async () => {
    const createRes = await request(app)
      .post("/api/kpis")
      .set(authHeader(adminToken))
      .send({
        name: "Attendance Rate",
        value: 0,
        target: 0,
        unit: "%",
        category: "academic",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        name: "Attendance Rate",
        value: 0,
        target: 0,
        category: "academic",
        school_id: SCHOOL,
      }),
    );

    const kpiId = String(createRes.body.data.id);
    const filterRes = await request(app)
      .get("/api/kpis?category=academic")
      .set(authHeader(adminToken));

    expect(filterRes.status).toBe(200);
    expect(filterRes.body).not.toHaveProperty("results");
    expect(filterRes.body.data).toEqual([
      expect.objectContaining({ id: kpiId }),
    ]);

    const updateRes = await request(app)
      .put(`/api/kpis/${kpiId}`)
      .set(authHeader(adminToken))
      .send({
        value: 0,
        target: 0,
        category: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: kpiId,
        value: 0,
        target: 0,
        category: null,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/kpis/${kpiId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: kpiId },
    });
  });

  it("allows a school admin to manage milestones with same-school objective links", async () => {
    const objectiveRes = await request(app)
      .post("/api/objectives")
      .set(authHeader(adminToken))
      .send({ title: "Launch literacy plan" });
    const objectiveId = String(objectiveRes.body.data.id);

    const createRes = await request(app)
      .post("/api/milestones")
      .set(authHeader(adminToken))
      .send({
        title: "Baseline assessment",
        status: "pending",
        objective_id: objectiveId,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        title: "Baseline assessment",
        status: "pending",
        objective_id: objectiveId,
        school_id: SCHOOL,
      }),
    );

    const milestoneId = String(createRes.body.data.id);
    const filterRes = await request(app)
      .get(`/api/milestones?objective_id=${objectiveId}`)
      .set(authHeader(adminToken));

    expect(filterRes.status).toBe(200);
    expect(filterRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: milestoneId })],
    });

    const updateRes = await request(app)
      .put(`/api/milestones/${milestoneId}`)
      .set(authHeader(adminToken))
      .send({
        status: "completed",
        objective_id: null,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: milestoneId,
        status: "completed",
        objective_id: null,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/milestones/${milestoneId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: milestoneId },
    });
  });

  it("returns school-wide and student-specific progress with school-scoped joins", async () => {
    const courseId = uuidv4();
    const assignmentId = uuidv4();
    const gradeId = uuidv4();
    const attendanceId = uuidv4();
    const enrollmentId = uuidv4();
    const objectiveId = uuidv4();

    db.prepare(
      `INSERT INTO courses (id, name, code, teacher_id, description, credits, status, school_id)
       VALUES (?, ?, ?, NULL, NULL, 0, 'active', ?)`,
    ).run(courseId, "Mathematics", `MATH-${RUN_ID}`, SCHOOL);
    db.prepare(
      `INSERT INTO enrollments (id, student_id, course_id, status, school_id)
       VALUES (?, ?, ?, 'active', ?)`,
    ).run(enrollmentId, testStudentId, courseId, SCHOOL);
    db.prepare(
      `INSERT INTO grades (id, student_id, course_id, grade, semester, comments, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(gradeId, testStudentId, courseId, "88", "S1", "Good", SCHOOL);
    db.prepare(
      `INSERT INTO attendance (id, student_id, date, status, notes, school_id)
       VALUES (?, ?, date('now'), 'present', NULL, ?)`,
    ).run(attendanceId, testStudentId, SCHOOL);
    db.prepare(
      `INSERT INTO assignments (id, course_id, title, description, due_date, max_score, status, school_id)
       VALUES (?, ?, ?, NULL, date('now'), 100, 'active', ?)`,
    ).run(assignmentId, courseId, "Algebra Review", SCHOOL);
    db.prepare(
      `INSERT INTO objectives (id, title, status, progress, school_id)
       VALUES (?, ?, 'active', 40, ?)`,
    ).run(objectiveId, "Raise math performance", SCHOOL);

    const schoolRes = await request(app)
      .get("/api/progress")
      .set(authHeader(adminToken));

    expect(schoolRes.status).toBe(200);
    expect(schoolRes.body.data.course_performance).toEqual([
      expect.objectContaining({
        name: "Mathematics",
        avg_grade: 88,
        student_count: 1,
      }),
    ]);
    expect(schoolRes.body.data.attendance_rate).toEqual({
      attendance_rate: 100,
    });
    expect(schoolRes.body.data.objectives).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: objectiveId,
          title: "Raise math performance",
          progress: 40,
        }),
      ]),
    );

    const studentRes = await request(app)
      .get(`/api/progress?student_id=${testStudentId}`)
      .set(authHeader(adminToken));

    expect(studentRes.status).toBe(200);
    expect(studentRes.body.data.grades).toEqual([
      expect.objectContaining({
        id: gradeId,
        course_name: "Mathematics",
      }),
    ]);
    expect(studentRes.body.data.attendance).toEqual([
      { status: "present", count: 1 },
    ]);
    expect(studentRes.body.data.assignments).toEqual([
      expect.objectContaining({
        id: assignmentId,
        course_name: "Mathematics",
      }),
    ]);
  });

  it("denies non-admin and schoolless access to strategic routes", async () => {
    const deniedTokens = [
      schoollessAdminToken,
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ];
    const routes = [
      "/api/objectives",
      "/api/kpis",
      "/api/milestones",
      "/api/progress",
    ];

    for (const token of deniedTokens) {
      for (const route of routes) {
        const res = await request(app).get(route).set(authHeader(token));
        expect(res.status).toBe(403);
      }
    }
  });

  it("rejects invalid query params, UUID params, bodies, and empty updates", async () => {
    const cases = [
      request(app).get("/api/objectives?extra=1"),
      request(app).get("/api/objectives/not-a-uuid"),
      request(app).post("/api/objectives").send({ title: "A" }),
      request(app)
        .post("/api/objectives")
        .send({ title: "Valid objective", target_date: "2026-02-31" }),
      request(app).put(`/api/objectives/${uuidv4()}`).send({}),
      request(app)
        .put(`/api/objectives/${uuidv4()}`)
        .send({ target_date: "2026-06-31" }),
      request(app).get("/api/kpis?extra=1"),
      request(app).post("/api/kpis").send({ name: "Valid", value: "bad" }),
      request(app).put(`/api/kpis/${uuidv4()}`).send({}),
      request(app).get("/api/milestones?objective_id=bad"),
      request(app).post("/api/milestones").send({ title: "A" }),
      request(app)
        .post("/api/milestones")
        .send({ title: "Valid milestone", due_date: "2026-02-31" }),
      request(app).put(`/api/milestones/${uuidv4()}`).send({}),
      request(app)
        .put(`/api/milestones/${uuidv4()}`)
        .send({ due_date: "2026-06-31" }),
      request(app).get("/api/progress?student_id=bad"),
    ];

    for (const pendingRequest of cases) {
      const res = await pendingRequest.set(authHeader(adminToken));
      expect(res.status).toBe(400);
    }
  });

  it("denies cross-school strategic records and students", async () => {
    const foreignObjectiveRes = await request(app)
      .get(`/api/objectives/${foreignObjectiveId}`)
      .set(authHeader(adminToken));
    expect(foreignObjectiveRes.status).toBe(404);

    const foreignKpiRes = await request(app)
      .put(`/api/kpis/${foreignKpiId}`)
      .set(authHeader(adminToken))
      .send({ value: 12 });
    expect(foreignKpiRes.status).toBe(404);

    const foreignMilestoneCreateRes = await request(app)
      .post("/api/milestones")
      .set(authHeader(adminToken))
      .send({
        title: "Foreign objective milestone",
        objective_id: foreignObjectiveId,
      });
    expect(foreignMilestoneCreateRes.status).toBe(404);

    const foreignMilestoneFilterRes = await request(app)
      .get(`/api/milestones?objective_id=${foreignObjectiveId}`)
      .set(authHeader(adminToken));
    expect(foreignMilestoneFilterRes.status).toBe(404);

    const foreignStudentProgressRes = await request(app)
      .get(`/api/progress?student_id=${otherStudentId}`)
      .set(authHeader(adminToken));
    expect(foreignStudentProgressRes.status).toBe(404);
  });
});
