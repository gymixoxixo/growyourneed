import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import gradesRouter from "../backend/routes/grades";
import teacherGradesRouter from "../backend/routes/teacher/grades";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-grades-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-grades-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-grades-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let teacherId: string;
let foreignTeacherId: string;
let studentId: string;
let foreignStudentId: string;
let courseId: string;
let foreignCourseId: string;
let foreignGradeId: string;
let categoryId: string;

function seedStudent(id: string, schoolId: string, name: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, 'Grade 8', 'active', 'Parent', ?, ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, `parent-${id}@${EMAIL_DOMAIN}`, schoolId);
}

function seedCourse(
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

function seedEnrollment(id: string, student: string, course: string, schoolId: string) {
  db.prepare(
    `INSERT INTO enrollments (
       id, student_id, course_id, enrollment_date, status, school_id
     ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
  ).run(id, student, course, schoolId);
}

describe("admin grades APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/grades", router: gradesRouter },
      { path: "/api/teacher/grades", router: teacherGradesRouter },
    );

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
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;
    const foreignTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
    });
    foreignTeacherId = foreignTeacher.id;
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
    foreignStudentId = uuidv4();
    courseId = uuidv4();
    foreignCourseId = uuidv4();
    seedStudent(studentId, SCHOOL, "Admin Grade Student");
    seedStudent(foreignStudentId, OTHER_SCHOOL, "Foreign Grade Student");
    seedCourse(courseId, SCHOOL, teacherId, "Admin Grade Algebra", `GRA-${RUN_ID}`);
    seedCourse(
      foreignCourseId,
      OTHER_SCHOOL,
      foreignTeacherId,
      "Foreign Grade Course",
      `GRF-${RUN_ID}`,
    );
    seedEnrollment(uuidv4(), studentId, courseId, SCHOOL);
    seedEnrollment(uuidv4(), foreignStudentId, foreignCourseId, OTHER_SCHOOL);

    categoryId = uuidv4();
    db.prepare(
      `INSERT INTO grade_categories (
         id, school_id, course_id, name, weight, status, is_default
       ) VALUES (?, ?, ?, 'Exam', 60, 'active', 0)`,
    ).run(categoryId, SCHOOL, courseId);

    foreignGradeId = uuidv4();
    db.prepare(
      `INSERT INTO grades (
         id, student_id, course_id, grade, score, weight, semester,
         comments, publish_status, published_at, school_id
       ) VALUES (?, ?, ?, 'A', 90, 1, 'Term 1', NULL, 'published', ?, ?)`,
    ).run(
      foreignGradeId,
      foreignStudentId,
      foreignCourseId,
      new Date().toISOString(),
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("grades", schoolId);
      cleanTable("grade_categories", schoolId);
      cleanTable("enrollments", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, update, publish, finalize, reopen, summarize, and delete grades", async () => {
    const createRes = await request(app)
      .post("/api/grades")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        course_id: courseId,
        grade_category_id: categoryId,
        grade: "B",
        score: 0,
        weight: 1,
        semester: "Term 1",
        comments: "Draft grade",
        publish_status: "draft",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        student_id: studentId,
        course_id: courseId,
        grade_category_id: categoryId,
        student_name: "Admin Grade Student",
        course_name: "Admin Grade Algebra",
        grade: "B",
        score: 0,
        publish_status: "draft",
        school_id: SCHOOL,
      }),
    });
    const gradeId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/grades?publish_status=draft&limit=100")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.status).toBe("success");
    expect(listRes.body.data.map((grade: { id: string }) => grade.id)).toContain(
      gradeId,
    );
    expect(listRes.body.pagination).toEqual(
      expect.objectContaining({ page: 1, limit: 100 }),
    );
    expect(listRes.body).not.toHaveProperty("results");

    const updateRes = await request(app)
      .put(`/api/grades/${gradeId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        grade: "A",
        score: 95,
        comments: "",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: gradeId,
        grade: "A",
        score: 95,
        comments: null,
        publish_status: "draft",
      }),
    );

    const publishRes = await request(app)
      .patch(`/api/grades/${gradeId}/publish`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.publish_status).toBe("published");

    const summaryRes = await request(app)
      .get("/api/grades/summary?semester=Term%201")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toEqual([
      expect.objectContaining({
        student_id: studentId,
        percentage: 95,
        gpa: 3.8,
      }),
    ]);
    expect(summaryRes.body).not.toHaveProperty("results");

    const finalizeRes = await request(app)
      .patch(`/api/grades/${gradeId}/finalize`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(finalizeRes.status).toBe(200);
    expect(finalizeRes.body.data.publish_status).toBe("finalized");

    const reopenRes = await request(app)
      .patch(`/api/grades/${gradeId}/reopen`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.publish_status).toBe("draft");

    const deleteRes = await request(app)
      .delete(`/api/grades/${gradeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: gradeId },
    });
  });

  it("denies admin grade APIs to non-admin roles and schoolless admins while teacher route remains available", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/grades")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/grades")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped grade access required",
    );

    const teacherRouteRes = await request(app)
      .get("/api/teacher/grades")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(teacherRouteRes.status).toBe(200);
  });

  it("rejects invalid params, queries, bodies, empty updates, unenrolled students, and cross-school records", async () => {
    const [unknownQueryRes, invalidIdRes, emptyUpdateRes, invalidScoreRes] =
      await Promise.all([
        request(app)
          .get("/api/grades?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/grades/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/grades/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
        request(app)
          .post("/api/grades")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            student_id: studentId,
            course_id: courseId,
            grade: "A",
            score: 101,
          }),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(invalidScoreRes.status).toBe(400);

    const unenrolledRes = await request(app)
      .post("/api/grades")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: foreignStudentId,
        course_id: courseId,
        grade: "A",
      });
    expect(unenrolledRes.status).toBe(403);

    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/grades/${foreignGradeId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/grades/${foreignGradeId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ grade: "B" }),
        request(app)
          .delete(`/api/grades/${foreignGradeId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
