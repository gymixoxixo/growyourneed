import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentStandardsRouter from "../backend/routes/student/standards";
import type { StudentStandardMastery } from "../shared/student-standards";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-standards-wires";
const OTHER_SCHOOL = "test-student-standards-wires-other";

const app = buildApp({
  path: "/api/student/standards",
  router: studentStandardsRouter,
});

function cleanStudentStandardsTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM grades WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM grade_categories WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

function createStudentWorkspace(
  email: string,
  options: {
    schoolId?: string;
    studentStatus?: "active" | "inactive" | "graduated" | "transferred";
    seedStudent?: boolean;
    name?: string;
  } = {},
) {
  const schoolId = options.schoolId ?? SCHOOL;
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: options.name ?? "Standards Student",
  });
  const studentId = uuidv4();

  if (options.seedStudent ?? true) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, ?)`,
    ).run(
      studentId,
      user.name,
      email,
      options.studentStatus ?? "active",
      schoolId,
    );
  }

  return { user, studentId };
}

function seedTeacher(schoolId = SCHOOL) {
  return createTestUser({
    role: "teacher",
    school_id: schoolId,
    email: `student-standards-teacher-${uuidv4()}@test.edu`,
    name: "Student Standards Teacher",
  });
}

function seedCourse({
  schoolId = SCHOOL,
  teacherId,
  name,
}: {
  schoolId?: string;
  teacherId: string;
  name: string;
}) {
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
     ) VALUES (?, ?, ?, ?, 'Student standards course', 3, 'active', ?)`,
  ).run(id, name, `STD-${id.slice(0, 8)}`, teacherId, schoolId);
  return id;
}

function seedGrade({
  schoolId = SCHOOL,
  studentId,
  courseId,
  score,
  publishStatus,
  createdAt = "2026-06-01 09:00:00",
}: {
  schoolId?: string;
  studentId: string;
  courseId: string;
  score?: number | null;
  publishStatus?: "draft" | "published" | "finalized" | null;
  createdAt?: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO grades (
       id,
       student_id,
       course_id,
       grade,
       score,
       weight,
       semester,
       comments,
       publish_status,
       published_at,
       finalized_at,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, 'A', ?, 1, 'Term 1', NULL, ?, NULL, NULL, ?, ?, ?)`,
  ).run(
    id,
    studentId,
    courseId,
    score === undefined ? 95 : score,
    publishStatus === undefined ? "published" : publishStatus,
    schoolId,
    createdAt,
    createdAt,
  );
  return id;
}

afterEach(() => {
  cleanStudentStandardsTables();
});

describe("student standards wires", () => {
  it("derives mastery only from the signed-in student's visible grades in school scope", async () => {
    cleanStudentStandardsTables();
    const { user, studentId } = createStudentWorkspace(
      "student-standards-primary@test.edu",
      { name: "Primary Standards Student" },
    );
    const { studentId: classmateId } = createStudentWorkspace(
      "student-standards-classmate@test.edu",
      { name: "Classmate Standards Student" },
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      "student-standards-other-school@test.edu",
      {
        schoolId: OTHER_SCHOOL,
        name: "Other School Standards Student",
      },
    );
    const teacher = seedTeacher();
    const otherTeacher = seedTeacher(OTHER_SCHOOL);
    const algebraCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Algebra Standards",
    });
    const biologyCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Biology Standards",
    });
    const clinicCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Clinic Standards",
    });
    const draftOnlyCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Draft Standards",
    });
    const otherSchoolCourseId = seedCourse({
      schoolId: OTHER_SCHOOL,
      teacherId: otherTeacher.id,
      name: "Other School Standards",
    });

    seedGrade({
      studentId,
      courseId: algebraCourseId,
      score: 90,
      publishStatus: "published",
    });
    seedGrade({
      studentId,
      courseId: algebraCourseId,
      score: 80,
      publishStatus: "finalized",
    });
    seedGrade({
      studentId,
      courseId: algebraCourseId,
      score: 20,
      publishStatus: "draft",
    });
    seedGrade({
      studentId,
      courseId: biologyCourseId,
      score: 92,
      publishStatus: null,
    });
    seedGrade({
      studentId,
      courseId: clinicCourseId,
      score: null,
      publishStatus: "published",
    });
    seedGrade({
      studentId,
      courseId: draftOnlyCourseId,
      score: 100,
      publishStatus: "draft",
    });
    seedGrade({
      studentId: classmateId,
      courseId: algebraCourseId,
      score: 55,
      publishStatus: "published",
    });
    seedGrade({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
      score: 100,
      publishStatus: "published",
    });

    const res = await request(app)
      .get("/api/student/standards")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const standards = res.body.data as StudentStandardMastery[];
    expect(standards.map((standard) => standard.course_id)).toEqual([
      algebraCourseId,
      biologyCourseId,
      clinicCourseId,
    ]);
    expect(standards[0]).toEqual({
      course_id: algebraCourseId,
      course_name: "Algebra Standards",
      avg_score: 85,
      mastery_level: "proficient",
      grade_count: 2,
    });
    expect(standards[1]).toEqual({
      course_id: biologyCourseId,
      course_name: "Biology Standards",
      avg_score: 92,
      mastery_level: "mastered",
      grade_count: 1,
    });
    expect(standards[2]).toEqual({
      course_id: clinicCourseId,
      course_name: "Clinic Standards",
      avg_score: null,
      mastery_level: "not-started",
      grade_count: 1,
    });
  });

  it("applies strict query validation", async () => {
    cleanStudentStandardsTables();
    const { user } = createStudentWorkspace(
      "student-standards-validation@test.edu",
    );

    const courseFilterRes = await request(app)
      .get(`/api/student/standards?course_id=${uuidv4()}`)
      .set("Authorization", `Bearer ${user.token}`);
    expect(courseFilterRes.status).toBe(400);

    const studentFilterRes = await request(app)
      .get("/api/student/standards?student_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);
    expect(studentFilterRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/standards")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ course_id: uuidv4() });
    expect(unsupportedBodyRes.status).toBe(400);
  });

  it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
    cleanStudentStandardsTables();
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "student-standards-admin@test.edu",
      name: "Student Standards Admin",
    });
    const missingProfile = createStudentWorkspace(
      "student-standards-missing-profile@test.edu",
      {
        seedStudent: false,
      },
    );
    const inactiveProfile = createStudentWorkspace(
      "student-standards-inactive-profile@test.edu",
      {
        studentStatus: "inactive",
      },
    );

    const adminRes = await request(app)
      .get("/api/student/standards")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingProfileRes = await request(app)
      .get("/api/student/standards")
      .set("Authorization", `Bearer ${missingProfile.user.token}`);
    expect(missingProfileRes.status).toBe(200);
    expect(missingProfileRes.body).toEqual({
      status: "success",
      data: [],
    });

    const inactiveProfileRes = await request(app)
      .get("/api/student/standards")
      .set("Authorization", `Bearer ${inactiveProfile.user.token}`);
    expect(inactiveProfileRes.status).toBe(200);
    expect(inactiveProfileRes.body).toEqual({
      status: "success",
      data: [],
    });
  });
});
