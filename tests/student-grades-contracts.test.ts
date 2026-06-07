import { describe, expect, it } from "vitest";
import {
  studentGradePublishStatuses,
  studentGradeSemesterMaxLength,
  type StudentGrade,
  type StudentGradeListResponse,
} from "../shared/student-grades";
import { STUDENT_GRADES_QUERY_KEY } from "../src/hooks/student/useStudentGrades";
import { studentGradeListQuerySchema } from "../backend/validations";

const gradeId = "11111111-1111-4111-8111-111111111111";
const courseId = "22222222-2222-4222-8222-222222222222";
const studentId = "33333333-3333-4333-8333-333333333333";

function buildGrade(): StudentGrade {
  return {
    id: gradeId,
    student_id: studentId,
    student_name: "Grade Student",
    course_id: courseId,
    course_name: "Contract Algebra",
    grade_category_id: null,
    category_name: null,
    category_weight: null,
    grade: "A",
    score: 94,
    weight: 1,
    semester: "Term 1",
    comments: "Strong work",
    publish_status: "published",
    published_at: "2026-06-04T10:00:00.000Z",
    finalized_at: null,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

describe("student grade contracts", () => {
  it("keeps grade publish statuses, query key, and response envelope shared", () => {
    expect(STUDENT_GRADES_QUERY_KEY).toEqual(["student-grades"]);
    expect(Array.from(studentGradePublishStatuses)).toEqual([
      "published",
      "finalized",
    ]);

    const grade = buildGrade();
    const response = {
      status: "success",
      data: [grade],
    } satisfies StudentGradeListResponse;

    expect(response.data[0].publish_status).toBe("published");
    expect(response.data[0].score).toBe(94);
  });

  it("keeps grade list validation strict and aligned with shared limits", () => {
    expect(
      studentGradeListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentGradeListQuerySchema.safeParse({
        query: {
          course_id: courseId,
          semester: "x".repeat(studentGradeSemesterMaxLength),
        },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentGradeListQuerySchema.safeParse({
        query: {
          semester: "x".repeat(studentGradeSemesterMaxLength + 1),
        },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentGradeListQuerySchema.safeParse({
        query: { course_id: "not-a-course-id" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentGradeListQuerySchema.safeParse({
        query: { publish_status: "published" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentGradeListQuerySchema.safeParse({
        query: { student_id: studentId },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentGradeListQuerySchema.safeParse({
        query: {},
        body: { course_id: courseId },
      }).success,
    ).toBe(false);
  });
});
