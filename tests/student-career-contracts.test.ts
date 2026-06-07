import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  studentCareerGoalCreateSchema,
  studentCareerGoalListQuerySchema,
  studentCareerGoalUpdateSchema,
} from "../backend/validations";
import {
  STUDENT_CAREER_QUERY_KEY,
  type StudentCareerGoalEmptyResponse,
  type StudentCareerGoalListResponse,
  type StudentCareerGoalMutationResponse,
  type StudentCareerGoalResponse,
} from "../src/hooks/student/useStudentCareer";
import {
  studentCareerMaxSteps,
  studentCareerStatuses,
} from "../shared/student-career";

describe("student career contracts", () => {
  it("uses the student-specific career query key", () => {
    expect(STUDENT_CAREER_QUERY_KEY).toEqual(["student-career-goals"]);
  });

  it("keeps career statuses and step limits aligned with validation", () => {
    expect(studentCareerStatuses).toEqual(["exploring", "planning", "active"]);
    expect(studentCareerMaxSteps).toBe(12);
  });

  it("models career list, create, update, and delete responses as success envelopes", () => {
    const listResponse: StudentCareerGoalListResponse = {
      status: "success",
      data: [],
    };
    const mutationResponse: StudentCareerGoalMutationResponse = {
      status: "success",
      data: {
        id: "career-1",
        student_id: "student-1",
        career_title: "Biomedical engineer",
        description: null,
        steps: [],
        target_year: null,
        status: "exploring",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    };
    const emptyResponse: StudentCareerGoalEmptyResponse = {
      status: "success",
      data: null,
    };
    const updateResponse: StudentCareerGoalResponse = {
      status: "success",
      data: {
        id: "career-1",
        student_id: "student-1",
        career_title: "Biomedical engineer",
        description: null,
        steps: [],
        target_year: null,
        status: "planning",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    };

    expect(listResponse.data).toEqual([]);
    expect(mutationResponse.data.status).toBe("exploring");
    expect(updateResponse.data.status).toBe("planning");
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps stored career steps strict instead of silently dropping malformed data", () => {
    const routeSource = readFileSync("backend/routes/student/career.ts", "utf8");

    expect(routeSource).toContain("studentCareerMaxSteps");
    expect(routeSource).toContain("studentCareerStepMaxLength");
    expect(routeSource).toContain("Stored career goal steps are malformed");
    expect(routeSource).not.toMatch(/catch\s*\{\s*return \[\];\s*\}/);
  });

  it("returns the typed delete success envelope from the career hook", () => {
    const hookSource = readFileSync(
      "src/hooks/student/useStudentCareer.ts",
      "utf8",
    );

    expect(hookSource).toContain(
      "return useMutation<StudentCareerGoalEmptyResponse, Error, string>",
    );
    expect(hookSource).toContain(
      "const { data } = await apiClient.delete<StudentCareerGoalEmptyResponse>",
    );
    expect(hookSource).toContain("return data;");
    expect(hookSource).not.toContain("return useMutation<void, Error, string>");
  });

  it("rejects unsupported list, create, and update inputs", () => {
    expect(
      studentCareerGoalListQuerySchema.safeParse({
        query: { status: "active" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentCareerGoalCreateSchema.safeParse({
        body: {
          career_title: "Valid career",
          steps: Array.from({ length: studentCareerMaxSteps + 1 }, () => "Step"),
        },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentCareerGoalUpdateSchema.safeParse({
        params: { id: "career-1" },
        body: {},
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentCareerGoalUpdateSchema.safeParse({
        params: { id: "career-1" },
        body: { unsupported: true },
        query: {},
      }).success,
    ).toBe(false);
  });
});
