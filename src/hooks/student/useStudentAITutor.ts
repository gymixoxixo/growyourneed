import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface Conversation {
  id: string;
  title: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  school_id: string;
  created_at: string;
}

interface StartConversationPayload {
  title?: string;
}

interface SendMessagePayload {
  conversationId: string;
  message: string;
}

interface ChatReply {
  userMessageId: string;
  reply: string;
  id: string;
}

export function useStudentConversations() {
  return useQuery<Conversation[]>({
    queryKey: ["student-ai-conversations"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: Conversation[];
      }>("/student/ai-tutor/conversations");
      return data.data ?? [];
    },
  });
}

export function useConversationMessages(conversationId: string | null) {
  return useQuery<ChatMessage[]>({
    queryKey: ["student-ai-messages", conversationId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ChatMessage[];
      }>(`/student/ai-tutor/conversations/${conversationId}/messages`);
      return data.data ?? [];
    },
    enabled: !!conversationId,
  });
}

export function useStartConversation() {
  const queryClient = useQueryClient();
  return useMutation<Conversation, Error, StartConversationPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: Conversation;
      }>("/student/ai-tutor/conversations", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["student-ai-conversations"],
      }),
  });
}

export function useSendTutorMessage() {
  const queryClient = useQueryClient();
  return useMutation<ChatReply, Error, SendMessagePayload>({
    mutationFn: async ({ conversationId, message }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: ChatReply;
      }>(`/student/ai-tutor/conversations/${conversationId}/chat`, {
        message,
      });
      return data.data;
    },
    onSuccess: (_data, { conversationId }) => {
      queryClient.invalidateQueries({
        queryKey: ["student-ai-messages", conversationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["student-ai-conversations"],
      });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (conversationId) => {
      await apiClient.delete(
        `/student/ai-tutor/conversations/${conversationId}`,
      );
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["student-ai-conversations"],
      }),
  });
}
