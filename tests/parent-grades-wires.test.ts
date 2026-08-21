import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_GRADES_QUERY_KEY,
  type ParentGradesListResponse,
  useParentGrades,
} from "../apps/web/src/hooks/parent";
import { parentGradesListSchema } from "../backend/validations";

describe("parent grades contract wires", () => {
  it("models parent-visible grades as a shared success envelope", () => {
    const response: ParentGradesListResponse = {
      status: "success",
      data: [
        {
          id: "grade-1",
          student_id: "student-1",
          student_name: "Student One",
          course_id: "course-1",
          course_name: "Algebra",
          grade_category_id: null,
          category_name: null,
          grade: "A",
          score: 96,
          weight: 100,
          semester: "Term 1",
          comments: "Strong progress",
          publish_status: "published",
          published_at: "2026-06-07T06:00:00.000Z",
          finalized_at: null,
          school_id: "school-1",
          created_at: "2026-06-01T00:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].publish_status).toBe("published");
    expect(PARENT_GRADES_QUERY_KEY).toEqual(["parent-grades"]);
    expect(typeof useParentGrades).toBe("function");
  });

  it("rejects unsupported parent grades request inputs", () => {
    expect(
      parentGradesListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentGradesListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentGradesListSchema.safeParse({
        params: {},
        query: {},
        body: { publish_status: "published" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, page, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-grades.ts", "utf8");
    const route = readFileSync("backend/routes/parent/grades.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentGrades.ts", "utf8");
    const page = readFileSync("apps/web/src/pages/parent/Grades/index.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentChildGrade");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentGradesListSchema)");
    expect(route).toContain("ParentGradesListResponse");
    expect(hook).toContain("ParentGradesListResponse");
    expect(hook).toContain("PARENT_GRADES_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(page).toContain("useParentGrades");
    expect(server).toContain('app.use("/api/parent/grades", parentGradesRouter)');
  });
});
