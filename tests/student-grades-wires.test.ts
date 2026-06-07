import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentGradesRouter from "../backend/routes/student/grades";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-student-grades-wires";
const OTHER_SCHOOL = "test-student-grades-wires-other";

interface StudentGradeResponse {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  grade_category_id: string | null;
  category_name: string | null;
  category_weight: number | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: "published" | "finalized";
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const app = buildApp({
  path: "/api/student/grades",
  router: studentGradesRouter,
});

function cleanStudentGradeTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    cleanTable("grades", schoolId);
    cleanTable("grade_categories", schoolId);
    cleanTable("enrollments", schoolId);
    cleanTable("courses", schoolId);
    cleanTable("students", schoolId);
    cleanTable("users", schoolId);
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
    name: options.name ?? "Grade Student",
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
    email: `student-grades-teacher-${uuidv4()}@test.edu`,
    name: "Student Grades Teacher",
  });
}

function seedCourse(
  schoolId: string,
  teacherId: string,
  name = "Student Algebra",
) {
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
     ) VALUES (?, ?, ?, ?, 'Student grade course', 3, 'active', ?)`,
  ).run(id, name, `SG-${id.slice(0, 8)}`, teacherId, schoolId);
  return id;
}

function seedCategory(
  schoolId: string,
  courseId: string,
  name = "Exam",
  weight = 60,
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO grade_categories (
       id,
       school_id,
       course_id,
       name,
       weight,
       status,
       is_default
     ) VALUES (?, ?, ?, ?, ?, 'active', 0)`,
  ).run(id, schoolId, courseId, name, weight);
  return id;
}

