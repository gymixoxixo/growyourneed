import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import academicsRouter from "../backend/routes/academics";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-academics-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-academics-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-academics-${RUN_ID}.test`;
const ATTENDANCE_DATE = new Date().toISOString().slice(0, 10);

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let teacherId: string;
let foreignTeacherId: string;
let studentId: string;
let foreignStudentId: string;
let courseId: string;
let foreignCourseId: string;
let enrollmentId: string;
let gradeId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedStudent(id: string, schoolId: string, name: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, '10', 'active', 'Guardian', ?, ?)`,
  ).run(
    id,
    name,
    `${id}@${EMAIL_DOMAIN}`,
    `guardian-${id}@${EMAIL_DOMAIN}`,
    schoolId,
  );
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
     ) VALUES (?, ?, ?, ?, 'Course description', 3, 'active', ?)`,
  ).run(id, name, code, ownerTeacherId, schoolId);
}

function seedEnrollment(
  id: string,
  schoolId: string,
  enrolledStudentId: string,
  enrolledCourseId: string,
) {
  db.prepare(
    `INSERT INTO enrollments (
       id, student_id, course_id, enrollment_date, status, notes, school_id
     ) VALUES (?, ?, ?, '2026-01-15', 'active', 'Current enrollment', ?)`,
  ).run(id, enrolledStudentId, enrolledCourseId, schoolId);
}

function seedGrade(
  id: string,
  schoolId: string,
  gradedStudentId: string,
  gradedCourseId: string,
  grade: string,
  score: number,
) {
  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, score, weight, semester,
       comments, publish_status, published_at, school_id
     ) VALUES (?, ?, ?, ?, ?, 1, 'Term 1', 'Recorded grade', 'published', ?, ?)`,
  ).run(
    id,
    gradedStudentId,
    gradedCourseId,
    grade,
    score,
    new Date().toISOString(),
    schoolId,
  );
}

function seedAttendance(
  schoolId: string,
  attendedStudentId: string,
  status: "present" | "absent" | "late" | "excused",
) {
  db.prepare(
    `INSERT INTO attendance (
       id, student_id, date, status, school_id
     ) VALUES (?, ?, ?, ?, ?)`,
  ).run(uuidv4(), attendedStudentId, ATTENDANCE_DATE, status, schoolId);
}

describe("admin academics APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/academics", router: academicsRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless-admin@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
      name: "Ada Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;
    const foreignTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
      name: "Foreign Teacher",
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
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 1,
      email: `provider@${EMAIL_DOMAIN}`,
    }).token;

    studentId = uuidv4();
    foreignStudentId = uuidv4();
    courseId = uuidv4();
    foreignCourseId = uuidv4();
    enrollmentId = uuidv4();
    gradeId = uuidv4();

    seedStudent(studentId, SCHOOL, "Ada Academics");
    seedStudent(foreignStudentId, OTHER_SCHOOL, "Foreign Academics");
    seedCourse(
      courseId,
      SCHOOL,
      teacherId,
      "Admin Academics Algebra",
      `ACA-${RUN_ID}`,
    );
    seedCourse(
      foreignCourseId,
      OTHER_SCHOOL,
      foreignTeacherId,
      "Foreign Academics Algebra",
      `ACF-${RUN_ID}`,
    );
    seedEnrollment(enrollmentId, SCHOOL, studentId, courseId);
    seedEnrollment(uuidv4(), OTHER_SCHOOL, foreignStudentId, foreignCourseId);
    seedGrade(gradeId, SCHOOL, studentId, courseId, "90", 90);
    seedGrade(uuidv4(), OTHER_SCHOOL, foreignStudentId, foreignCourseId, "10", 10);
    seedAttendance(SCHOOL, studentId, "present");
    seedAttendance(SCHOOL, studentId, "absent");
    seedAttendance(OTHER_SCHOOL, foreignStudentId, "present");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("attendance", schoolId);
      cleanTable("grades", schoolId);
      cleanTable("enrollments", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns school-scoped overview data in the success envelope for admins", async () => {
    const res = await request(app)
      .get("/api/academics")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: {
        courses: [
          expect.objectContaining({
            id: courseId,
            name: "Admin Academics Algebra",
            code: `ACA-${RUN_ID}`,
            teacher_id: teacherId,
            teacher_name: "Ada Teacher",
            description: "Course description",
            credits: 3,
            status: "active",
            school_id: SCHOOL,
            enrolled_count: 1,
          }),
        ],
        grade_distribution: [
          {
            course_id: courseId,
            course_name: "Admin Academics Algebra",
            average_grade: 90,
            total_grades: 1,
          },
        ],
        attendance_summary: [
          { status: "absent", count: 1 },
          { status: "present", count: 1 },
        ],
      },
    });
    expect(
      res.body.data.courses.some(
        (course: { school_id: string }) => course.school_id === OTHER_SCHOOL,
      ),
    ).toBe(false);
  });

  it("returns a same-school student academic record only", async () => {
    const res = await request(app)
      .get(`/api/academics/student/${studentId}`)
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: {
        enrollments: [
          expect.objectContaining({
            id: enrollmentId,
            student_id: studentId,
            course_id: courseId,
            status: "active",
            notes: "Current enrollment",
            school_id: SCHOOL,
            course_name: "Admin Academics Algebra",
          }),
        ],
        grades: [
          expect.objectContaining({
            id: gradeId,
            student_id: studentId,
            course_id: courseId,
            grade: "90",
            score: 90,
            weight: 1,
            semester: "Term 1",
            comments: "Recorded grade",
            publish_status: "published",
            school_id: SCHOOL,
            course_name: "Admin Academics Algebra",
          }),
        ],
        attendance: [
          { status: "absent", count: 1 },
          { status: "present", count: 1 },
        ],
      },
    });
  });

  it("denies academics APIs to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const overviewRes = await request(app)
        .get("/api/academics")
        .set(authHeader(token));
      const studentRes = await request(app)
        .get(`/api/academics/student/${studentId}`)
        .set(authHeader(token));

      expect(overviewRes.status).toBe(403);
      expect(studentRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/academics")
      .set(authHeader(schoollessAdminToken));
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/academics");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid inputs and cross-school student lookups", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/academics?unexpected=1")
      .set(authHeader(adminToken));
    const invalidUuidRes = await request(app)
      .get("/api/academics/student/not-a-uuid")
      .set(authHeader(adminToken));
    const crossSchoolRes = await request(app)
      .get(`/api/academics/student/${foreignStudentId}`)
      .set(authHeader(adminToken));

    expect(invalidQueryRes.status).toBe(400);
    expect(invalidUuidRes.status).toBe(400);
    expect(crossSchoolRes.status).toBe(404);
    expect(crossSchoolRes.body.message).toContain("Student not found");
  });
});
