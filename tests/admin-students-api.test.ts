import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentsRouter from "../backend/routes/students";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-students-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-students-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-students-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignStudentId: string;

function seedStudent(
  id: string,
  schoolId: string,
  name: string,
  email: string,
  status = "active",
) {
  db.prepare(
    `INSERT INTO students (
      id,
      name,
      email,
      grade,
      status,
      parent_name,
      parent_email,
      parent_phone,
      date_of_birth,
      address,
      school_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    email,
    "Grade 10",
    status,
    `${name} Parent`,
    `parent-${email}`,
    "555-0100",
    "2010-01-01",
    "100 Test Lane",
    schoolId,
  );
}

describe("admin student directory APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/students", router: studentsRouter });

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

    foreignStudentId = uuidv4();
    seedStudent(
      foreignStudentId,
      OTHER_SCHOOL,
      "Foreign Student",
      `foreign-student@${EMAIL_DOMAIN}`,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("audit_logs", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, read, update, and delete students with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/students")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({
      status: "success",
      data: [],
      pagination: {
        page: 1,
        limit: 25,
        total: 0,
        totalPages: 0,
      },
    });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/students")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Jane Directory",
        email: `jane-directory@${EMAIL_DOMAIN}`,
        grade: "Grade 10",
        status: "inactive",
        parent_name: "Jordan Directory",
        parent_email: `jordan-directory@${EMAIL_DOMAIN}`,
        parent_phone: "555-0101",
        date_of_birth: "2010-02-03",
        address: "200 Test Lane",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Jane Directory",
        email: `jane-directory@${EMAIL_DOMAIN}`,
        grade: "Grade 10",
        status: "inactive",
        parent_name: "Jordan Directory",
        parent_email: `jordan-directory@${EMAIL_DOMAIN}`,
        parent_phone: "555-0101",
        date_of_birth: "2010-02-03",
        address: "200 Test Lane",
        school_id: SCHOOL,
      }),
    });
    const studentId = String(createRes.body.data.id);

    const filteredListRes = await request(app)
      .get("/api/students?grade=Grade%2010&status=inactive&search=Jane&page=1&limit=10")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredListRes.status).toBe(200);
    expect(filteredListRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: studentId,
          name: "Jane Directory",
          status: "inactive",
        }),
      ],
      pagination: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      },
    });

    const readRes = await request(app)
      .get(`/api/students/${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: studentId,
        name: "Jane Directory",
      }),
    });
    expect(readRes.body.data.password).toBeUndefined();

    const updateRes = await request(app)
      .put(`/api/students/${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ grade: "Grade 11" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: studentId,
        name: "Jane Directory",
        email: `jane-directory@${EMAIL_DOMAIN}`,
        grade: "Grade 11",
        status: "inactive",
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/students/${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: studentId },
    });
    expect(deleteRes.body).not.toHaveProperty("message");

    const afterDeleteRes = await request(app)
      .get(`/api/students/${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(afterDeleteRes.status).toBe(404);
  });

  it("denies non-admin, schoolless admin, provider, and unauthenticated access", async () => {
    const tokens = [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ];

    for (const token of tokens) {
      const listRes = await request(app)
        .get("/api/students")
        .set("Authorization", `Bearer ${token}`);
      expect(listRes.status).toBe(403);

      const createRes = await request(app)
        .post("/api/students")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: "Denied Student" });
      expect(createRes.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/students")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);
    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped student access required",
    );

    const unauthenticatedRes = await request(app).get("/api/students");
    expect(unauthenticatedRes.status).toBe(401);
  });

  it("rejects cross-school records and invalid params, queries, and bodies", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/students?unknown=value")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidQueryRes.status).toBe(400);

    const invalidLimitRes = await request(app)
      .get("/api/students?limit=101")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidLimitRes.status).toBe(400);

    const invalidStatusRes = await request(app)
      .get("/api/students?status=archived")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidStatusRes.status).toBe(400);

    const invalidIdRes = await request(app)
      .get("/api/students/not-a-uuid")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidIdRes.status).toBe(400);

    const crossSchoolReadRes = await request(app)
      .get(`/api/students/${foreignStudentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(crossSchoolReadRes.status).toBe(404);

    const invalidCreateRes = await request(app)
      .post("/api/students")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "A", extra: "nope" });
    expect(invalidCreateRes.status).toBe(400);

    const seedId = uuidv4();
    seedStudent(
      seedId,
      SCHOOL,
      "Validation Student",
      `validation-student@${EMAIL_DOMAIN}`,
    );

    const emptyUpdateRes = await request(app)
      .put(`/api/students/${seedId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const invalidDateRes = await request(app)
      .put(`/api/students/${seedId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ date_of_birth: "February 1" });
    expect(invalidDateRes.status).toBe(400);

    const impossibleCreateDateRes = await request(app)
      .post("/api/students")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Impossible Birthday",
        date_of_birth: "2026-02-31",
      });
    expect(impossibleCreateDateRes.status).toBe(400);
    expect(String(impossibleCreateDateRes.body.message)).toContain(
      "Invalid date of birth",
    );

    const impossibleUpdateDateRes = await request(app)
      .put(`/api/students/${seedId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ date_of_birth: "2026-06-31" });
    expect(impossibleUpdateDateRes.status).toBe(400);
    expect(String(impossibleUpdateDateRes.body.message)).toContain(
      "Invalid date of birth",
    );

    const crossSchoolDeleteRes = await request(app)
      .delete(`/api/students/${foreignStudentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(crossSchoolDeleteRes.status).toBe(404);
  });
});
