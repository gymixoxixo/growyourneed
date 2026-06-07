import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  studentGoalCreateSchema,
  studentGoalListQuerySchema,
  studentGoalUpdateSchema,
} from "../backend/validations";
import {
  STUDENT_GOALS_QUERY_KEY,
  type StudentGoalEmptyResponse,
  type StudentGoalListResponse,
  type StudentGoalMutationResponse,
  type StudentGoalResponse,
  type StudentGoalUpdatePayload,
} from "../src/hooks/student/useStudentGoals";
import { studentGoalStatuses } from "../shared/student-goals";

describe("student goal contracts", () => {
  it("uses the student-specific goals query key", () => {
    expect(STUDENT_GOALS_QUERY_KEY).toEqual(["student-goals"]);
  });

  it("keeps goal statuses aligned with route validation", () => {
    expect(studentGoalStatuses).toEqual(["active", "completed", "paused"]);
  });

  it("models list, create, update, and delete responses as success envelopes", () => {
    const listResponse: StudentGoalListResponse = {
      status: "success",
      data: [],
    };
    const mutationResponse: StudentGoalMutationResponse = {
      status: "success",
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        student_id: "student-1",
        title: "Read one chapter",
        description: null,
        target_date: null,
        progress: 0,
        status: "active",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    };
    const emptyResponse: StudentGoalEmptyResponse = {
      status: "success",
      data: null,
    };
    const updateResponse: StudentGoalResponse = {
      status: "success",
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        student_id: "student-1",
        title: "Read one chapter",
        description: null,
        target_date: null,
        progress: 40,
        status: "active",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    };

    expect(listResponse.data).toEqual([]);
    expect(mutationResponse.data.status).toBe("active");
    expect(updateResponse.data.progress).toBe(40);
    expect(emptyResponse.data).toBeNull();
  });

  it("allows update payloads to clear nullable goal details", () => {
    const updatePayload: StudentGoalUpdatePayload = {
      description: null,
      target_date: null,
    };

    expect(updatePayload.description).toBeNull();
    expect(updatePayload.target_date).toBeNull();
    expect(
      studentGoalUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        body: updatePayload,
        query: {},
      }).success,
    ).toBe(true);
  });

  it("returns the typed delete success envelope from the goal hook", () => {
    const hookSource = readFileSync(
      "src/hooks/student/useStudentGoals.ts",
      "utf8",
    );

    expect(hookSource).toContain(
      "return useMutation<StudentGoalEmptyResponse, Error, string>",
    );
    expect(hookSource).toContain(
      "const { data } = await apiClient.delete<StudentGoalEmptyResponse>",
    );
    expect(hookSource).toContain("return data;");
    expect(hookSource).not.toContain("return useMutation<void, Error, string>");
  });

  it("rejects unsupported list, create, and update inputs", () => {
    expect(
      studentGoalListQuerySchema.safeParse({
        query: { status: "active" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentGoalCreateSchema.safeParse({
        body: { title: "Valid goal", status: "active" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentGoalUpdateSchema.safeParse({
        params: { id: "goal-1" },
        body: { progress: 101 },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentGoalUpdateSchema.safeParse({
        params: { id: "goal-1" },
        body: {},
        query: {},
      }).success,
    ).toBe(false);
  });
});
