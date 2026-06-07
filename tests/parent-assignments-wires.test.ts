import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { parentAssignmentsListSchema } from "../backend/validations";
import {
  getParentAssignmentTaskStatus,
  isParentAssignmentCompleted,
  PARENT_ASSIGNMENTS_QUERY_KEY,
  useParentAssignments,
  type ParentAssignmentsListResponse,
} from "../src/hooks/parent";

describe("parent assignments contract wires", () => {
  it("models parent-visible assignments as a shared success envelope", () => {
    const response: ParentAssignmentsListResponse = {
      status: "success",
      data: [
        {
          id: "assignment-1",
          title: "Equation Practice",
          description: "Practice worksheet",
          course_id: "course-1",
          course_name: "Algebra",
          student_id: "student-1",
          student_name: "Student One",
          due_date: "2026-06-09",
          status: "active",
          max_score: 100,
          submission_id: "submission-1",
          submission_status: "graded",
          submitted_at: "2026-06-07T06:00:00.000Z",
          submission_score: 96,
          submission_feedback: "Clear work",
          submission_file_url: "/uploads/documents/work.pdf",
          submission_text_content: "Completed first worksheet",
          school_id: "school-1",
          created_at: "2026-06-01T00:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].status).toBe("active");
    expect(getParentAssignmentTaskStatus(response.data[0])).toBe("graded");
    expect(isParentAssignmentCompleted(response.data[0])).toBe(true);
    expect(PARENT_ASSIGNMENTS_QUERY_KEY).toEqual(["parent-assignments"]);
    expect(typeof useParentAssignments).toBe("function");
  });

  it("rejects unsupported parent assignment request inputs", () => {
    expect(
      parentAssignmentsListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentAssignmentsListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentAssignmentsListSchema.safeParse({
        params: {},
        query: {},
        body: { status: "active" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, page, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-assignments.ts", "utf8");
    const route = readFileSync(
      "backend/routes/parent/assignments.ts",
      "utf8",
    );
    const hook = readFileSync(
      "src/hooks/parent/useParentAssignments.ts",
      "utf8",
    );
    const page = readFileSync("src/pages/parent/Assignments/index.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentChildAssignment");
    expect(sharedContract).toContain(
      "getSafeParentAssignmentSubmissionFileUrl",
    );
    expect(route).toContain("restrictTo(\"parent\")");
    expect(route).toContain("validate(parentAssignmentsListSchema)");
    expect(route).toContain("ParentAssignmentsListResponse");
    expect(route).toContain("serializeParentChildAssignment");
    expect(hook).toContain("ParentAssignmentsListResponse");
    expect(hook).toContain("PARENT_ASSIGNMENTS_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(page).toContain("useParentAssignments");
    expect(server).toContain(
      'app.use("/api/parent/assignments", parentAssignmentsRouter)',
    );
  });
});
