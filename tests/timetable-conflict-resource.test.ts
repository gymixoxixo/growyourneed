import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentScheduleRouter from "../backend/routes/parent/schedule";
import scheduleRouter from "../backend/routes/schedule";
import studentScheduleRouter from "../backend/routes/student/schedule";
import teacherScheduleRouter from "../backend/routes/teacher/schedule";
import timetableRouter from "../backend/routes/timetable";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-timetable-conflict-school";
const DAY = "monday";

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let otherTeacherToken: string;
let studentToken: string;
let parentToken: string;
let teacherId: string;
let otherTeacherId: string;
let parentId: string;
let parentEmail: string;
let studentId: string;
let courseId: string;
let otherCourseId: string;
let firstSlotId: string;

function cleanTimetableConflictTables() {
  cleanTable("schedule", SCHOOL);
  cleanTable("timetable_slots", SCHOOL);
  cleanTable("guardian_student_relationships", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

describe("Timetable conflict and resource management", () => {
  beforeAll(() => {
    cleanTimetableConflictTables();

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "timetable-admin@test.edu",
      name: "Timetable Admin",
    }).token;

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "timetable-teacher@test.edu",
      name: "Timetable Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;

    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "timetable-other-teacher@test.edu",
      name: "Other Timetable Teacher",
    });
    otherTeacherId = otherTeacher.id;
    otherTeacherToken = otherTeacher.token;

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "timetable-parent@test.edu",
      name: "Timetable Parent",
    });
    parentId = parent.id;
    parentEmail = parent.email;
    parentToken = parent.token;

    studentId = uuidv4();
    courseId = uuidv4();
    otherCourseId = uuidv4();

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 9', 'active', ?, ?, ?)`,
    ).run(
      studentId,
      "Timetable Student",
      "timetable-student@test.edu",
      "Timetable Parent",
      parentEmail,
      SCHOOL,
    );

    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "timetable-student@test.edu",
      name: "Timetable Student",
    }).token;

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Conflict Algebra', ?, ?, 'Conflict course', 3, 'active', ?),
                (?, 'Conflict Biology', ?, ?, 'Second conflict course', 3, 'active', ?)`,
    ).run(
      courseId,
      `TCA-${courseId.slice(0, 8)}`,
      teacherId,
      SCHOOL,
      otherCourseId,
      `TCB-${otherCourseId.slice(0, 8)}`,
      otherTeacherId,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
    ).run(uuidv4(), studentId, courseId, SCHOOL);

    db.prepare(
      `INSERT INTO guardian_student_relationships (
         id, school_id, student_id, guardian_user_id, guardian_email,
         guardian_name, relationship, can_view_schedule, status
       ) VALUES (?, ?, ?, ?, ?, ?, 'parent', 1, 'active')`,
    ).run(
      uuidv4(),
      SCHOOL,
      studentId,
      parentId,
      parentEmail,
      "Timetable Parent",
    );

    app = buildApp(
      { path: "/api/timetable", router: timetableRouter },
      { path: "/api/schedule", router: scheduleRouter },
      { path: "/api/teacher/schedule", router: teacherScheduleRouter },
      { path: "/api/student/schedule", router: studentScheduleRouter },
      { path: "/api/parent/schedule", router: parentScheduleRouter },
    );
  });

  afterAll(() => {
    cleanTimetableConflictTables();
  });

  it("rejects teacher, room, and course conflicts for overlapping slots", async () => {
    const createRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        teacher_id: teacherId,
        room: "Lab 1",
        day_of_week: DAY,
        period: 1,
        start_time: "08:00",
        end_time: "08:45",
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.day_of_week).toBe(DAY);
    firstSlotId = createRes.body.data.id;

    const teacherConflictRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        teacher_id: teacherId,
        room: "Lab 2",
        day_of_week: DAY,
        period: 2,
        start_time: "08:15",
        end_time: "09:00",
      });
    expect(teacherConflictRes.status).toBe(409);
    expect(teacherConflictRes.body.message).toContain("Teacher already has");

    const roomConflictRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        teacher_id: otherTeacherId,
        room: " lab 1 ",
        day_of_week: DAY,
        period: 2,
        start_time: "08:15",
        end_time: "09:00",
      });
    expect(roomConflictRes.status).toBe(409);
    expect(roomConflictRes.body.message).toContain("Room already booked");

    const courseConflictRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        teacher_id: otherTeacherId,
        room: "Lab 3",
        day_of_week: DAY,
        period: 2,
        start_time: "08:15",
        end_time: "09:00",
      });
    expect(courseConflictRes.status).toBe(409);
    expect(courseConflictRes.body.message).toContain("Course already has");
  });

  it("allows non-overlapping room reuse and blocks conflicting updates", async () => {
    const laterSlotRes = await request(app)
      .post("/api/timetable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        teacher_id: otherTeacherId,
        room: "Lab 1",
        day_of_week: DAY,
        period: 3,
        start_time: "09:05",
        end_time: "09:50",
      });
    expect(laterSlotRes.status).toBe(201);

    const conflictingUpdateRes = await request(app)
      .put(`/api/timetable/${laterSlotRes.body.data.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        teacher_id: otherTeacherId,
        room: "Lab 1",
        day_of_week: DAY,
        period: 2,
        start_time: "08:10",
        end_time: "08:40",
      });
    expect(conflictingUpdateRes.status).toBe(409);
    expect(conflictingUpdateRes.body.message).toContain("Room already booked");
  });

  it("keeps teacher access limited to the teacher's own timetable", async () => {
    const teacherListRes = await request(app)
      .get("/api/timetable")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(teacherListRes.status).toBe(200);
    expect(teacherListRes.body.data).toHaveLength(1);
    expect(teacherListRes.body.data[0].teacher_id).toBe(teacherId);

    const otherTeacherUpdateRes = await request(app)
      .put(`/api/timetable/${firstSlotId}`)
      .set("Authorization", `Bearer ${otherTeacherToken}`)
      .send({
        course_id: courseId,
        teacher_id: otherTeacherId,
        room: "Lab 4",
        day_of_week: DAY,
        period: 4,
        start_time: "10:00",
        end_time: "10:45",
      });
    expect(otherTeacherUpdateRes.status).toBe(404);

    const teacherScheduleRes = await request(app)
      .get("/api/teacher/schedule")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(teacherScheduleRes.status).toBe(200);
    expect(teacherScheduleRes.body.data).toHaveLength(1);
    expect(teacherScheduleRes.body.data[0].id).toBe(firstSlotId);
  });

  it("serves enrolled student and authorized parent schedules from timetable slots", async () => {
    const studentRes = await request(app)
      .get("/api/student/schedule")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(200);
    expect(studentRes.body.data).toHaveLength(1);
    expect(studentRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: firstSlotId,
        course_id: courseId,
        teacher_id: teacherId,
      }),
    );

    const parentRes = await request(app)
      .get("/api/parent/schedule")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(parentRes.status).toBe(200);
    expect(parentRes.body.data).toHaveLength(1);
    expect(parentRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: firstSlotId,
        student_id: studentId,
        course_id: courseId,
      }),
    );
  });

  it("applies the same overlap checks to the legacy schedule route", async () => {
    const createRes = await request(app)
      .post("/api/schedule")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: courseId,
        teacher_id: teacherId,
        room: "Room 20",
        day_of_week: "tuesday",
        start_time: "10:00",
        end_time: "10:45",
      });
    expect(createRes.status).toBe(201);

    const conflictRes = await request(app)
      .post("/api/schedule")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: otherCourseId,
        teacher_id: otherTeacherId,
        room: "ROOM 20",
        day_of_week: "tuesday",
        start_time: "10:15",
        end_time: "11:00",
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.message).toContain("Room already booked");
  });
});
