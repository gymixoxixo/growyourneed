import { describe, expect, it } from "vitest";
import {
  studentAssignmentStatuses,
  studentAssignmentSubmissionTextMaxLength,
  studentSubmissionStatuses,
  type StudentAssignmentListResponse,
  type StudentSubmissionResponse,
} from "../shared/student-assignments";
import { STUDENT_ASSIGNMENTS_QUERY_KEY } from "../src/hooks/student/useStudentAssignments";
import {
  studentAssignmentListQuerySchema,
  studentAssignmentSubmissionCreateSchema,
  studentAssignmentSubmissionParamsSchema,
} from "../backend/validations";

describe("student assignment contracts", () => {
  it("keeps assignment status unions and response envelopes shared", () => {
    expect(STUDENT_ASSIGNMENTS_QUERY_KEY).toEqual(["student-assignments"]);
    expect(Array.from(studentAssignmentStatuses)).toEqual([
      "active",
      "closed",
      "draft",
    ]);
    expect(Array.from(studentSubmissionStatuses)).toEqual([
      "submitted",
      "graded",
      "returned",
      "late",
    ]);

    const listResponse = {
      status: "success",
      data: [],
    } satisfies StudentAssignmentListResponse;

    const submissionResponse = {
      status: "success",
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        assignment_id: "22222222-2222-4222-8222-222222222222",
        student_id: "33333333-3333-4333-8333-333333333333",
        file_url: null,
        text_content: "Completed worksheet",
        submitted_at: "2026-06-04T12:00:00.000Z",
        status: "submitted",
        score: null,
        feedback: null,
        school_id: "test-school",
      },
    } satisfies StudentSubmissionResponse;

    expect(listResponse.data).toEqual([]);
    expect(submissionResponse.data.status).toBe("submitted");
  });

  it("keeps assignment list and submission validation strict", () => {
    expect(
      studentAssignmentListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentAssignmentListQuerySchema.safeParse({
        query: { status: "active" },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentAssignmentSubmissionParamsSchema.safeParse({
        params: { id: "44444444-4444-4444-8444-444444444444" },
        query: {},
      }).success,
    ).toBe(true);
    expect(
      studentAssignmentSubmissionParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
      }).success,
    ).toBe(false);

    expect(
      studentAssignmentSubmissionCreateSchema.safeParse({
        query: {},
        body: {
          text_content: "x".repeat(studentAssignmentSubmissionTextMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentAssignmentSubmissionCreateSchema.safeParse({
        query: {},
        body: {
          text_content: "x".repeat(studentAssignmentSubmissionTextMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentAssignmentSubmissionCreateSchema.safeParse({
        query: {},
        body: {
          text_content: "Valid submission",
          status: "graded",
        },
      }).success,
    ).toBe(false);
  });
});
