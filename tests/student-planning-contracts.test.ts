import { describe, expect, it } from "vitest";
import {
  studentCareerStatuses,
  type StudentCareerGoalEmptyResponse,
  type StudentCareerGoalListResponse,
  type StudentCareerGoalMutationResponse,
  type StudentCareerGoalResponse,
} from "../shared/student-career";
import {
  studentGoalStatuses,
  type StudentGoalEmptyResponse,
  type StudentGoalListResponse,
  type StudentGoalMutationResponse,
  type StudentGoalResponse,
} from "../shared/student-goals";
import { STUDENT_CAREER_QUERY_KEY } from "../src/hooks/student/useStudentCareer";
import { STUDENT_GOALS_QUERY_KEY } from "../src/hooks/student/useStudentGoals";
import {
  studentCareerGoalCreateSchema,
  studentCareerGoalUpdateSchema,
  studentGoalCreateSchema,
  studentGoalUpdateSchema,
} from "../backend/validations";

describe("student planning contracts", () => {
  it("keeps goal statuses and envelopes shared across validation and hooks", () => {
    expect(STUDENT_GOALS_QUERY_KEY).toEqual(["student-goals"]);
    expect(Array.from(studentGoalStatuses)).toEqual([
      "active",
      "completed",
      "paused",
    ]);

    for (const status of studentGoalStatuses) {
      expect(
        studentGoalUpdateSchema.safeParse({
          params: { id: "11111111-1111-4111-8111-111111111111" },
          body: { status },
          query: {},
        }).success,
      ).toBe(true);
    }

    expect(
      studentGoalCreateSchema.safeParse({
        body: { title: "Academic target", status: "active" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentGoalUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        body: { status: "archived" },
        query: {},
      }).success,
    ).toBe(false);

    const listResponse = {
      status: "success",
      data: [],
    } satisfies StudentGoalListResponse;
    const mutationResponse = {
      status: "success",
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        student_id: "student-1",
        title: "Academic target",
        description: null,
        target_date: null,
        progress: 0,
        status: "active",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    } satisfies StudentGoalMutationResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentGoalEmptyResponse;
    const updateResponse = {
      status: "success",
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        student_id: "student-1",
        title: "Academic target",
        description: null,
        target_date: null,
        progress: 25,
        status: "active",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    } satisfies StudentGoalResponse;

    expect(listResponse.data).toEqual([]);
    expect(mutationResponse.data.title).toBe("Academic target");
    expect(updateResponse.data.title).toBe("Academic target");
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps career statuses and envelopes shared across validation and hooks", () => {
    expect(STUDENT_CAREER_QUERY_KEY).toEqual(["student-career-goals"]);
    expect(Array.from(studentCareerStatuses)).toEqual([
      "exploring",
      "planning",
      "active",
    ]);

    for (const status of studentCareerStatuses) {
      expect(
        studentCareerGoalUpdateSchema.safeParse({
          params: { id: "22222222-2222-4222-8222-222222222222" },
          body: { status },
          query: {},
        }).success,
      ).toBe(true);
    }

    expect(
      studentCareerGoalCreateSchema.safeParse({
        body: { career_title: "Engineer", status: "archived" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentCareerGoalUpdateSchema.safeParse({
        params: { id: "22222222-2222-4222-8222-222222222222" },
        body: { status: "completed" },
        query: {},
      }).success,
    ).toBe(false);

    const listResponse = {
      status: "success",
      data: [],
    } satisfies StudentCareerGoalListResponse;
    const mutationResponse = {
      status: "success",
      data: {
        id: "22222222-2222-4222-8222-222222222222",
        student_id: "student-1",
        career_title: "Engineer",
        description: null,
        steps: [],
        target_year: null,
        status: "exploring",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    } satisfies StudentCareerGoalMutationResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentCareerGoalEmptyResponse;
    const updateResponse = {
      status: "success",
      data: {
        id: "22222222-2222-4222-8222-222222222222",
        student_id: "student-1",
        career_title: "Engineer",
        description: null,
        steps: [],
        target_year: null,
        status: "planning",
        school_id: "school-1",
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
      },
    } satisfies StudentCareerGoalResponse;

    expect(listResponse.data).toEqual([]);
    expect(mutationResponse.data.career_title).toBe("Engineer");
    expect(updateResponse.data.career_title).toBe("Engineer");
    expect(emptyResponse.data).toBeNull();
  });
});
