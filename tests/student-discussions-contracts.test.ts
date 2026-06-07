import { describe, expect, it } from "vitest";
import {
  studentDiscussionBodyMaxLength,
  studentDiscussionReplyBodyMaxLength,
  studentDiscussionTitleMaxLength,
  type StudentDiscussionEmptyResponse,
  type StudentDiscussionMutationResponse,
  type StudentDiscussionPost,
  type StudentDiscussionPostListResponse,
  type StudentDiscussionPostResponse,
  type StudentDiscussionPostUpdatePayload,
} from "../shared/student-discussions";
import {
  STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
  STUDENT_DISCUSSION_REPLIES_QUERY_KEY,
  STUDENT_DISCUSSIONS_QUERY_KEY,
} from "../src/hooks/student/useStudentDiscussions";
import {
  studentDiscussionEmptyQuerySchema,
  studentDiscussionListQuerySchema,
  studentDiscussionPostCreateSchema,
  studentDiscussionPostParamsSchema,
  studentDiscussionPostUpdateSchema,
  studentDiscussionReplyCreateSchema,
} from "../backend/validations";

const postId = "11111111-1111-4111-8111-111111111111";
const courseId = "22222222-2222-4222-8222-222222222222";
const studentId = "33333333-3333-4333-8333-333333333333";

function buildPost(): StudentDiscussionPost {
  return {
    id: postId,
    course_id: courseId,
    course_name: "Contract Biology",
    student_id: studentId,
    author_name: "Discussion Student",
    title: "Lab observations",
    body: "What did everyone see in the sample?",
    parent_id: null,
    likes: 0,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

describe("student discussion contracts", () => {
  it("keeps discussion query keys and response envelopes shared", () => {
    expect(STUDENT_DISCUSSIONS_QUERY_KEY).toEqual(["student-discussions"]);
    expect(STUDENT_DISCUSSION_REPLIES_QUERY_KEY).toEqual([
      "student-discussion-replies",
    ]);
    expect(STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY).toEqual([
      "student-discussions-mine",
    ]);

    const post = buildPost();
    const listResponse = {
      status: "success",
      data: [post],
    } satisfies StudentDiscussionPostListResponse;
    const mutationResponse = {
      status: "success",
      data: post,
    } satisfies StudentDiscussionMutationResponse;
    const postResponse = {
      status: "success",
      data: post,
    } satisfies StudentDiscussionPostResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentDiscussionEmptyResponse;

    expect(listResponse.data[0].course_id).toBe(courseId);
    expect(mutationResponse.data).toEqual(post);
    expect(postResponse.data.id).toBe(postId);
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps discussion list and params validation strict", () => {
    expect(
      studentDiscussionListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionListQuerySchema.safeParse({
        query: { course_id: courseId },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionListQuerySchema.safeParse({
        query: { course_id: "" },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionListQuerySchema.safeParse({
        query: { course_id: "not-a-course-id" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionListQuerySchema.safeParse({
        query: { student_id: studentId },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentDiscussionEmptyQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionEmptyQuerySchema.safeParse({
        query: { course_id: courseId },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentDiscussionPostParamsSchema.safeParse({
        params: { id: postId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionPostParamsSchema.safeParse({
        params: { id: "not-a-post-id" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostParamsSchema.safeParse({
        params: { id: postId },
        query: { include: "attachments" },
        body: {},
      }).success,
    ).toBe(false);
  });

  it("keeps discussion create and reply validation aligned with shared limits", () => {
    expect(
      studentDiscussionPostCreateSchema.safeParse({
        query: {},
        body: {
          course_id: courseId,
          title: "x".repeat(studentDiscussionTitleMaxLength),
          body: "x".repeat(studentDiscussionBodyMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionPostCreateSchema.safeParse({
        query: {},
        body: {
          course_id: courseId,
          title: "x".repeat(studentDiscussionTitleMaxLength + 1),
          body: "Valid body",
        },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostCreateSchema.safeParse({
        query: {},
        body: {
          course_id: courseId,
          title: "Valid title",
          body: "x".repeat(studentDiscussionBodyMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostCreateSchema.safeParse({
        query: {},
        body: {
          course_id: "not-a-course-id",
          title: "Valid title",
          body: "Valid body",
        },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostCreateSchema.safeParse({
        query: { pin: "true" },
        body: {
          course_id: courseId,
          title: "Valid title",
          body: "Valid body",
        },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostCreateSchema.safeParse({
        query: {},
        body: {
          course_id: courseId,
          title: "Valid title",
          body: "Valid body",
          pinned: true,
        },
      }).success,
    ).toBe(false);

    expect(
      studentDiscussionReplyCreateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: {
          body: "x".repeat(studentDiscussionReplyBodyMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionReplyCreateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: { body: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionReplyCreateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: {
          body: "x".repeat(studentDiscussionReplyBodyMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionReplyCreateSchema.safeParse({
        params: { id: postId },
        query: { notify: "true" },
        body: { body: "Valid reply" },
      }).success,
    ).toBe(false);
  });

  it("keeps discussion update payload and validation strict", () => {
    const updatePayload: StudentDiscussionPostUpdatePayload = {
      title: "Updated title",
      body: "Updated body",
    };

    expect(updatePayload.title).toBe("Updated title");
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: updatePayload,
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: { body: "Reply body only" },
      }).success,
    ).toBe(true);
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: postId },
        query: { notify: "true" },
        body: { body: "Updated body" },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: { title: "Updated title", body: "Updated body", pinned: true },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: "not-a-post-id" },
        query: {},
        body: { body: "Updated body" },
      }).success,
    ).toBe(false);
    expect(
      studentDiscussionPostUpdateSchema.safeParse({
        params: { id: postId },
        query: {},
        body: { title: "   ", body: "Updated body" },
      }).success,
    ).toBe(false);
  });
});
