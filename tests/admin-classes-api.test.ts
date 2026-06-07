import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import classesRouter from "../backend/routes/classes";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-classes-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-classes-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-classes-${RUN_ID}.test`;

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
let foreignClassId: string;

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

describe("admin classes APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/classes", router: classesRouter });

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
    seedCourse(courseId, SCHOOL, teacherId, "Class Algebra", `ALG-${RUN_ID}`);
    seedCourse(
      otherCourseId,
      SCHOOL,
      teacherId,
      "Class Biology",
      `BIO-${RUN_ID}`,
    );
    seedCourse(
      foreignCourseId,
      OTHER_SCHOOL,
      foreignTeacherId,
      "Foreign Course",
      `FOR-${RUN_ID}`,
    );

    foreignClassId = uuidv4();
    db.prepare(
      `INSERT INTO classes (
        id, course_id, room, schedule, capacity, school_id
      ) VALUES (?, ?, 'Foreign Room', 'Monday', 22, ?)`,
    ).run(foreignClassId, foreignCourseId, OTHER_SCHOOL);
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("classes", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, read, update, and delete classes with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/classes")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/classes")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        room: "Room 100",
        schedule: "MWF 09:00-10:00",
        capacity: 0,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        course_id: courseId,
        course_name: "Class Algebra",
        course_code: `ALG-${RUN_ID}`,
        room: "Room 100",
        schedule: "MWF 09:00-10:00",
        capacity: 0,
        school_id: SCHOOL,
      }),
    });
    const classId = String(createRes.body.data.id);

    const readRes = await request(app)
      .get(`/api/classes/${classId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data).toEqual(
      expect.objectContaining({
        id: classId,
        course_name: "Class Algebra",
      }),
    );

    const updateRes = await request(app)
      .put(`/api/classes/${classId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        room: "",
        schedule: "",
        capacity: 35,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: classId,
        course_id: otherCourseId,
        course_name: "Class Biology",
        room: null,
        schedule: null,
        capacity: 35,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/classes/${classId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: classId },
    });
  });

  it("denies admin class APIs to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/classes")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/classes")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped class access required",
    );
  });

  it("rejects invalid queries, params, bodies, empty updates, and cross-school records", async () => {
    const [unknownQueryRes, invalidIdRes, emptyUpdateRes, invalidCapacityRes] =
      await Promise.all([
        request(app)
          .get("/api/classes?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/classes/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/classes/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
        request(app)
          .post("/api/classes")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            course_id: courseId,
            capacity: 501,
          }),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(invalidCapacityRes.status).toBe(400);

    const crossSchoolCourseRes = await request(app)
      .post("/api/classes")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: foreignCourseId,
      });
    expect(crossSchoolCourseRes.status).toBe(404);

    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/classes/${foreignClassId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/classes/${foreignClassId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ room: "Nope" }),
        request(app)
          .delete(`/api/classes/${foreignClassId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
