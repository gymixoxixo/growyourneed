import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import skillsRouter from "../backend/routes/skills";
import studyPlansRouter from "../backend/routes/studyplans";
import wellnessRouter from "../backend/routes/wellness";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-growth-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-growth-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-growth-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminUserId: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let studentId: string;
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

describe("admin student growth APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/skills", router: skillsRouter },
      { path: "/api/wellness", router: wellnessRouter },
      { path: "/api/study-plans", router: studyPlansRouter },
    );

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Growth Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;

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
      email: `student-user@${EMAIL_DOMAIN}`,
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

    studentId = createStudent(SCHOOL, "Growth Student");
    otherStudentId = createStudent(OTHER_SCHOOL, "Other Growth Student");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("skills", schoolId);
      cleanTable("wellness_records", schoolId);
      cleanTable("study_plans", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("lets school admins manage skills with exact envelopes", async () => {
    const emptyRes = await request(app)
      .get("/api/skills")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/skills")
      .set(authHeader(adminToken))
      .send({
        student_id: studentId,
        name: "Peer Leadership",
        category: "leadership",
        level: "intermediate",
        progress: 0,
        notes: "",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        student_id: studentId,
        name: "Peer Leadership",
        category: "leadership",
        level: "intermediate",
        progress: 0,
        notes: null,
        verified: 0,
      }),
    );
    const skillId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get(`/api/skills?category=leadership&search=Peer`)
      .set(authHeader(adminToken));
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({ id: skillId }),
    ]);

    const updateRes = await request(app)
      .put(`/api/skills/${skillId}`)
      .set(authHeader(adminToken))
      .send({ progress: 0, notes: "Verified in advisory" });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({ id: skillId, progress: 0 }),
    );

    const verifyRes = await request(app)
      .patch(`/api/skills/${skillId}/verify`)
      .set(authHeader(adminToken));
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data).toEqual(
      expect.objectContaining({
        id: skillId,
        verified: 1,
        verified_by: adminUserId,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/skills/${skillId}`)
      .set(authHeader(adminToken));
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: skillId },
    });
  });

  it("lets school admins manage wellness records with exact envelopes", async () => {
    const createRes = await request(app)
      .post("/api/wellness")
      .set(authHeader(adminToken))
      .send({
        student_id: studentId,
        title: "Exam stress support",
        category: "academic-stress",
        severity: "moderate",
        description: "Needs check-ins before finals",
        recommendations: "",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        student_id: studentId,
        category: "academic-stress",
        severity: "moderate",
        recommendations: null,
        resolved: 0,
      }),
    );
    const recordId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/wellness?resolved=false&severity=moderate")
      .set(authHeader(adminToken));
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({ id: recordId }),
    ]);

    const updateRes = await request(app)
      .put(`/api/wellness/${recordId}`)
      .set(authHeader(adminToken))
      .send({ severity: "high", recommendations: "Weekly counselor check-in" });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        severity: "high",
      }),
    );

    const resolveRes = await request(app)
      .patch(`/api/wellness/${recordId}/resolve`)
      .set(authHeader(adminToken));
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        resolved: 1,
        counselor_id: adminUserId,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/wellness/${recordId}`)
      .set(authHeader(adminToken));
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: recordId },
    });
  });

  it("lets school admins manage study plans and generated plans", async () => {
    const createRes = await request(app)
      .post("/api/study-plans")
      .set(authHeader(adminToken))
      .send({
        student_id: studentId,
        title: "Algebra recovery plan",
        goals: "linear equations, word problems",
        start_date: "2999-09-01",
        end_date: "",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        student_id: studentId,
        title: "Algebra recovery plan",
        status: "active",
        progress: 0,
        start_date: "2999-09-01",
        end_date: null,
      }),
    );
    const planId = String(createRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/study-plans/${planId}`)
      .set(authHeader(adminToken))
      .send({ description: "Updated support plan", end_date: "2999-10-01" });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: planId,
        description: "Updated support plan",
        end_date: "2999-10-01",
      }),
    );

    const progressRes = await request(app)
      .patch(`/api/study-plans/${planId}/progress`)
      .set(authHeader(adminToken))
      .send({ progress: 0, status: "paused" });
    expect(progressRes.status).toBe(200);
    expect(progressRes.body.data).toEqual(
      expect.objectContaining({ id: planId, progress: 0, status: "paused" }),
    );

    const generateRes = await request(app)
      .post("/api/study-plans/generate")
      .set(authHeader(adminToken))
      .send({
        student_id: studentId,
        subject: "Mathematics",
        goals: "fractions, ratios",
        duration_weeks: 2,
      });
    expect(generateRes.status).toBe(201);
    expect(generateRes.body.data).toEqual(
      expect.objectContaining({
        student_id: studentId,
        title: "Mathematics Study Plan",
      }),
    );
    expect(String(generateRes.body.data.schedule_json)).toContain("week");

    const deleteRes = await request(app)
      .delete(`/api/study-plans/${planId}`)
      .set(authHeader(adminToken));
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: planId },
    });
  });

  it("enforces admin-only school scope and strict validation", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      for (const path of ["/api/skills", "/api/wellness", "/api/study-plans"]) {
        const res = await request(app).get(path).set(authHeader(token));
        expect(res.status).toBe(403);
      }
    }

    const schoollessRes = await request(app)
      .get("/api/skills")
      .set(authHeader(schoollessAdminToken));
    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped admin access required",
    );

    const badQueryRes = await request(app)
      .get("/api/skills?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badWellnessBooleanRes = await request(app)
      .get("/api/wellness?resolved=0")
      .set(authHeader(adminToken));
    expect(badWellnessBooleanRes.status).toBe(400);

    const badIdRes = await request(app)
      .get("/api/study-plans/not-a-uuid")
      .set(authHeader(adminToken));
    expect(badIdRes.status).toBe(400);

    const badEnumRes = await request(app)
      .post("/api/skills")
      .set(authHeader(adminToken))
      .send({
        student_id: studentId,
        name: "Invalid category",
        category: "language",
      });
    expect(badEnumRes.status).toBe(400);

    const emptyUpdateRes = await request(app)
      .put(`/api/wellness/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const crossSchoolStudentRes = await request(app)
      .post("/api/study-plans")
      .set(authHeader(adminToken))
      .send({
        student_id: otherStudentId,
        title: "Cross-school plan",
        goals: "Should be rejected",
        start_date: "2999-09-01",
      });
    expect(crossSchoolStudentRes.status).toBe(404);

    const crossSchoolFilterRes = await request(app)
      .get(`/api/skills?student_id=${otherStudentId}`)
      .set(authHeader(adminToken));
    expect(crossSchoolFilterRes.status).toBe(404);
  });
});
