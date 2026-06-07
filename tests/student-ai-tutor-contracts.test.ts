import { describe, expect, it } from "vitest";
import {
  studentAiTutorConversationTitleMaxLength,
  studentAiTutorDefaultConversationTitle,
  studentAiTutorMessageMaxLength,
  studentAiTutorMessageRoles,
  type StudentAiTutorChatResponse,
  type StudentAiTutorConversation,
  type StudentAiTutorConversationListResponse,
  type StudentAiTutorConversationResponse,
  type StudentAiTutorConversationUpdatePayload,
  type StudentAiTutorEmptyResponse,
  type StudentAiTutorMessage,
  type StudentAiTutorMessageListResponse,
} from "../shared/student-ai-tutor";
import { STUDENT_AI_TUTOR_QUERY_KEY } from "../src/hooks/student/useStudentAITutor";
import {
  studentAiTutorChatSchema,
  studentAiTutorConversationCreateSchema,
  studentAiTutorConversationListQuerySchema,
  studentAiTutorConversationParamsSchema,
  studentAiTutorConversationUpdateSchema,
} from "../backend/validations";

const conversationId = "11111111-1111-4111-8111-111111111111";
const messageId = "22222222-2222-4222-8222-222222222222";

function buildConversation(): StudentAiTutorConversation {
  return {
    id: conversationId,
    title: studentAiTutorDefaultConversationTitle,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

function buildMessage(): StudentAiTutorMessage {
  return {
    id: messageId,
    conversation_id: conversationId,
    role: "assistant",
    content: "Use equal parts to compare fractions.",
    school_id: "school-1",
    created_at: "2026-06-04T10:01:00.000Z",
  };
}

describe("student AI tutor contracts", () => {
  it("keeps AI tutor roles, query key, and envelopes shared", () => {
    expect(STUDENT_AI_TUTOR_QUERY_KEY).toEqual(["student-ai-tutor"]);
    expect(Array.from(studentAiTutorMessageRoles)).toEqual([
      "user",
      "assistant",
    ]);

    const conversation = buildConversation();
    const message = buildMessage();
    const userMessage: StudentAiTutorMessage = {
      ...message,
      id: "33333333-3333-4333-8333-333333333333",
      role: "user",
      content: "How do I compare fractions?",
    };
    const listResponse = {
      status: "success",
      data: [conversation],
    } satisfies StudentAiTutorConversationListResponse;
    const conversationResponse = {
      status: "success",
      data: conversation,
    } satisfies StudentAiTutorConversationResponse;
    const messagesResponse = {
      status: "success",
      data: [message],
    } satisfies StudentAiTutorMessageListResponse;
    const chatResponse = {
      status: "success",
      data: {
        userMessageId: userMessage.id,
        id: messageId,
        reply: message.content,
        userMessage,
        assistantMessage: message,
        conversation,
      },
    } satisfies StudentAiTutorChatResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentAiTutorEmptyResponse;

    expect(listResponse.data[0].title).toBe(studentAiTutorDefaultConversationTitle);
    expect(conversationResponse.data.id).toBe(conversationId);
    expect(messagesResponse.data[0].role).toBe("assistant");
    expect(chatResponse.data.reply).toBe(message.content);
    expect(chatResponse.data.userMessage.content).toBe(
      "How do I compare fractions?",
    );
    expect(chatResponse.data.assistantMessage.id).toBe(messageId);
    expect(chatResponse.data.conversation.title).toBe(
      studentAiTutorDefaultConversationTitle,
    );
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps AI tutor validation strict and aligned with shared limits", () => {
    expect(
      studentAiTutorConversationListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentAiTutorConversationListQuerySchema.safeParse({
        query: { unexpected: "true" },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentAiTutorConversationCreateSchema.safeParse({
        query: {},
        body: {
          title: "x".repeat(studentAiTutorConversationTitleMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentAiTutorConversationCreateSchema.safeParse({
        query: {},
        body: {
          title: "x".repeat(studentAiTutorConversationTitleMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationCreateSchema.safeParse({
        query: { unexpected: "true" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationCreateSchema.safeParse({
        query: {},
        body: { title: "Biology review", subject: "biology" },
      }).success,
    ).toBe(false);

    expect(
      studentAiTutorConversationParamsSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentAiTutorConversationParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationParamsSchema.safeParse({
        params: { id: conversationId },
        query: { unexpected: "true" },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentAiTutorChatSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: {
          message: "x".repeat(studentAiTutorMessageMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentAiTutorChatSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: {
          message: "x".repeat(studentAiTutorMessageMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorChatSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: { message: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorChatSchema.safeParse({
        params: { id: conversationId },
        query: { unexpected: "true" },
        body: { message: "Explain photosynthesis" },
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorChatSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: { message: "Explain photosynthesis", model: "custom" },
      }).success,
    ).toBe(false);
  });

  it("keeps AI tutor conversation update payload and validation strict", () => {
    const updatePayload: StudentAiTutorConversationUpdatePayload = {
      title: "Algebra review",
    };

    expect(updatePayload.title).toBe("Algebra review");
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: updatePayload,
      }).success,
    ).toBe(true);
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: {
          title: "x".repeat(studentAiTutorConversationTitleMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: { title: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: {
          title: "x".repeat(studentAiTutorConversationTitleMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: updatePayload,
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: conversationId },
        query: { unexpected: "true" },
        body: updatePayload,
      }).success,
    ).toBe(false);
    expect(
      studentAiTutorConversationUpdateSchema.safeParse({
        params: { id: conversationId },
        query: {},
        body: { title: "Biology review", subject: "biology" },
      }).success,
    ).toBe(false);
  });
});
