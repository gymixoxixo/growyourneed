import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  studentAssignmentListQuerySchema,
  studentAssignmentSubmissionCreateSchema,
  studentAssignmentSubmissionParamsSchema,
} from "../backend/validations";
import {
  STUDENT_ASSIGNMENTS_QUERY_KEY,
  isStudentAssignmentCompleted,
  type StudentAssignmentListResponse,
  type StudentSubmissionResponse,
} from "../src/hooks/student/useStudentAssignments";
import {
  getSafeStudentAssignmentSubmissionFileUrl,
  studentAssignmentSubmissionTextMaxLength,
  studentSubmissionStatuses,
} from "../shared/student-assignments";

describe("student assignment contracts", () => {
  it("uses the student-specific assignments query key", () => {
    expect(STUDENT_ASSIGNMENTS_QUERY_KEY).toEqual(["student-assignments"]);
  });

  it("keeps submission statuses aligned with assignment completion", () => {
    expect(studentSubmissionStatuses).toEqual([
      "submitted",
      "graded",
      "returned",
      "late",
    ]);

    expect(
      isStudentAssignmentCompleted({
        id: "assignment-1",
        course_id: "course-1",
        course_name: "Biology",
        title: "Lab",
        description: null,
        due_date: null,
        max_score: 100,
        status: "pending",
        assignment_status: "active",
        submission_id: null,
        submission_status: null,
        submitted_at: null,
        submission_score: null,
        submission_feedback: null,
        submission_file_url: null,
        submission_text_content: null,
        school_id: "school-1",
        created_at: "2026-01-01T00:00:00.000Z",
      }),
    ).toBe(false);
  });

  it("keeps assignment submission file URLs restricted to safe URL forms", () => {
    expect(
      getSafeStudentAssignmentSubmissionFileUrl(
        "/uploads/documents/submission.pdf",
      ),
    ).toBe("/uploads/documents/submission.pdf");
    expect(
      getSafeStudentAssignmentSubmissionFileUrl(
        " https://submissions.example.test/submission.pdf ",
      ),
    ).toBe("https://submissions.example.test/submission.pdf");
    expect(
      getSafeStudentAssignmentSubmissionFileUrl(
        "//evil.example.test/submission.pdf",
      ),
    ).toBeNull();
    expect(
      getSafeStudentAssignmentSubmissionFileUrl("javascript:alert(1)"),
    ).toBeNull();
    expect(getSafeStudentAssignmentSubmissionFileUrl("")).toBeNull();
    expect(getSafeStudentAssignmentSubmissionFileUrl(null)).toBeNull();
  });

  it("models assignment list and submission responses as success envelopes", () => {
    const listResponse: StudentAssignmentListResponse = {
      status: "success",
      data: [],
    };
    const submissionResponse: StudentSubmissionResponse = {
      status: "success",
      data: {
        id: "submission-1",
        assignment_id: "assignment-1",
        student_id: "student-1",
        file_url: null,
        text_content: "Finished",
        submitted_at: "2026-01-02T00:00:00.000Z",
        status: "submitted",
        score: null,
        feedback: null,
        school_id: "school-1",
      },
    };

    expect(listResponse.data).toEqual([]);
    expect(submissionResponse.data.status).toBe("submitted");
  });

  it("uses returned submission DTOs for assignment cache updates", () => {
    const hook = readFileSync(
      "src/hooks/student/useStudentAssignments.ts",
      "utf8",
    );

    expect(hook).toContain("function applyStudentSubmissionToAssignment");
    expect(hook).toContain("function updateStudentAssignmentSubmissionCache");
    expect(hook).toContain("queryClient.setQueryData<StudentAssignment[]>");
    expect(hook).toContain("onSuccess: (submission)");
    expect(hook).not.toContain(
      "onSuccess: () => {\n      queryClient.invalidateQueries({\n        queryKey: STUDENT_ASSIGNMENTS_QUERY_KEY,",
    );
  });

  it("rejects unsupported assignment list and submission inputs", () => {
    expect(
      studentAssignmentListQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentAssignmentListQuerySchema.safeParse({
        query: { status: "active" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentAssignmentSubmissionParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentAssignmentSubmissionCreateSchema.safeParse({
        body: {
          text_content: "x".repeat(studentAssignmentSubmissionTextMaxLength + 1),
        },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentAssignmentSubmissionCreateSchema.safeParse({
        body: { text_content: "Valid text", status: "graded" },
        query: {},
      }).success,
    ).toBe(false);
  });
});
