import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import disciplineRouter from "../backend/routes/discipline";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-discipline-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-discipline-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-discipline-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let adminUserId: string;
let foreignReporterId: string;
let studentId: string;
let foreignStudentId: string;
let foreignRecordId: string;

function insertStudent(schoolId: string, suffix: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    `Discipline Student ${suffix}`,
    `discipline-student-${suffix}@${EMAIL_DOMAIN}`,
    "8",
    "active",
    schoolId,
  );
  return id;
}

describe("admin discipline APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/discipline", router: disciplineRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "School Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;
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
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    foreignReporterId = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `foreign-admin@${EMAIL_DOMAIN}`,
    }).id;

    studentId = insertStudent(SCHOOL, RUN_ID);
    foreignStudentId = insertStudent(OTHER_SCHOOL, `${RUN_ID}-other`);

    foreignRecordId = uuidv4();
    db.prepare(
      `INSERT INTO discipline_records (
         id,
         student_id,
         incident_type,
         category,
         title,
         description,
         action_taken,
         reported_by,
         date,
         parent_notified,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignRecordId,
      foreignStudentId,
      "minor",
      "behavioral",
      "Foreign record",
      null,
      null,
      foreignReporterId,
      "2026-03-01",
      0,
      "open",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("discipline_records", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, read, update, summarize, and delete discipline records", async () => {
    const createRes = await request(app)
      .post("/api/discipline")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        incident_type: "major",
        category: "bullying",
        title: "Hallway incident",
        description: "Reported by staff",
        action_taken: "Restorative meeting",
        date: "2026-03-10",
        parent_notified: true,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        student_id: studentId,
        student_name: `Discipline Student ${RUN_ID}`,
        student_number: studentId,
        reported_by: adminUserId,
        reporter_name: "School Admin",
        incident_type: "major",
        category: "bullying",
        title: "Hallway incident",
        parent_notified: 1,
        status: "open",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const listRes = await request(app)
      .get(
        `/api/discipline?student_id=${studentId}&incident_type=major&category=bullying&status=open`,
      )
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).not.toHaveProperty("results");
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id, category: "bullying" })],
    });

    const getRes = await request(app)
      .get(`/api/discipline/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(expect.objectContaining({ id }));

    const updateRes = await request(app)
      .put(`/api/discipline/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        incident_type: "critical",
        category: "behavioral",
        description: "",
        action_taken: "",
        parent_notified: false,
        status: "resolved",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id,
        incident_type: "critical",
        category: "behavioral",
        description: null,
        action_taken: null,
        parent_notified: 0,
        status: "resolved",
      }),
    );

    const statsRes = await request(app)
      .get("/api/discipline/stats/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toEqual(
      expect.objectContaining({
        total: 1,
        open: 0,
        by_category: [expect.objectContaining({ category: "behavioral" })],
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/discipline/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id, student_id: studentId },
    });
  });

  it("allows only school admins and denies schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/discipline")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/discipline")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid inputs, old swapped values, and cross-school records", async () => {
    const [
      invalidQueryRes,
      oldCategoryRes,
      oldIncidentTypeRes,
      invalidParamRes,
      emptyUpdateRes,
      foreignStudentRes,
      foreignReporterRes,
      foreignStudentFilterRes,
      crossSchoolGetRes,
      crossSchoolUpdateRes,
      crossSchoolDeleteRes,
    ] = await Promise.all([
      request(app)
        .get("/api/discipline?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/discipline?category=minor")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/discipline")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          student_id: studentId,
          incident_type: "behavioral",
          category: "minor",
          title: "Old swapped values",
        }),
      request(app)
        .get("/api/discipline/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/discipline/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post("/api/discipline")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          student_id: foreignStudentId,
          incident_type: "minor",
          category: "behavioral",
          title: "Foreign student",
        }),
      request(app)
        .post("/api/discipline")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          student_id: studentId,
          reported_by: foreignReporterId,
          incident_type: "minor",
          category: "behavioral",
          title: "Foreign reporter",
        }),
      request(app)
        .get(`/api/discipline?student_id=${foreignStudentId}`)
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get(`/api/discipline/${foreignRecordId}`)
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/discipline/${foreignRecordId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "resolved" }),
      request(app)
        .delete(`/api/discipline/${foreignRecordId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(invalidQueryRes.status).toBe(400);
    expect(oldCategoryRes.status).toBe(400);
    expect(oldIncidentTypeRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(foreignStudentRes.status).toBe(404);
    expect(foreignReporterRes.status).toBe(404);
    expect(foreignStudentFilterRes.status).toBe(404);
    expect(crossSchoolGetRes.status).toBe(404);
    expect(crossSchoolUpdateRes.status).toBe(404);
    expect(crossSchoolDeleteRes.status).toBe(404);
  });
});
