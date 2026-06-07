import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ConciergeChatMessage,
  ConciergeConversation,
  ConciergeFeedbackRequest,
  ConciergeFeedbackResponse,
  ConciergeProviderInfo,
  ConciergeSuccessResponse,
} from "../../../shared/concierge";
import apiClient from "../../lib/api-client";

export type Conversation = ConciergeConversation;
export type ChatMessage = ConciergeChatMessage;
export type AIProviderInfo = ConciergeProviderInfo;

export function useConversations() {
  return useQuery<Conversation[]>({
    queryKey: ["conversations"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<Conversation[]>>(
          "/concierge/conversations",
        );
      return data.data;
    },
  });
}

export function useConversationMessages(conversationId: string | null) {
  return useQuery<ChatMessage[]>({
    queryKey: ["conversation-messages", conversationId],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<ChatMessage[]>>(
          `/concierge/conversations/${conversationId}/messages`,
        );
      return data.data;
    },
    enabled: !!conversationId,
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title?: string) => {
      const { data } =
        await apiClient.post<ConciergeSuccessResponse<Conversation>>(
          "/concierge/conversations",
          {
            title,
          },
        );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["conversations"] }),
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/concierge/conversations/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["conversations"] }),
  });
}

export function useSubmitConciergeFeedback() {
  return useMutation({
    mutationFn: async (payload: ConciergeFeedbackRequest) => {
      const { data } =
        await apiClient.post<ConciergeSuccessResponse<ConciergeFeedbackResponse>>(
          "/concierge/feedback",
          payload,
        );
      return data.data;
    },
  });
}

export function useAIProvider() {
  return useQuery<AIProviderInfo>({
    queryKey: ["ai-provider"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<AIProviderInfo>>(
          "/concierge/provider",
        );
      return data.data;
    },
    staleTime: 60_000,
    refetchInterval: (query) =>
      query.state.data?.providerStatus === "starting" ? 3_000 : false,
  });
}
