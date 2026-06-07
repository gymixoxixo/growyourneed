import { describe, expect, it } from "vitest";
import {
  getSafeStudentContentUrl,
  studentContentTypes,
  type StudentCourseContent,
  type StudentCourseContentListResponse,
  type StudentCourseContentResponse,
} from "../shared/student-content";
import { STUDENT_CONTENT_QUERY_KEY } from "../src/hooks/student/useStudentContent";
import {
  studentContentEmptyQuerySchema,
  studentContentListQuerySchema,
  studentContentParamsSchema,
} from "../backend/validations";

const contentId = "11111111-1111-4111-8111-111111111111";
const courseId = "22222222-2222-4222-8222-222222222222";

function buildContent(): StudentCourseContent {
  return {
    id: contentId,
    course_id: courseId,
    course_name: "Contract Literature",
    teacher_id: "teacher-1",
    teacher_name: "Content Teacher",
    title: "Reading pack",
    content_type: "pdf",
    file_url: "https://content.example.test/reading-pack.pdf",
    description: "Read before the next class.",
    order_index: 1,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

describe("student content contracts", () => {
  it("keeps content types, query key, and response envelopes shared", () => {
    expect(STUDENT_CONTENT_QUERY_KEY).toEqual(["student-content"]);
    expect(Array.from(studentContentTypes)).toEqual([
      "video",
      "pdf",
      "slides",
      "link",
      "document",
    ]);

    const content = buildContent();
    const listResponse = {
      status: "success",
      data: [content],
    } satisfies StudentCourseContentListResponse;
    const itemResponse = {
      status: "success",
      data: content,
    } satisfies StudentCourseContentResponse;

    expect(listResponse.data[0].content_type).toBe("pdf");
    expect(itemResponse.data.id).toBe(contentId);
  });

  it("keeps student material links restricted to safe URL forms", () => {
    expect(getSafeStudentContentUrl("/uploads/content/reading-pack.pdf")).toBe(
      "/uploads/content/reading-pack.pdf",
    );
    expect(
      getSafeStudentContentUrl(" https://content.example.test/reading-pack.pdf "),
    ).toBe("https://content.example.test/reading-pack.pdf");
    expect(getSafeStudentContentUrl("//evil.example.test/file.pdf")).toBeNull();
    expect(getSafeStudentContentUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeStudentContentUrl("")).toBeNull();
    expect(getSafeStudentContentUrl(null)).toBeNull();
  });

  it("keeps content list validation strict and aligned with shared types", () => {
    expect(
      studentContentListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentContentListQuerySchema.safeParse({
        query: { course_id: courseId },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentContentListQuerySchema.safeParse({
        query: { course_id: "" },
        body: {},
      }).success,
    ).toBe(true);

    for (const contentType of studentContentTypes) {
      expect(
        studentContentListQuerySchema.safeParse({
          query: { content_type: contentType },
          body: {},
        }).success,
      ).toBe(true);
    }

    expect(
      studentContentListQuerySchema.safeParse({
        query: { course_id: "not-a-course-id" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentContentListQuerySchema.safeParse({
        query: { content_type: "audio" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentContentListQuerySchema.safeParse({
        query: { status: "published" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentContentListQuerySchema.safeParse({
        query: {},
        body: { course_id: courseId },
      }).success,
    ).toBe(false);
  });

  it("keeps recent and detail validation strict", () => {
    expect(
      studentContentEmptyQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentContentEmptyQuerySchema.safeParse({
        query: { limit: "10" },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentContentParamsSchema.safeParse({
        params: { id: contentId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentContentParamsSchema.safeParse({
        params: { id: "not-a-content-id" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentContentParamsSchema.safeParse({
        params: { id: contentId },
        query: { include: "teacher" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentContentParamsSchema.safeParse({
        params: { id: contentId },
        query: {},
        body: { include: "teacher" },
      }).success,
    ).toBe(false);
  });
});
