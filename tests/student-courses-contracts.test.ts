import { describe, expect, it } from "vitest";
import {
  STUDENT_COURSES_QUERY_KEY,
  type StudentCourseListResponse,
} from "../apps/web/src/hooks/student/useStudentCourses";
import { studentCourseListQuerySchema } from "../backend/validations";
import { studentCourseEnrollmentStatuses, studentCourseStatuses } from "../shared/student-courses";

describe("student course contracts", () => {
  it("uses the student-specific courses query key", () => {
    expect(STUDENT_COURSES_QUERY_KEY).toEqual(["student-courses"]);
  });

  it("keeps course status unions aligned with student route rows", () => {
    expect(studentCourseStatuses).toEqual(["active", "inactive", "archived"]);
    expect(studentCourseEnrollmentStatuses).toEqual([
      "active",
      "completed",
      "dropped",
      "suspended",
    ]);
  });

  it("models the list response as a success envelope", () => {
    const response: StudentCourseListResponse = {
      status: "success",
      data: [
        {
          id: "course-1",
          name: "Biology",
          code: "BIO-10",
          teacher_id: "teacher-1",
          teacher_name: "Teacher One",
          description: null,
          credits: 4,
          status: "active",
          school_id: "school-1",
          enrollment_status: "active",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].enrollment_status).toBe("active");
  });

  it("rejects unexpected query and body input", () => {
    expect(
      studentCourseListQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentCourseListQuerySchema.safeParse({
        query: { status: "active" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentCourseListQuerySchema.safeParse({
        query: {},
        body: { status: "active" },
      }).success,
    ).toBe(false);
  });
});
