import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import timetableRouter from "../backend/routes/timetable";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-timetable-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-timetable-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-timetable-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let otherTeacherToken: string;
let staffToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let teacherId: string;
let otherTeacherId: string;
let foreignTeacherId: string;
let courseId: string;
let otherCourseId: string;
let foreignCourseId: string;
let foreignSlotId: string;

function seedCourse(
  id: string,
  schoolId: string,
  teacherId: string,
  name: string,
  code: string,
) {
  db.prepare(
    `INSERT INTO courses (
      id, name, code, teacher_id, description, credits, status, school_id
    ) VALUES (?, ?, ?, ?, NULL, 3, 'active', ?)`,
  ).run(id, name, code, teacherId, schoolId);
}

describe("admin timetable APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/timetable", router: timetableRouter });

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
      name: "Timetable Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `other-teacher@${EMAIL_DOMAIN}`,
      name: "Other Teacher",
    });
    otherTeacherId = otherTeacher.id;
    otherTeacherToken = otherTeacher.token;
    const foreignTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
      name: "Foreign Teacher",
    });
    foreignTeacherId = foreignTeacher.id;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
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

    courseId = uuidv4();
    otherCourseId = uuidv4();
    foreignCourseId = uuidv4();
    seedCourse(courseId, SCHOOL, teacherId, "Admin Algebra", `ALG-${RUN_ID}`);
    seedCourse(
      otherCourseId,
      SCHOOL,
      otherTeacherId,
      "Admin Biology",
      `BIO-${RUN_ID}`,
    );
    seedCourse(
      foreignCourseId,
      OTHER_SCHOOL,
      foreignTeacherId,
      "Foreign Course",
      `FOR-${RUN_ID}`,
    );

    foreignSlotId = uuidv4();
    db.prepare(
      `INSERT INTO timetable_slots (
        id, course_id, teacher_id, room, day_of_week, period, start_time,
        end_time, school_id
      ) VALUES (?, ?, ?, 'Foreign Room', 'monday', 1, '08:00', '08:45', ?)`,
    ).run(foreignSlotId, foreignCourseId, foreignTeacherId, OTHER_SCHOOL);
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("timetable_slots", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, read, update, grid, and delete timetable slots", async () => {
    const emptyListRes = await request(app)
      .get("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        teacher_id: teacherId,
        room: "Room 101",
        day_of_week: "monday",
        period: 1,
        start_time: "08:00",
        end_time: "08:45",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        course_id: courseId,
        teacher_id: teacherId,
        room: "Room 101",
        day_of_week: "monday",
        period: 1,
        course_name: "Admin Algebra",
        course_code: `ALG-${RUN_ID}`,
        teacher_name: "Timetable Teacher",
        school_id: SCHOOL,
      }),
    });
    const slotId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get(`/api/timetable?day_of_week=monday&teacher_id=${teacherId}&room=Room%20101`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: slotId, course_name: "Admin Algebra" })],
    });

    const readRes = await request(app)
      .get(`/api/timetable/${slotId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data).toEqual(
      expect.objectContaining({
        id: slotId,
        teacher_name: "Timetable Teacher",
      }),
    );

    const updateRes = await request(app)
      .put(`/api/timetable/${slotId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        room: "Room 202",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: slotId,
        room: "Room 202",
        course_name: "Admin Algebra",
        teacher_name: "Timetable Teacher",
      }),
    );

    const gridRes = await request(app)
      .get("/api/timetable/grid/view")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(gridRes.status).toBe(200);
    expect(gridRes.body.status).toBe("success");
    expect(gridRes.body.data.monday).toEqual([
      expect.objectContaining({ id: slotId, room: "Room 202" }),
    ]);

    const deleteRes = await request(app)
      .delete(`/api/timetable/${slotId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: slotId },
    });
  });

  it("keeps teacher access limited to the signed-in teacher's own slots", async () => {
    const ownCreateRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        course_id: courseId,
        room: "Teacher Room",
        day_of_week: "tuesday",
        period: 2,
        start_time: "09:00",
        end_time: "09:45",
      });
    expect(ownCreateRes.status).toBe(201);
    const ownSlotId = String(ownCreateRes.body.data.id);

    const otherCreateRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        teacher_id: otherTeacherId,
        room: "Other Room",
        day_of_week: "wednesday",
        period: 3,
        start_time: "10:00",
        end_time: "10:45",
      });
    expect(otherCreateRes.status).toBe(201);
    const otherSlotId = String(otherCreateRes.body.data.id);

    const listRes = await request(app)
      .get("/api/timetable")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({ id: ownSlotId, teacher_id: teacherId }),
    ]);

    const gridRes = await request(app)
      .get("/api/timetable/grid/view")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(gridRes.status).toBe(200);
    expect(gridRes.body.data.tuesday).toEqual([
      expect.objectContaining({ id: ownSlotId }),
    ]);
    expect(gridRes.body.data.wednesday).toEqual([]);

    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/timetable/${otherSlotId}`)
          .set("Authorization", `Bearer ${teacherToken}`),
        request(app)
          .put(`/api/timetable/${otherSlotId}`)
          .set("Authorization", `Bearer ${teacherToken}`)
          .send({ room: "Nope" }),
        request(app)
          .delete(`/api/timetable/${otherSlotId}`)
          .set("Authorization", `Bearer ${teacherToken}`),
      ]);
    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });

  it("denies timetable routes to non-admin, non-teacher, and schoolless users", async () => {
    for (const token of [staffToken, studentToken, parentToken, providerToken]) {
      const res = await request(app)
        .get("/api/timetable")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/timetable")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain("School-scoped access required");
  });

  it("rejects invalid timetable params, queries, bodies, and cross-school references", async () => {
    const [unknownQueryRes, invalidDayRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/timetable?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/timetable?day_of_week=funday")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/timetable/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/timetable/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidDayRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidBodyRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        teacher_id: "not-a-uuid",
        room: "Bad Room",
        day_of_week: "monday",
        period: 1,
        start_time: "25:00",
        end_time: "08:45",
      });
    expect(invalidBodyRes.status).toBe(400);

    const crossSchoolCourseRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: foreignCourseId,
        teacher_id: teacherId,
        room: "Cross Room",
        day_of_week: "thursday",
        period: 4,
        start_time: "11:00",
        end_time: "11:45",
      });
    expect(crossSchoolCourseRes.status).toBe(404);

    const crossSchoolTeacherRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        teacher_id: foreignTeacherId,
        room: "Cross Teacher Room",
        day_of_week: "friday",
        period: 5,
        start_time: "12:00",
        end_time: "12:45",
      });
    expect(crossSchoolTeacherRes.status).toBe(404);

    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/timetable/${foreignSlotId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/timetable/${foreignSlotId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ room: "Nope" }),
        request(app)
          .delete(`/api/timetable/${foreignSlotId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);
    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
