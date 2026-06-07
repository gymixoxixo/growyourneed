import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import assignmentsRouter from "../backend/routes/assignments";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-assignments-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-assignments-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-assignments-${RUN_ID}.test`;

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
let courseId: string;
let otherCourseId: string;
let foreignCourseId: string;
let foreignAssignmentId: string;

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

describe("admin assignments APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/assignments", router: assignmentsRouter });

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

    courseId = uuidv4();
    otherCourseId = uuidv4();
    foreignCourseId = uuidv4();
    seedCourse(
      courseId,
      SCHOOL,
      teacherId,
      "Assignment Algebra",
      `AALG-${RUN_ID}`,
    );
    seedCourse(
      otherCourseId,
      SCHOOL,
      teacherId,
      "Assignment Biology",
      `ABIO-${RUN_ID}`,
    );
    seedCourse(
      foreignCourseId,
      OTHER_SCHOOL,
      foreignTeacherId,
      "Foreign Assignment Course",
      `AFOR-${RUN_ID}`,
    );

    foreignAssignmentId = uuidv4();
    db.prepare(
      `INSERT INTO assignments (
        id, course_id, title, description, due_date, max_score, status, school_id
      ) VALUES (?, ?, 'Foreign Assignment', NULL, NULL, 100, 'active', ?)`,
    ).run(foreignAssignmentId, foreignCourseId, OTHER_SCHOOL);
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("assignments", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, filter, read, update, and delete assignments with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/assignments")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/assignments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        title: "Essay zero score",
        description: "Original instructions",
        due_date: "2026-09-01",
        max_score: 0,
        status: "draft",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        course_id: courseId,
        course_name: "Assignment Algebra",
        course_code: `AALG-${RUN_ID}`,
        title: "Essay zero score",
        description: "Original instructions",
        due_date: "2026-09-01",
        max_score: 0,
        status: "draft",
        school_id: SCHOOL,
      }),
    });
    const assignmentId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/assignments?status=draft")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toHaveLength(1);
    expect(filteredRes.body.data[0]).toEqual(
      expect.objectContaining({ id: assignmentId, status: "draft" }),
    );

    const readRes = await request(app)
      .get(`/api/assignments/${assignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data).toEqual(
      expect.objectContaining({
        id: assignmentId,
        course_name: "Assignment Algebra",
      }),
    );

    const updateRes = await request(app)
      .put(`/api/assignments/${assignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        title: "Updated essay",
        description: "",
        due_date: "",
        max_score: 25,
        status: "active",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: assignmentId,
        course_id: otherCourseId,
        course_name: "Assignment Biology",
        title: "Updated essay",
        description: null,
        due_date: null,
        max_score: 25,
        status: "active",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/assignments/${assignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: assignmentId },
    });
  });

  it("denies admin assignment APIs to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/assignments")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/assignments")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped assignment access required",
    );
  });

  it("rejects invalid queries, params, bodies, empty updates, and cross-school records", async () => {
    const [unknownQueryRes, invalidIdRes, emptyUpdateRes, invalidStatusRes] =
      await Promise.all([
        request(app)
          .get("/api/assignments?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/assignments/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/assignments/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
        request(app)
          .post("/api/assignments")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            course_id: courseId,
            title: "Bad status",
            status: "published",
          }),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);

    const invalidDateRes = await request(app)
      .post("/api/assignments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        title: "Bad date",
        due_date: "not-a-date",
      });
    expect(invalidDateRes.status).toBe(400);

    const crossSchoolCourseRes = await request(app)
      .post("/api/assignments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: foreignCourseId,
        title: "Wrong course",
      });
    expect(crossSchoolCourseRes.status).toBe(404);

    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/assignments/${foreignAssignmentId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/assignments/${foreignAssignmentId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ title: "Nope" }),
        request(app)
          .delete(`/api/assignments/${foreignAssignmentId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
