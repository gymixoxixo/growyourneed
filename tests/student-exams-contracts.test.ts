import { describe, expect, it } from "vitest";
import {
  studentExamListQuerySchema,
  studentExamResultsQuerySchema,
} from "../backend/validations";
import {
  STUDENT_EXAM_RESULTS_QUERY_KEY,
  STUDENT_EXAMS_QUERY_KEY,
  type StudentExamListResponse,
  type StudentExamResultListResponse,
} from "../src/hooks/student/useStudentExams";
import {
  studentExamResultStatuses,
  studentExamStatuses,
} from "../shared/student-exams";

describe("student exam contracts", () => {
  it("uses student-specific exam query keys", () => {
    expect(STUDENT_EXAMS_QUERY_KEY).toEqual(["student-exams"]);
    expect(STUDENT_EXAM_RESULTS_QUERY_KEY).toEqual(["student-exam-results"]);
  });

  it("keeps exam visibility statuses aligned with route rows", () => {
    expect(studentExamStatuses).toEqual([
      "scheduled",
      "ongoing",
      "completed",
      "cancelled",
      "postponed",
    ]);
    expect(studentExamResultStatuses).toEqual([
      "pending",
      "graded",
      "absent",
      "disqualified",
    ]);
  });

  it("models exam and result lists as success envelopes", () => {
    const examResponse: StudentExamListResponse = {
      status: "success",
      data: [],
    };
    const resultResponse: StudentExamResultListResponse = {
      status: "success",
      data: [],
    };

    expect(examResponse.data).toEqual([]);
    expect(resultResponse.data).toEqual([]);
  });

  it("rejects unsupported exam list and result filters", () => {
    expect(
      studentExamListQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentExamListQuerySchema.safeParse({
        query: { status: "scheduled" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentExamResultsQuerySchema.safeParse({
        query: { limit: "10" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentExamResultsQuerySchema.safeParse({
        query: {},
        body: { limit: 10 },
      }).success,
    ).toBe(false);
  });
});