function seedGrade(
  overrides: {
    schoolId?: string;
    studentId: string;
    courseId: string;
    categoryId?: string | null;
    grade?: string;
    score?: number | null;
    weight?: number | null;
    semester?: string | null;
    comments?: string | null;
    publishStatus?: "draft" | "published" | "finalized" | null;
    publishedAt?: string | null;
    finalizedAt?: string | null;
    createdAt?: string;
  },
) {
  const id = uuidv4();
  const schoolId = overrides.schoolId ?? SCHOOL;
  const createdAt = overrides.createdAt ?? "2026-06-01 09:00:00";

  db.prepare(
    `INSERT INTO grades (
       id,
       student_id,
       course_id,
       grade_category_id,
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
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    overrides.studentId,
    overrides.courseId,
    overrides.categoryId ?? null,
    overrides.grade ?? "A",
    overrides.score ?? 95,
    overrides.weight ?? 1,
    overrides.semester ?? "Term 1",
    overrides.comments ?? null,
    overrides.publishStatus === undefined ? "published" : overrides.publishStatus,
    overrides.publishedAt ?? null,
    overrides.finalizedAt ?? null,
    schoolId,
    createdAt,
    createdAt,
  );

  return id;
}

afterEach(() => {
  cleanStudentGradeTables();
});

describe("student grade wires", () => {
  it("lists only the signed-in active student's visible grades in school scope", async () => {
    cleanStudentGradeTables();
    const { user, studentId } = createStudentWorkspace(
      "student-grades-primary@test.edu",
      { name: "Primary Grade Student" },
    );
    const { studentId: classmateId } = createStudentWorkspace(
      "student-grades-classmate@test.edu",
      { name: "Classmate Grade Student" },
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      "student-grades-other-school@test.edu",
      {
        schoolId: OTHER_SCHOOL,
        name: "Other School Grade Student",
      },
    );
    const teacher = seedTeacher();
    const otherTeacher = seedTeacher(OTHER_SCHOOL);
    const courseId = seedCourse(SCHOOL, teacher.id, "Student Algebra");
    const otherCourseId = seedCourse(
      OTHER_SCHOOL,
      otherTeacher.id,
      "Other Algebra",
    );
    const categoryId = seedCategory(SCHOOL, courseId, "Exam", 60);

    const publishedId = seedGrade({
      studentId,
      courseId,
      categoryId,
      grade: "A",
      score: 94,
      weight: 2,
      comments: "Strong exam",
      publishStatus: "published",
      publishedAt: "2026-06-01 10:00:00",
      createdAt: "2026-06-04 10:00:00",
    });
    const finalizedId = seedGrade({
      studentId,
      courseId,
      categoryId,
      grade: "B",
      score: 84,
      publishStatus: "finalized",
      publishedAt: "2026-06-02 10:00:00",
      finalizedAt: "2026-06-03 10:00:00",
      semester: "Term 2",
      createdAt: "2026-06-03 10:00:00",
    });
    const legacyPublishedId = seedGrade({
      studentId,
      courseId,
      categoryId: null,
      grade: "C",
      score: 74,
      publishStatus: null,
      createdAt: "2026-06-02 10:00:00",
    });
    seedGrade({
      studentId,
      courseId,
      categoryId,
      publishStatus: "draft",
      createdAt: "2026-06-05 10:00:00",
    });
    seedGrade({
      studentId: classmateId,
      courseId,
      categoryId,
      publishStatus: "published",
      createdAt: "2026-06-05 09:00:00",
    });
    seedGrade({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherCourseId,
      publishStatus: "published",
      createdAt: "2026-06-05 08:00:00",
    });

    const res = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const grades = res.body.data as StudentGradeResponse[];
    expect(grades.map((grade) => grade.id)).toEqual([
      publishedId,
      finalizedId,
      legacyPublishedId,
    ]);
    expect(grades[0]).toEqual(
      expect.objectContaining({
        id: publishedId,
        student_id: studentId,
        student_name: "Primary Grade Student",
        course_id: courseId,
        course_name: "Student Algebra",
        grade_category_id: categoryId,
        category_name: "Exam",
        category_weight: 60,
        grade: "A",
        score: 94,
        weight: 2,
        comments: "Strong exam",
        publish_status: "published",
        school_id: SCHOOL,
      }),
    );
    expect(grades[1].publish_status).toBe("finalized");
    expect(grades[2]).toEqual(
      expect.objectContaining({
        id: legacyPublishedId,
        category_name: null,
        category_weight: null,
        publish_status: "published",
      }),
    );
  });

  it("applies strict course and semester filters", async () => {
    cleanStudentGradeTables();
    const { user, studentId } = createStudentWorkspace(
      "student-grades-filter@test.edu",
    );
    const teacher = seedTeacher();
    const algebraCourseId = seedCourse(SCHOOL, teacher.id, "Filtered Algebra");
    const scienceCourseId = seedCourse(SCHOOL, teacher.id, "Filtered Science");
    const algebraCategoryId = seedCategory(SCHOOL, algebraCourseId, "Quiz", 20);
    const scienceCategoryId = seedCategory(SCHOOL, scienceCourseId, "Lab", 40);

    const targetId = seedGrade({
      studentId,
      courseId: algebraCourseId,
      categoryId: algebraCategoryId,
      semester: "Term 1",
      createdAt: "2026-06-03 10:00:00",
    });
    seedGrade({
      studentId,
      courseId: algebraCourseId,
      categoryId: algebraCategoryId,
      semester: "Term 2",
      createdAt: "2026-06-02 10:00:00",
    });
    seedGrade({
      studentId,
      courseId: scienceCourseId,
      categoryId: scienceCategoryId,
      semester: "Term 1",
      createdAt: "2026-06-01 10:00:00",
    });

    const filteredRes = await request(app)
      .get(
        `/api/student/grades?course_id=${algebraCourseId}&semester=${encodeURIComponent("Term 1")}`,
      )
      .set("Authorization", `Bearer ${user.token}`);

    expect(filteredRes.status).toBe(200);
    expect(
      (filteredRes.body.data as StudentGradeResponse[]).map(
        (grade) => grade.id,
      ),
    ).toEqual([targetId]);

    const invalidCourseRes = await request(app)
      .get("/api/student/grades?course_id=not-a-course")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidCourseRes.status).toBe(400);

    const unknownQueryRes = await request(app)
      .get("/api/student/grades?student_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);
    expect(unknownQueryRes.status).toBe(400);

    const hiddenStatusFilterRes = await request(app)
      .get("/api/student/grades?publish_status=published")
      .set("Authorization", `Bearer ${user.token}`);
    expect(hiddenStatusFilterRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ course_id: algebraCourseId });
    expect(unsupportedBodyRes.status).toBe(400);

    const longSemesterRes = await request(app)
      .get(`/api/student/grades?semester=${"a".repeat(81)}`)
      .set("Authorization", `Bearer ${user.token}`);
    expect(longSemesterRes.status).toBe(400);
  });

  it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
    cleanStudentGradeTables();
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "student-grades-admin@test.edu",
      name: "Student Grades Admin",
    });
    const missingProfile = createStudentWorkspace(
      "student-grades-missing-profile@test.edu",
      {
        seedStudent: false,
      },
    );
    const inactiveProfile = createStudentWorkspace(
      "student-grades-inactive-profile@test.edu",
      {
        studentStatus: "inactive",
      },
    );

    const adminRes = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingProfileRes = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${missingProfile.user.token}`);
    expect(missingProfileRes.status).toBe(200);
    expect(missingProfileRes.body).toEqual({
      status: "success",
      data: [],
    });

    const inactiveProfileRes = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${inactiveProfile.user.token}`);
    expect(inactiveProfileRes.status).toBe(200);
    expect(inactiveProfileRes.body.data).toEqual([]);
  });
});
