import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  studentQuizAttemptCreateSchema,
  studentQuizAttemptParamsSchema,
  studentQuizListQuerySchema,
  studentQuizResultsQuerySchema,
} from "../backend/validations";
import {
  STUDENT_QUIZ_RESULTS_QUERY_KEY,
  STUDENT_QUIZZES_QUERY_KEY,
  type StudentQuizAttemptListResponse,
  type StudentQuizAttemptResponse,
  type StudentQuizListResponse,
} from "../src/hooks/student/useStudentQuizzes";
import {
  studentQuizDifficulties,
  studentQuizMaxAnswers,
} from "../shared/student-quizzes";

describe("student quiz contracts", () => {
  it("uses student-specific quiz query keys", () => {
    expect(STUDENT_QUIZZES_QUERY_KEY).toEqual(["student-quizzes"]);
    expect(STUDENT_QUIZ_RESULTS_QUERY_KEY).toEqual(["student-quiz-results"]);
  });

  it("keeps quiz difficulty and answer limits aligned with validation", () => {
    expect(studentQuizDifficulties).toEqual(["easy", "medium", "hard"]);
    expect(studentQuizMaxAnswers).toBe(200);
  });

  it("models quiz list, attempts, and attempt result responses as success envelopes", () => {
    const listResponse: StudentQuizListResponse = {
      status: "success",
      data: [],
    };
    const attemptsResponse: StudentQuizAttemptListResponse = {
      status: "success",
      data: [],
    };
    const resultResponse: StudentQuizAttemptResponse = {
      status: "success",
      data: {
        id: "attempt-1",
        quiz_id: "quiz-1",
        quiz_title: "Fractions check",
        student_id: "student-1",
        answers_json: "[0,1]",
        score: 1,
        total_questions: 2,
        completed_at: "2026-03-01T10:00:00.000Z",
        school_id: "school-1",
        percentage: 50,
        feedback: [],
      },
    };

    expect(listResponse.data).toEqual([]);
    expect(attemptsResponse.data).toEqual([]);
    expect(resultResponse.data.percentage).toBe(50);
    expect(resultResponse.data.quiz_title).toBe("Fractions check");
  });

  it("rejects unsupported quiz filters and attempt inputs", () => {
    expect(
      studentQuizListQuerySchema.safeParse({
        query: { course_id: "not-a-uuid" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentQuizResultsQuerySchema.safeParse({
        query: { limit: "10" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentQuizAttemptParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentQuizAttemptCreateSchema.safeParse({
        body: { answers: Array.from({ length: studentQuizMaxAnswers + 1 }, () => 0) },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentQuizAttemptCreateSchema.safeParse({
        body: { answers: [0], status: "passed" },
        query: {},
      }).success,
    ).toBe(false);
  });

  it("updates quiz results cache from the returned attempt result", () => {
    const hook = readFileSync(
      "src/hooks/student/useStudentQuizzes.ts",
      "utf8",
    );

    expect(hook).toContain("function toStudentQuizAttempt");
    expect(hook).toContain("function upsertStudentQuizAttempt");
    expect(hook).toContain("queryClient.setQueryData<StudentQuizAttempt[]>");
    expect(hook).toContain("onSuccess: (attemptResult)");
    expect(hook).not.toContain("onSuccess: () => {");
  });
});
