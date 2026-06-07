import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import enrollmentRouter from "../backend/routes/enrollment";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-enrollment-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-enrollment-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-enrollment-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let studentId: string;
let courseId: string;
let otherStudentId: string;
let otherCourseId: string;
let foreignEnrollmentId: string;

function seedStudent(id: string, schoolId: string, name: string, email: string) {
  db.prepare(
    `INSERT INTO students (
      id, name, email, grade, status, parent_name, parent_email, school_id
    ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
  ).run(
    id,
    name,
    email,
    "Grade 8",
    `${name} Parent`,
    `parent-${email}`,
    schoolId,
  );
}

function seedCourse(id: string, schoolId: string, name: string, code: string) {
  db.prepare(
    `INSERT INTO courses (
      id, name, code, teacher_id, description, credits, status, school_id
    ) VALUES (?, ?, ?, NULL, NULL, ?, 'active', ?)`,
  ).run(id, name, code, 3, schoolId);
}

describe("admin enrollment APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/enrollment", router: enrollmentRouter });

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

    studentId = uuidv4();
    courseId = uuidv4();
    otherStudentId = uuidv4();
    otherCourseId = uuidv4();
    seedStudent(
      studentId,
      SCHOOL,
      "Enrollment Student",
      `enrollment-student@${EMAIL_DOMAIN}`,
    );
    seedCourse(courseId, SCHOOL, "Biology", `BIO-${RUN_ID}`);
    seedStudent(
      otherStudentId,
      OTHER_SCHOOL,
      "Foreign Student",
      `foreign-student@${EMAIL_DOMAIN}`,
    );
    seedCourse(otherCourseId, OTHER_SCHOOL, "Foreign Course", `FOR-${RUN_ID}`);

    foreignEnrollmentId = uuidv4();
    db.prepare(
      `INSERT INTO enrollments (
        id, student_id, course_id, enrollment_date, status, school_id
      ) VALUES (?, ?, ?, ?, 'active', ?)`,
    ).run(
      foreignEnrollmentId,
      otherStudentId,
      otherCourseId,
      "2026-01-01",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("enrollments", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, update, read, and delete enrollments with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/enrollment")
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
      .post("/api/enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        course_id: courseId,
        enrollment_date: "2026-02-10",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        student_id: studentId,
        course_id: courseId,
        enrollment_date: "2026-02-10",
        status: "active",
        notes: null,
        school_id: SCHOOL,
        student_name: "Enrollment Student",
        course_name: "Biology",
      }),
    });
    const enrollmentId = String(createRes.body.data.id);

    const filteredListRes = await request(app)
      .get(`/api/enrollment?status=active&student_id=${studentId}&course_id=${courseId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredListRes.status).toBe(200);
    expect(filteredListRes.body.data).toHaveLength(1);
    expect(filteredListRes.body.pagination).toEqual({
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
    });

    const readRes = await request(app)
      .get(`/api/enrollment/${enrollmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body.data).toEqual(
      expect.objectContaining({
        id: enrollmentId,
        student_name: "Enrollment Student",
        course_name: "Biology",
      }),
    );

    const updateRes = await request(app)
      .patch(`/api/enrollment/${enrollmentId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "completed" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: enrollmentId,
        status: "completed",
        student_name: "Enrollment Student",
        course_name: "Biology",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/enrollment/${enrollmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: enrollmentId },
    });
  });

  it("denies enrollment access to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/enrollment")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/enrollment")
          .set("Authorization", `Bearer ${token}`)
          .send({
            student_id: studentId,
            course_id: courseId,
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/enrollment")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped enrollment access required",
    );
  });

  it("rejects invalid enrollment params, queries, bodies, duplicates, and cross-school records", async () => {
    const [unknownQueryRes, invalidStatusRes, invalidPageRes, invalidIdRes] =
      await Promise.all([
        request(app)
          .get("/api/enrollment?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/enrollment?status=pending")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/enrollment?page=0")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/enrollment/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidPageRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        course_id: "not-a-uuid",
      });

    expect(invalidCreateRes.status).toBe(400);

    const crossSchoolStudentRes = await request(app)
      .post("/api/enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: otherStudentId,
        course_id: courseId,
      });

    expect(crossSchoolStudentRes.status).toBe(404);

    const crossSchoolCourseRes = await request(app)
      .post("/api/enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        course_id: otherCourseId,
      });

    expect(crossSchoolCourseRes.status).toBe(404);

    const createRes = await request(app)
      .post("/api/enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        course_id: courseId,
      });
    expect(createRes.status).toBe(201);
    const enrollmentId = String(createRes.body.data.id);

    const duplicateRes = await request(app)
      .post("/api/enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        course_id: courseId,
      });

    expect(duplicateRes.status).toBe(409);

    const [foreignReadRes, foreignStatusRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/enrollment/${foreignEnrollmentId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .patch(`/api/enrollment/${foreignEnrollmentId}/status`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ status: "dropped" }),
        request(app)
          .delete(`/api/enrollment/${foreignEnrollmentId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignStatusRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);

    await request(app)
      .delete(`/api/enrollment/${enrollmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });
});
