import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import coursesRouter from "../backend/routes/courses";
import scheduleRouter from "../backend/routes/schedule";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-course-schedule-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-course-schedule-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-course-schedule-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let otherTeacherToken: string;
let studentToken: string;
let parentToken: string;
let teacherId: string;
let otherTeacherId: string;
let foreignTeacherId: string;
let foreignCourseId: string;
let courseId: string;

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function insertCourse(params: {
  id: string;
  schoolId: string;
  teacherId: string;
  name: string;
  code: string;
}) {
  db.prepare(
    `INSERT INTO courses (
       id, name, code, teacher_id, description, credits, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    params.name,
    params.code,
    params.teacherId,
    null,
    1,
    "active",
    params.schoolId,
  );
}

describe("admin course and schedule foundation APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/courses", router: coursesRouter },
      { path: "/api/schedule", router: scheduleRouter },
    );

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
      name: "Course Teacher",
    });
    teacherToken = teacher.token;
    teacherId = teacher.id;
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `other-teacher@${EMAIL_DOMAIN}`,
      name: "Other Course Teacher",
    });
    otherTeacherToken = otherTeacher.token;
    otherTeacherId = otherTeacher.id;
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
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless@${EMAIL_DOMAIN}`,
    }).token;

    const foreignTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
      name: "Foreign Teacher",
    });
    foreignTeacherId = foreignTeacher.id;
    foreignCourseId = uuidv4();
    insertCourse({
      id: foreignCourseId,
      schoolId: OTHER_SCHOOL,
      teacherId: foreignTeacherId,
      name: "Foreign Course",
      code: `FOREIGN-${RUN_ID}`,
    });
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("schedule", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("lets school admins create, list, update, and delete course records", async () => {
    const createRes = await request(app)
      .post("/api/courses")
      .set(auth(adminToken))
      .send({
        name: "Admin Algebra",
        code: `ALG-${RUN_ID}`,
        teacher_id: teacherId,
        description: "",
        credits: 0,
        status: "active",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Admin Algebra",
        code: `ALG-${RUN_ID}`,
        teacher_id: teacherId,
        teacher_name: "Course Teacher",
        description: null,
        credits: 0,
        status: "active",
        school_id: SCHOOL,
      }),
    });
    courseId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/courses")
      .query({ status: "active", search: "Algebra" })
      .set(auth(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: courseId })],
    });
    expect(listRes.body).not.toHaveProperty("results");

    const updateRes = await request(app)
      .put(`/api/courses/${courseId}`)
      .set(auth(adminToken))
      .send({
        description: "Updated course description",
        credits: 3,
        status: "inactive",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: courseId,
        name: "Admin Algebra",
        code: `ALG-${RUN_ID}`,
        description: "Updated course description",
        credits: 3,
        status: "inactive",
      }),
    );

    const disposableCreateRes = await request(app)
      .post("/api/courses")
      .set(auth(adminToken))
      .send({
        name: "Disposable Course",
        code: `DISP-${RUN_ID}`,
      });
    const disposableId = String(disposableCreateRes.body.data.id);

    const deleteRes = await request(app)
      .delete(`/api/courses/${disposableId}`)
      .set(auth(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: disposableId },
    });
  });

  it("hardens course access, validation, and school scoping", async () => {
    const teacherListRes = await request(app)
      .get("/api/courses")
      .set(auth(teacherToken));
    expect(teacherListRes.status).toBe(200);

    for (const token of [studentToken, parentToken]) {
      const deniedRes = await request(app).get("/api/courses").set(auth(token));
      expect(deniedRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/courses")
      .set(auth(schoollessAdminToken));
    expect(schoollessRes.status).toBe(403);

    const invalidCases = await Promise.all([
      request(app).get("/api/courses?unexpected=1").set(auth(adminToken)),
      request(app).get("/api/courses?status=paused").set(auth(adminToken)),
      request(app).get("/api/courses/not-a-uuid").set(auth(adminToken)),
      request(app)
        .put(`/api/courses/${courseId}`)
        .set(auth(adminToken))
        .send({}),
      request(app)
        .post("/api/courses")
        .set(auth(adminToken))
        .send({ name: "Bad", code: `BAD-${RUN_ID}`, department: "Unsupported" }),
      request(app)
        .post("/api/courses")
        .set(auth(adminToken))
        .send({
          name: "Foreign Teacher Course",
          code: `FTC-${RUN_ID}`,
          teacher_id: foreignTeacherId,
        }),
      request(app)
        .get(`/api/courses/${foreignCourseId}`)
        .set(auth(adminToken)),
    ]);

    expect(invalidCases.map((res) => res.status)).toEqual([
      400,
      400,
      400,
      400,
      400,
      404,
      404,
    ]);
  });

  it("lets school admins create, list, update, and delete schedule entries", async () => {
    const createRes = await request(app)
      .post("/api/schedule")
      .set(auth(adminToken))
      .send({
        course_id: courseId,
        teacher_id: teacherId,
        room: "Room 10",
        day_of_week: "monday",
        start_time: "09:00",
        end_time: "09:45",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        course_id: courseId,
        teacher_id: teacherId,
        course_name: "Admin Algebra",
        teacher_name: "Course Teacher",
        room: "Room 10",
        day_of_week: "monday",
        school_id: SCHOOL,
      }),
    });
    const scheduleId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/schedule")
      .query({ day_of_week: "monday", room: "room 10" })
      .set(auth(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: scheduleId })],
    });
    expect(listRes.body).not.toHaveProperty("results");

    const updateRes = await request(app)
      .put(`/api/schedule/${scheduleId}`)
      .set(auth(adminToken))
      .send({ room: "Room 11" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: scheduleId,
        room: "Room 11",
        course_name: "Admin Algebra",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/schedule/${scheduleId}`)
      .set(auth(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: scheduleId },
    });
  });

  it("hardens schedule access, validation, ownership, and school scoping", async () => {
    const createRes = await request(app)
      .post("/api/schedule")
      .set(auth(adminToken))
      .send({
        course_id: courseId,
        teacher_id: teacherId,
        room: "Room 20",
        day_of_week: "tuesday",
        start_time: "10:00",
        end_time: "10:45",
      });
    const scheduleId = String(createRes.body.data.id);

    const otherTeacherReadRes = await request(app)
      .get(`/api/schedule/${scheduleId}`)
      .set(auth(otherTeacherToken));
    expect(otherTeacherReadRes.status).toBe(404);

    const teacherListRes = await request(app)
      .get("/api/schedule")
      .set(auth(teacherToken));
    expect(teacherListRes.status).toBe(200);
    expect(teacherListRes.body.data).toEqual([
      expect.objectContaining({ id: scheduleId, teacher_id: teacherId }),
    ]);

    for (const token of [studentToken, parentToken]) {
      const deniedRes = await request(app).get("/api/schedule").set(auth(token));
      expect(deniedRes.status).toBe(403);
    }

    const invalidCases = await Promise.all([
      request(app).get("/api/schedule?unexpected=1").set(auth(adminToken)),
      request(app).get("/api/schedule?day_of_week=weekday").set(auth(adminToken)),
      request(app).get("/api/schedule/not-a-uuid").set(auth(adminToken)),
      request(app)
        .put(`/api/schedule/${scheduleId}`)
        .set(auth(adminToken))
        .send({}),
      request(app)
        .post("/api/schedule")
        .set(auth(adminToken))
        .send({
          course_id: foreignCourseId,
          teacher_id: teacherId,
          day_of_week: "wednesday",
          start_time: "12:00",
          end_time: "12:45",
        }),
      request(app)
        .post("/api/schedule")
        .set(auth(adminToken))
        .send({
          course_id: courseId,
          teacher_id: foreignTeacherId,
          day_of_week: "wednesday",
          start_time: "12:00",
          end_time: "12:45",
        }),
    ]);

    expect(invalidCases.map((res) => res.status)).toEqual([
      400,
      400,
      400,
      400,
      404,
      404,
    ]);
  });
});
