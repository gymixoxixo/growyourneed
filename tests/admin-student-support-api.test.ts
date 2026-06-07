import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import adminAtRiskRouter from "../backend/routes/admin/at-risk";
import adminIepRouter from "../backend/routes/admin/iep";
import adminMedicalRouter from "../backend/routes/admin/medical";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-support-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-support-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-support-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let studentId: string;
let secondStudentId: string;
let foreignStudentId: string;

interface StatusRow {
  status: string;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function insertStudent(id: string, schoolId: string, name: string, grade: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
  ).run(
    id,
    name,
    `${id}@${EMAIL_DOMAIN}`,
    grade,
    `${name} Parent`,
    `parent-${id}@${EMAIL_DOMAIN}`,
    schoolId,
  );
}

describe("admin student support and safety APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/admin/medical", router: adminMedicalRouter },
      { path: "/api/admin/iep", router: adminIepRouter },
      { path: "/api/admin/at-risk", router: adminAtRiskRouter },
    );

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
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
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;

    studentId = uuidv4();
    secondStudentId = uuidv4();
    foreignStudentId = uuidv4();
    insertStudent(studentId, SCHOOL, "Support Student", "Grade 7");
    insertStudent(secondStudentId, SCHOOL, "Second Student", "Grade 8");
    insertStudent(foreignStudentId, OTHER_SCHOOL, "Foreign Student", "Grade 9");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("at_risk_flags", schoolId);
      cleanTable("iep_records", schoolId);
      cleanTable("medical_records", schoolId);
      cleanTable("attendance", schoolId);
      cleanTable("grades", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows only school admins to access support and safety routes", async () => {
    const deniedTokens = [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ];

    for (const token of deniedTokens) {
      const [medicalRes, iepRes, atRiskRes] = await Promise.all([
        request(app).get("/api/admin/medical").set("Authorization", `Bearer ${token}`),
        request(app).get("/api/admin/iep").set("Authorization", `Bearer ${token}`),
        request(app)
          .get("/api/admin/at-risk/stats")
          .set("Authorization", `Bearer ${token}`),
      ]);

      expect(medicalRes.status).toBe(403);
      expect(iepRes.status).toBe(403);
      expect(atRiskRes.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/admin/medical")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain("School-scoped admin access required");
  });

  it("keeps admin medical records validated, scoped, and complete", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/admin/medical?unexpected=1")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidQueryRes.status).toBe(400);

    const invalidStudentParamRes = await request(app)
      .get("/api/admin/medical/student/not-a-uuid")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidStudentParamRes.status).toBe(400);

    const foreignRes = await request(app)
      .post("/api/admin/medical")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: foreignStudentId,
        allergies: "Should not create",
      });

    expect(foreignRes.status).toBe(404);

    const createRes = await request(app)
      .post("/api/admin/medical")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        allergies: "Dust",
        immunizations_json: JSON.stringify([{ name: "MMR", status: "complete" }]),
        last_clinic_visit: today(),
        notes: "Clinic visit recorded",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        student_id: studentId,
        student_name: "Support Student",
        allergies: "Dust",
        last_clinic_visit: today(),
      }),
    });

    const duplicateRes = await request(app)
      .post("/api/admin/medical")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        allergies: "Duplicate",
      });

    expect(duplicateRes.status).toBe(409);

    const recordId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/admin/medical/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        allergies: "",
        immunizations_json: "",
        last_clinic_visit: "",
        notes: "Cleared allergy and clinic visit",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        allergies: null,
        immunizations_json: "[]",
        last_clinic_visit: null,
        notes: "Cleared allergy and clinic visit",
      }),
    );

    const listRes = await request(app)
      .get("/api/admin/medical?search=Support")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: recordId,
          student_id: studentId,
          student_name: "Support Student",
        }),
      ]),
    );

    const deleteRes = await request(app)
      .delete(`/api/admin/medical/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data).toEqual({ id: recordId, student_id: studentId });
  });

  it("keeps admin IEP records validated, scoped, and complete", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/admin/iep?status=paused")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidQueryRes.status).toBe(400);

    const invalidParamRes = await request(app)
      .get("/api/admin/iep/student/not-a-uuid")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidParamRes.status).toBe(400);

    const foreignCreateRes = await request(app)
      .post("/api/admin/iep")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: foreignStudentId,
        program_type: "IEP",
        start_date: today(),
      });

    expect(foreignCreateRes.status).toBe(404);

    const createRes = await request(app)
      .post("/api/admin/iep")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        program_type: "504",
        start_date: today(),
        goals: [{ target: "Reading", mastery: 2 }],
        accommodations: ["Extended time"],
        case_manager: "Case Manager",
        status: "completed",
        notes: "Initial plan",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        student_id: studentId,
        student_name: "Support Student",
        program_type: "504",
        status: "completed",
        case_manager: "Case Manager",
      }),
    );

    const recordId = String(createRes.body.data.id);
    const listRes = await request(app)
      .get("/api/admin/iep?status=completed&program_type=504")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: recordId })]),
    );

    const updateRes = await request(app)
      .put(`/api/admin/iep/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "active",
        case_manager: "",
        compliance_flag: true,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        status: "active",
        case_manager: null,
        compliance_flag: 1,
      }),
    );

    const foreignIepId = uuidv4();
    db.prepare(
      `INSERT INTO iep_records (
         id, student_id, program_type, start_date, status, school_id
       ) VALUES (?, ?, 'IEP', ?, 'active', ?)`,
    ).run(foreignIepId, foreignStudentId, today(), OTHER_SCHOOL);

    const crossUpdateRes = await request(app)
      .put(`/api/admin/iep/${foreignIepId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "expired" });

    expect(crossUpdateRes.status).toBe(404);
    const foreignRow = db
      .prepare("SELECT status FROM iep_records WHERE id = ?")
      .get(foreignIepId) as StatusRow | undefined;
    expect(foreignRow?.status).toBe("active");

    const deleteRes = await request(app)
      .delete(`/api/admin/iep/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data).toEqual({ id: recordId, student_id: studentId });
  });

  it("keeps admin at-risk flags validated, scoped, and summarized", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/admin/at-risk?risk_level=severe")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidQueryRes.status).toBe(400);

    const foreignCreateRes = await request(app)
      .post("/api/admin/at-risk")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: foreignStudentId,
        risk_level: "high",
        factors: ["Cross-school"],
      });

    expect(foreignCreateRes.status).toBe(404);

    const highRes = await request(app)
      .post("/api/admin/at-risk")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        risk_level: "high",
        factors: ["Attendance", "Grades"],
        notes: "Needs review",
      });

    expect(highRes.status).toBe(201);
    const highId = String(highRes.body.data.id);

    const resolvedRes = await request(app)
      .patch(`/api/admin/at-risk/${highId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "resolved" });

    expect(resolvedRes.status).toBe(200);
    expect(resolvedRes.body.data).toEqual(
      expect.objectContaining({
        id: highId,
        status: "resolved",
        resolved_at: expect.any(String),
      }),
    );

    const mediumRes = await request(app)
      .post("/api/admin/at-risk")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: secondStudentId,
        risk_level: "medium",
        factors: ["Wellness"],
      });
    const mediumId = String(mediumRes.body.data.id);

    const dismissedRes = await request(app)
      .patch(`/api/admin/at-risk/${mediumId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "dismissed" });

    expect(dismissedRes.status).toBe(200);
    expect(dismissedRes.body.data).toEqual(
      expect.objectContaining({
        id: mediumId,
        status: "dismissed",
        resolved_at: null,
      }),
    );

    const statsRes = await request(app)
      .get("/api/admin/at-risk/stats")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toEqual({
      total: 2,
      open: 0,
      resolved: 1,
      dismissed: 1,
      by_level: {
        low: 0,
        medium: 1,
        high: 1,
        critical: 0,
      },
    });

    const listRes = await request(app)
      .get("/api/admin/at-risk?status=resolved")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({
        id: highId,
        student_name: "Support Student",
      }),
    ]);

    const contextRes = await request(app)
      .get(`/api/admin/at-risk/student/${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(contextRes.status).toBe(200);
    expect(contextRes.body.data.flags).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: highId })]),
    );

    const foreignFlagId = uuidv4();
    db.prepare(
      `INSERT INTO at_risk_flags (
         id, student_id, risk_level, factors_json, status, school_id
       ) VALUES (?, ?, 'critical', '[]', 'open', ?)`,
    ).run(foreignFlagId, foreignStudentId, OTHER_SCHOOL);

    const crossUpdateRes = await request(app)
      .patch(`/api/admin/at-risk/${foreignFlagId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "resolved" });

    expect(crossUpdateRes.status).toBe(404);
    const foreignRow = db
      .prepare("SELECT status FROM at_risk_flags WHERE id = ?")
      .get(foreignFlagId) as StatusRow | undefined;
    expect(foreignRow?.status).toBe("open");
  });
});
