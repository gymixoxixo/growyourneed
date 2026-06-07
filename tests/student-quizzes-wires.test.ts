import { readFileSync } from "node:fs";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentQuizzesRouter from "../backend/routes/student/quizzes";
import type {
  StudentPracticeQuiz,
  StudentQuizAttempt,
  StudentQuizAttemptResult,
  StudentQuizStoredQuestion,
} from "../shared/student-quizzes";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-quizzes-wires";
const OTHER_SCHOOL = "test-student-quizzes-wires-other";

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
    name: "Quiz Student",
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

function seedCourse(name: string, schoolId = SCHOOL) {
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
     ) VALUES (?, ?, ?, NULL, 'Quiz course', 3, 'active', ?)`,
  ).run(id, name, `QZ-${id.slice(0, 8)}`, schoolId);
  return id;
}

function enrollStudent({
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
     ) VALUES (?, ?, ?, '2026-01-01', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, status, schoolId);
}

function quizQuestions(): StudentQuizStoredQuestion[] {
  return [
    {
      question: "Which number is prime?",
      options: ["4", "5", "8"],
      correct_index: 1,
      explanation: "Five has no positive divisors other than one and itself.",
    },
    {
      question: "Which value equals 3 x 3?",
      options: ["6", "9", "12"],
      correct_index: 1,
      explanation: null,
    },
  ];
}

function seedQuiz({
  courseId,
  schoolId = SCHOOL,
  title,
  questions = quizQuestions(),
  createdAt = "2026-02-01T10:00:00.000Z",
}: {
  courseId: string;
  schoolId?: string;
  title: string;
  questions?: StudentQuizStoredQuestion[];
  createdAt?: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO practice_quizzes (
       id,
       course_id,
       title,
       questions_json,
       difficulty,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, 'medium', ?, ?, ?)`,
  ).run(
    id,
    courseId,
    title,
    JSON.stringify(questions),
    schoolId,
    createdAt,
    "2026-02-02T10:00:00.000Z",
  );
  return id;
}

function seedMalformedQuiz(courseId: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO practice_quizzes (
       id,
       course_id,
       title,
       questions_json,
       difficulty,
       school_id
     ) VALUES (?, ?, 'Broken Quiz', ?, 'easy', ?)`,
  ).run(id, courseId, "{broken", SCHOOL);
  return id;
}

function seedAttempt({
  quizId,
  studentId,
  schoolId = SCHOOL,
  score = 1,
}: {
  quizId: string;
  studentId: string;
  schoolId?: string;
  score?: number;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO quiz_attempts (
       id,
       quiz_id,
       student_id,
       answers_json,
       score,
       total_questions,
       completed_at,
       school_id
     ) VALUES (?, ?, ?, '[1,0]', ?, 2, '2026-03-01T10:00:00.000Z', ?)`,
  ).run(id, quizId, studentId, score, schoolId);
  return id;
}

