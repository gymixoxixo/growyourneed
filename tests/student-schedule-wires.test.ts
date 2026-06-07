import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentScheduleRouter from "../backend/routes/student/schedule";
import type { StudentTimetableSlot } from "../shared/student-schedule";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-schedule-wires";
const OTHER_SCHOOL = "test-student-schedule-wires-other";

let app: ReturnType<typeof buildApp>;

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function createStudentWorkspace(email: string, schoolId = SCHOOL) {
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Schedule Student",
  });
  const studentId = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 10', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function createSchoolUser(role: "admin" | "teacher", schoolId = SCHOOL) {
  seedSchool(schoolId);
  return createTestUser({
    role,
    school_id: schoolId,
    email: `${role}-${uuidv4()}@example.com`,
    name: `${role} user`,
  });
}

function seedCourse({
  schoolId = SCHOOL,
  teacherId,
  name = "Schedule Biology",
}: {
  schoolId?: string;
  teacherId: string | null;
  name?: string;
}) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id,
       name,
       code,
       teacher_id,
       description,
       credits,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'Schedule course', 3, 'active', ?)`,
  ).run(id, name, `SCH-${id.slice(0, 8)}`, teacherId, schoolId);
  return id;
}

function seedEnrollment({
  studentId,
  courseId,
  schoolId = SCHOOL,
  status = "active",
}: {
  studentId: string;
  courseId: string;
  schoolId?: string;
  status?: "active" | "completed" | "dropped" | "suspended";
}) {
  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, '2026-01-10', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, status, schoolId);
}

function seedSlot({
  schoolId = SCHOOL,
  courseId,
  teacherId,
  dayOfWeek,
  period,
  room = "Room 101",
  startTime,
  endTime,
}: {
  schoolId?: string;
  courseId: string | null;
  teacherId: string | null;
  dayOfWeek: "monday" | "tuesday" | "wednesday" | "thursday" | "friday";
  period: number;
  room?: string | null;
  startTime: string;
  endTime: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO timetable_slots (
       id,
       course_id,
       teacher_id,
       room,
       day_of_week,
       period,
       start_time,
       end_time,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    courseId,
    teacherId,
    room,
    dayOfWeek,
    period,
    startTime,
    endTime,
    schoolId,
    "2026-02-01T10:00:00.000Z",
    "2026-02-02T10:00:00.000Z",
  );
  return id;
}

describe("student schedule wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/schedule",
      router: studentScheduleRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM timetable_slots WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("returns timetable slots only for active courses enrolled by the signed-in student", async () => {
    const { user, studentId } = createStudentWorkspace(
      `schedule-list-${uuidv4()}@example.com`,
    );
    const { studentId: otherStudentId } = createStudentWorkspace(
      `schedule-other-${uuidv4()}@example.com`,
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      `schedule-other-school-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    const teacher = createSchoolUser("teacher");
    const otherTeacher = createSchoolUser("teacher", OTHER_SCHOOL);

    const activeCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Active Biology",
    });
    const droppedCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Dropped History",
    });
    const otherStudentCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Other Student Math",
    });
    const otherSchoolCourseId = seedCourse({
      schoolId: OTHER_SCHOOL,
      teacherId: otherTeacher.id,
      name: "Other School Literature",
    });

    seedEnrollment({ studentId, courseId: activeCourseId });
    seedEnrollment({
      studentId,
      courseId: droppedCourseId,
      status: "dropped",
    });
    seedEnrollment({
      studentId: otherStudentId,
      courseId: otherStudentCourseId,
    });
    seedEnrollment({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
    });

    const mondayFirstId = seedSlot({
      courseId: activeCourseId,
      teacherId: teacher.id,
      dayOfWeek: "monday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
    const mondaySecondId = seedSlot({
      courseId: activeCourseId,
      teacherId: teacher.id,
      dayOfWeek: "monday",
      period: 2,
      startTime: "09:00",
      endTime: "09:45",
      room: null,
    });
    const wednesdayId = seedSlot({
      courseId: activeCourseId,
      teacherId: teacher.id,
      dayOfWeek: "wednesday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
    seedSlot({
      courseId: droppedCourseId,
      teacherId: teacher.id,
      dayOfWeek: "tuesday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
    seedSlot({
      courseId: otherStudentCourseId,
      teacherId: teacher.id,
      dayOfWeek: "thursday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
    seedSlot({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      teacherId: otherTeacher.id,
      dayOfWeek: "friday",
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
    seedSlot({
      courseId: null,
      teacherId: teacher.id,
      dayOfWeek: "monday",
      period: 3,
      startTime: "10:00",
      endTime: "10:45",
    });

    const res = await request(app)
      .get("/api/student/schedule")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const slots = (res.body as { data: StudentTimetableSlot[] }).data;
    expect(slots.map((slot) => slot.id)).toEqual([
      mondayFirstId,
      mondaySecondId,
      wednesdayId,
    ]);
    expect(slots[0]).toEqual(
      expect.objectContaining({
        id: mondayFirstId,
        course_id: activeCourseId,
        course_name: "Active Biology",
        teacher_name: "teacher user",
        day_of_week: "monday",
        period: 1,
        room: "Room 101",
        school_id: SCHOOL,
        updated_at: "2026-02-02T10:00:00.000Z",
      }),
    );
    expect(slots[1].room).toBeNull();

    const invalidQuery = await request(app)
      .get("/api/student/schedule?day_of_week=monday")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidQuery.status).toBe(400);

    const invalidBody = await request(app)
      .get("/api/student/schedule")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ day_of_week: "monday" });

    expect(invalidBody.status).toBe(400);
  });

  it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
    const admin = createSchoolUser("admin");
    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `schedule-missing-${uuidv4()}@example.com`,
      name: "Missing Schedule Student",
    });

    const adminRes = await request(app)
      .get("/api/student/schedule")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingRes = await request(app)
      .get("/api/student/schedule")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingRes.status).toBe(200);
    expect(missingRes.body).toEqual({ status: "success", data: [] });
  });
});
