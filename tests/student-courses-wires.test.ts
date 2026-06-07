import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentCoursesRouter from "../backend/routes/student/courses";
import type { StudentCourse } from "../shared/student-courses";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-courses-wires";
const OTHER_SCHOOL = "test-student-courses-wires-other";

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
    name: "Course Student",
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
  name,
  status = "active",
  credits = 3,
}: {
  schoolId?: string;
  teacherId: string | null;
  name: string;
  status?: "active" | "inactive" | "archived";
  credits?: number;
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
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, 'Seeded course', ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    `CRS-${id.slice(0, 8)}`,
    teacherId,
    credits,
    status,
    schoolId,
    "2026-01-01T10:00:00.000Z",
    "2026-01-02T10:00:00.000Z",
  );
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

describe("student course wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/courses",
      router: studentCoursesRouter,
    });
  });

  afterEach(() => {
    db.prepare(
      `DELETE FROM enrollments
       WHERE school_id IN (?, ?)`,
    ).run(SCHOOL, OTHER_SCHOOL);

    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM course_content WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only the signed-in active student's enrolled courses in school scope", async () => {
    const { user, studentId } = createStudentWorkspace(
      `courses-list-${uuidv4()}@example.com`,
    );
    const { studentId: otherStudentId } = createStudentWorkspace(
      `courses-other-${uuidv4()}@example.com`,
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      `courses-other-school-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    const teacher = createSchoolUser("teacher");
    const otherTeacher = createSchoolUser("teacher", OTHER_SCHOOL);

    const activeCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Active Biology",
      credits: 4,
    });
    const completedCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Completed Art",
      status: "inactive",
      credits: 2,
    });
    const droppedCourseId = seedCourse({
      teacherId: null,
      name: "Dropped Music",
      status: "archived",
      credits: 1,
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
      courseId: completedCourseId,
      status: "completed",
    });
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

    const res = await request(app)
      .get("/api/student/courses")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const courses = (res.body as { data: StudentCourse[] }).data;
    expect(courses.map((course) => course.id)).toEqual([
      activeCourseId,
      completedCourseId,
      droppedCourseId,
    ]);
    expect(courses[0]).toEqual(
      expect.objectContaining({
        id: activeCourseId,
        name: "Active Biology",
        teacher_name: "teacher user",
        credits: 4,
        status: "active",
        enrollment_status: "active",
        school_id: SCHOOL,
        updated_at: "2026-01-02T10:00:00.000Z",
      }),
    );
    expect(courses[2]).toEqual(
      expect.objectContaining({
        id: droppedCourseId,
        teacher_id: null,
        teacher_name: null,
        status: "archived",
        enrollment_status: "dropped",
      }),
    );

    const invalidQuery = await request(app)
      .get("/api/student/courses?status=active")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidQuery.status).toBe(400);

    const invalidBody = await request(app)
      .get("/api/student/courses")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "active" });

    expect(invalidBody.status).toBe(400);
  });

  it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
    const admin = createSchoolUser("admin");
    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `courses-missing-${uuidv4()}@example.com`,
      name: "Missing Course Student",
    });

    const adminRes = await request(app)
      .get("/api/student/courses")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingRes = await request(app)
      .get("/api/student/courses")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingRes.status).toBe(200);
    expect(missingRes.body).toEqual({ status: "success", data: [] });
  });
});
