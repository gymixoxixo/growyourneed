import { describe, expect, it } from "vitest";
import {
  STUDENT_STANDARDS_QUERY_KEY,
  type StudentStandardsListResponse,
} from "../apps/web/src/hooks/student/useStudentStandards";
import { studentStandardsListQuerySchema } from "../backend/validations";
import { studentStandardMasteryLevels } from "../shared/student-standards";

describe("student standards contracts", () => {
  it("uses the student-specific standards query key", () => {
    expect(STUDENT_STANDARDS_QUERY_KEY).toEqual(["student-standards"]);
  });

  it("keeps mastery levels aligned with rendered standards states", () => {
    expect(studentStandardMasteryLevels).toEqual([
      "mastered",
      "proficient",
      "developing",
      "needs-improvement",
      "not-started",
    ]);
  });

  it("models standards as a success envelope", () => {
    const response: StudentStandardsListResponse = {
      status: "success",
      data: [
        {
          course_id: "course-1",
          course_name: "Biology",
          avg_score: 92,
          mastery_level: "mastered",
          grade_count: 3,
        },
      ],
    };

    expect(response.data[0].mastery_level).toBe("mastered");
  });

  it("rejects unsupported filters and body input", () => {
    expect(
      studentStandardsListQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentStandardsListQuerySchema.safeParse({
        query: { course_id: "course-1" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentStandardsListQuerySchema.safeParse({
        query: {},
        body: { course_id: "course-1" },
      }).success,
    ).toBe(false);
  });
});