describe("student quiz wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/quizzes",
      router: studentQuizzesRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM quiz_attempts WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM practice_quizzes WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only quizzes from the signed-in student's active enrolled courses", async () => {
    const { user, studentId } = createStudentWorkspace(
      `quiz-list-${uuidv4()}@example.com`,
    );
    const { studentId: otherStudentId } = createStudentWorkspace(
      `quiz-other-${uuidv4()}@example.com`,
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      `quiz-other-school-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );

    const activeCourseId = seedCourse("Active Algebra");
    const secondActiveCourseId = seedCourse("Active Geometry");
    const droppedCourseId = seedCourse("Dropped Literature");
    const otherStudentCourseId = seedCourse("Other Student Physics");
    const otherSchoolCourseId = seedCourse("Other School Biology", OTHER_SCHOOL);

    enrollStudent({ studentId, courseId: activeCourseId });
    enrollStudent({ studentId, courseId: secondActiveCourseId });
    enrollStudent({
      studentId,
      courseId: droppedCourseId,
      status: "dropped",
    });
    enrollStudent({ studentId: otherStudentId, courseId: otherStudentCourseId });
    enrollStudent({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
    });

    const olderQuizId = seedQuiz({
      courseId: activeCourseId,
      title: "Algebra Basics",
      createdAt: "2026-02-01T10:00:00.000Z",
    });
    const newerQuizId = seedQuiz({
      courseId: secondActiveCourseId,
      title: "Geometry Angles",
      createdAt: "2026-02-03T10:00:00.000Z",
    });
    seedQuiz({ courseId: droppedCourseId, title: "Dropped Course Quiz" });
    seedQuiz({ courseId: otherStudentCourseId, title: "Other Student Quiz" });
    seedQuiz({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      title: "Other School Quiz",
    });

    const res = await request(app)
      .get("/api/student/quizzes")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const quizzes = (res.body as { data: StudentPracticeQuiz[] }).data;
    expect(quizzes.map((quiz) => quiz.id)).toEqual([newerQuizId, olderQuizId]);
    expect(quizzes[0]).toEqual(
      expect.objectContaining({
        id: newerQuizId,
        course_id: secondActiveCourseId,
        course_name: "Active Geometry",
        question_count: 2,
        difficulty: "medium",
        updated_at: "2026-02-02T10:00:00.000Z",
      }),
    );
    expect(quizzes[0].questions[0]).toEqual({
      question: "Which number is prime?",
      options: ["4", "5", "8"],
      explanation: "Five has no positive divisors other than one and itself.",
    });
    expect("correct_index" in quizzes[0].questions[0]).toBe(false);

    const filtered = await request(app)
      .get(`/api/student/quizzes?course_id=${activeCourseId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(filtered.status).toBe(200);
    expect(
      (filtered.body as { data: StudentPracticeQuiz[] }).data.map(
        (quiz) => quiz.id,
      ),
    ).toEqual([olderQuizId]);

    const invalidQuery = await request(app)
      .get("/api/student/quizzes?course_id=not-a-course-id")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidQuery.status).toBe(400);
  });

  it("creates attempts only for accessible quizzes and validates answers strictly", async () => {
    const { user, studentId } = createStudentWorkspace(
      `quiz-attempt-${uuidv4()}@example.com`,
    );
    const activeCourseId = seedCourse("Attempt Algebra");
    const droppedCourseId = seedCourse("Attempt Dropped");
    enrollStudent({ studentId, courseId: activeCourseId });
    enrollStudent({
      studentId,
      courseId: droppedCourseId,
      status: "dropped",
    });

    const quizId = seedQuiz({ courseId: activeCourseId, title: "Attempt Quiz" });
    const inaccessibleQuizId = seedQuiz({
      courseId: droppedCourseId,
      title: "Inaccessible Quiz",
    });

    const res = await request(app)
      .post(`/api/student/quizzes/${quizId}/attempt`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [1, 0] });

    expect(res.status).toBe(201);
    const attempt = (res.body as { data: StudentQuizAttemptResult }).data;
    expect(attempt).toEqual(
      expect.objectContaining({
        quiz_id: quizId,
        quiz_title: "Attempt Quiz",
        student_id: studentId,
        answers_json: "[1,0]",
        score: 1,
        total_questions: 2,
        school_id: SCHOOL,
        percentage: 50,
      }),
    );
    expect(attempt.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(attempt.completed_at.length).toBeGreaterThan(0);
    expect(attempt.feedback.map((item) => item.correct)).toEqual([true, false]);
    expect(
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM quiz_attempts WHERE quiz_id = ? AND student_id = ?",
        )
        .get(quizId, studentId),
    ).toEqual({ count: 1 });

    const incomplete = await request(app)
      .post(`/api/student/quizzes/${quizId}/attempt`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [1] });
    expect(incomplete.status).toBe(400);

    const outOfRange = await request(app)
      .post(`/api/student/quizzes/${quizId}/attempt`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [99, 1] });
    expect(outOfRange.status).toBe(400);

    const unsupportedBody = await request(app)
      .post(`/api/student/quizzes/${quizId}/attempt`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [1, 1], status: "passed" });
    expect(unsupportedBody.status).toBe(400);

    const unsupportedQuery = await request(app)
      .post(`/api/student/quizzes/${quizId}/attempt?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [1, 1] });
    expect(unsupportedQuery.status).toBe(400);

    const invalidParam = await request(app)
      .post("/api/student/quizzes/not-a-uuid/attempt")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [1, 1] });
    expect(invalidParam.status).toBe(400);

    const inaccessible = await request(app)
      .post(`/api/student/quizzes/${inaccessibleQuizId}/attempt`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ answers: [1, 1] });
    expect(inaccessible.status).toBe(404);
  });

  it("returns only the signed-in student's attempts and enforces role and identity rules", async () => {
    const { user, studentId } = createStudentWorkspace(
      `quiz-results-${uuidv4()}@example.com`,
    );
    const { studentId: otherStudentId } = createStudentWorkspace(
      `quiz-results-other-${uuidv4()}@example.com`,
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      `quiz-results-other-school-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    const admin = createSchoolUser("admin");
    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `quiz-missing-${uuidv4()}@example.com`,
      name: "Missing Quiz Student",
    });

    const courseId = seedCourse("Results Algebra");
    const otherSchoolCourseId = seedCourse("Results Other School", OTHER_SCHOOL);
    enrollStudent({ studentId, courseId });
    enrollStudent({ studentId: otherStudentId, courseId });
    enrollStudent({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
    });

    const quizId = seedQuiz({ courseId, title: "Results Quiz" });
    const otherSchoolQuizId = seedQuiz({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      title: "Other School Results Quiz",
    });
    const ownAttemptId = seedAttempt({ quizId, studentId, score: 2 });
    seedAttempt({ quizId, studentId: otherStudentId, score: 1 });
    seedAttempt({
      schoolId: OTHER_SCHOOL,
      quizId: otherSchoolQuizId,
      studentId: otherSchoolStudentId,
      score: 1,
    });

    const res = await request(app)
      .get("/api/student/quizzes/results")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const attempts = (res.body as { data: StudentQuizAttempt[] }).data;
    expect(attempts.map((attempt) => attempt.id)).toEqual([ownAttemptId]);
    expect(attempts[0]).toEqual(
      expect.objectContaining({
        quiz_id: quizId,
        quiz_title: "Results Quiz",
        student_id: studentId,
        score: 2,
        total_questions: 2,
        school_id: SCHOOL,
      }),
    );

    const invalidResultsQuery = await request(app)
      .get("/api/student/quizzes/results?limit=10")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidResultsQuery.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/student/quizzes")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/quizzes")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);
    expect(missingList.status).toBe(200);
    expect(missingList.body).toEqual({ status: "success", data: [] });

    const missingAttempt = await request(app)
      .post(`/api/student/quizzes/${quizId}/attempt`)
      .set("Authorization", `Bearer ${userWithoutStudent.token}`)
      .send({ answers: [1, 1] });
    expect(missingAttempt.status).toBe(404);
  });

  it("does not silently expose malformed stored quiz data as empty quizzes", async () => {
    const { user, studentId } = createStudentWorkspace(
      `quiz-malformed-${uuidv4()}@example.com`,
    );
    const courseId = seedCourse("Malformed Algebra");
    enrollStudent({ studentId, courseId });
    seedMalformedQuiz(courseId);

    const res = await request(app)
      .get("/api/student/quizzes")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(500);
  });

  it("wires submitted attempts into the quiz results cache from returned data", () => {
    const hook = readFileSync(
      "src/hooks/student/useStudentQuizzes.ts",
      "utf8",
    );

    expect(hook).toContain("function toStudentQuizAttempt");
    expect(hook).toContain("function upsertStudentQuizAttempt");
    expect(hook).toContain("queryClient.setQueryData<StudentQuizAttempt[]>");
    expect(hook).toContain("onSuccess: (attemptResult)");
  });
});
