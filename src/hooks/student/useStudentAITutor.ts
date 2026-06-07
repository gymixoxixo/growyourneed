import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentAiTutorChatPayload,
  StudentAiTutorChatReply,
  StudentAiTutorChatResponse,
  StudentAiTutorConversation,
  StudentAiTutorConversationCreatePayload,
  StudentAiTutorConversationListResponse,
  StudentAiTutorConversationResponse,
  StudentAiTutorConversationUpdatePayload,
  StudentAiTutorEmptyResponse,
  StudentAiTutorMessage,
  StudentAiTutorMessageListResponse,
} from "../../../shared/student-ai-tutor";
import apiClient from "../../lib/api-client";

interface SendMessagePayload {
  conversationId: string;
  message: StudentAiTutorChatPayload["message"];
}

export interface UpdateConversationPayload
  extends StudentAiTutorConversationUpdatePayload {
  conversationId: string;
}

export type {
  StudentAiTutorChatReply,
  StudentAiTutorChatResponse,
  StudentAiTutorConversation,
  StudentAiTutorConversationCreatePayload,
  StudentAiTutorConversationListResponse,
  StudentAiTutorConversationResponse,
  StudentAiTutorConversationUpdatePayload,
  StudentAiTutorEmptyResponse,
  StudentAiTutorMessage,
  StudentAiTutorMessageListResponse,
} from "../../../shared/student-ai-tutor";

export const STUDENT_AI_TUTOR_QUERY_KEY = ["student-ai-tutor"] as const;

const STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY = [
  ...STUDENT_AI_TUTOR_QUERY_KEY,
  "conversations",
] as const;

function studentAiTutorMessagesQueryKey(conversationId: string | null) {
  return [...STUDENT_AI_TUTOR_QUERY_KEY, "messages", conversationId] as const;
}

function compareStudentTutorConversations(
  left: StudentAiTutorConversation,
  right: StudentAiTutorConversation,
) {
  const leftTime = Date.parse(left.updated_at);
  const rightTime = Date.parse(right.updated_at);
  if (!Number.isNaN(leftTime) && !Number.isNaN(rightTime)) {
    const timeDelta = rightTime - leftTime;
    if (timeDelta !== 0) return timeDelta;
  }

  const dateDelta = right.updated_at.localeCompare(left.updated_at);
  if (dateDelta !== 0) return dateDelta;
  return right.id.localeCompare(left.id);
}

function upsertStudentTutorConversation(
  currentConversations: StudentAiTutorConversation[] | undefined,
  conversation: StudentAiTutorConversation,
) {
  const conversations = currentConversations ?? [];
  return [
    conversation,
    ...conversations.filter((item) => item.id !== conversation.id),
  ].sort(compareStudentTutorConversations);
}

function removeStudentTutorConversation(
  currentConversations: StudentAiTutorConversation[] | undefined,
  conversationId: string,
) {
  return currentConversations?.filter(
    (conversation) => conversation.id !== conversationId,
  );
}

function upsertStudentTutorChatMessages(
  currentMessages: StudentAiTutorMessage[] | undefined,
  chatReply: StudentAiTutorChatReply,
) {
  const incomingMessages = [chatReply.userMessage, chatReply.assistantMessage];
  const incomingIds = new Set(incomingMessages.map((message) => message.id));
  return [
    ...(currentMessages ?? []).filter((message) => !incomingIds.has(message.id)),
    ...incomingMessages,
  ];
}

export function useStudentConversations() {
  return useQuery<StudentAiTutorConversation[]>({
    queryKey: STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentAiTutorConversationListResponse>(
          "/student/ai-tutor/conversations",
        );
      return data.data;
    },
  });
}

export function useConversationMessages(conversationId: string | null) {
  return useQuery<StudentAiTutorMessage[]>({
    queryKey: studentAiTutorMessagesQueryKey(conversationId),
    queryFn: async () => {
      if (!conversationId) {
        throw new Error("Conversation ID is required.");
      }

      const { data } = await apiClient.get<StudentAiTutorMessageListResponse>(
        `/student/ai-tutor/conversations/${conversationId}/messages`,
      );
      return data.data;
    },
    enabled: !!conversationId,
  });
}

export function useStartConversation() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentAiTutorConversation,
    Error,
    StudentAiTutorConversationCreatePayload | undefined
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<StudentAiTutorConversationResponse>(
        "/student/ai-tutor/conversations",
        payload ?? {},
      );
      return data.data;
    },
    onSuccess: (conversation) => {
      queryClient.setQueryData<StudentAiTutorConversation[]>(
        STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
        (currentConversations) =>
          upsertStudentTutorConversation(currentConversations, conversation),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
      });
    },
  });
}

export function useSendTutorMessage() {
  const queryClient = useQueryClient();
  return useMutation<StudentAiTutorChatReply, Error, SendMessagePayload>({
    mutationFn: async ({ conversationId, message }) => {
      const { data } = await apiClient.post<StudentAiTutorChatResponse>(
        `/student/ai-tutor/conversations/${conversationId}/chat`,
        { message },
      );
      return data.data;
    },
    onSuccess: (chatReply, { conversationId }) => {
      queryClient.setQueryData<StudentAiTutorMessage[]>(
        studentAiTutorMessagesQueryKey(conversationId),
        (currentMessages) =>
          upsertStudentTutorChatMessages(currentMessages, chatReply),
      );
      queryClient.setQueryData<StudentAiTutorConversation[]>(
        STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
        (currentConversations) =>
          upsertStudentTutorConversation(
            currentConversations,
            chatReply.conversation,
          ),
      );
      queryClient.invalidateQueries({
        queryKey: studentAiTutorMessagesQueryKey(conversationId),
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateConversation() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentAiTutorConversation,
    Error,
    UpdateConversationPayload
  >({
    mutationFn: async ({ conversationId, title }) => {
      const { data } = await apiClient.patch<StudentAiTutorConversationResponse>(
        `/student/ai-tutor/conversations/${conversationId}`,
        { title },
      );
      return data.data;
    },
    onSuccess: (conversation) => {
      queryClient.setQueryData<StudentAiTutorConversation[]>(
        STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
        (currentConversations) =>
          upsertStudentTutorConversation(currentConversations, conversation),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
      });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation<StudentAiTutorEmptyResponse, Error, string>({
    mutationFn: async (conversationId) => {
      const { data } = await apiClient.delete<StudentAiTutorEmptyResponse>(
        `/student/ai-tutor/conversations/${conversationId}`,
      );
      return data;
    },
    onSuccess: (_data, conversationId) => {
      queryClient.setQueryData<StudentAiTutorConversation[]>(
        STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
        (currentConversations) =>
          removeStudentTutorConversation(currentConversations, conversationId),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_AI_TUTOR_CONVERSATIONS_QUERY_KEY,
      });
      queryClient.removeQueries({
        queryKey: studentAiTutorMessagesQueryKey(conversationId),
      });
    },
  });
}
