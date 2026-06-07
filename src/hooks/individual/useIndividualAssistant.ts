import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  AssistantFeedbackRating,
  IndividualAssistantFeedbackSummary,
  IndividualConversation,
  IndividualConversationExport,
  IndividualChatMessage,
  IndividualKnowledgeEntity,
  IndividualKnowledgeGraph,
  IndividualSearchAnalyticsRecord,
  IndividualSearchAnalyticsSummary,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualAssistantConversationCaches } from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

interface IndividualStatusResponse {
  status: "success";
}

export interface IndividualAIProviderInfo {
  provider: "ollama" | "gemini";
  model: string;
  providerStatus:
    | "connected"
    | "starting"
    | "offline"
    | "missing_model"
    | "missing_key";
  ready: boolean;
  statusMessage: string;
  autoStartSupported: boolean;
  manualCommand?: string;
  capabilities: {
    chat: boolean;
    training: boolean;
  };
}

interface IndividualAssistantFeedbackPayload {
  messageId: string;
  conversationId?: string;
  rating: AssistantFeedbackRating;
  comment?: string;
}

interface IndividualAssistantFeedbackResult {
  id: string;
}

interface IndividualKnowledgeAnalyticsResponse {
  recent: IndividualSearchAnalyticsRecord[];
  summary: IndividualSearchAnalyticsSummary;
}

const individualAssistantProviderKey = [
  "individual",
  "assistant",
  "provider",
] as const;

export function useIndividualConversations() {
  return useQuery<IndividualConversation[]>({
    queryKey: individualQueryKeys.assistantConversations(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualConversation[]>
      >("/concierge/conversations");
      if (!Array.isArray(data.data)) {
        throw new Error("Conversation list response was incomplete.");
      }
      return data.data;
    },
  });
}

export function useIndividualConversationMessages(conversationId: string | null) {
  return useQuery<IndividualChatMessage[]>({
    queryKey: individualQueryKeys.assistantMessages(conversationId),
    queryFn: async () => {
      if (!conversationId) {
        throw new Error("Conversation id is required.");
      }

      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualChatMessage[]>
      >(
        `/concierge/conversations/${conversationId}/messages`,
      );
      if (!Array.isArray(data.data)) {
        throw new Error("Conversation messages response was incomplete.");
      }
      return data.data;
    },
    enabled: Boolean(conversationId),
  });
}

export function useDeleteIndividualConversation() {
  const queryClient = useQueryClient();

  return useMutation<IndividualStatusResponse, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<IndividualStatusResponse>(
        `/concierge/conversations/${id}`,
      );
      return data;
    },
    onSuccess: (_data, id) => {
      invalidateIndividualAssistantConversationCaches(queryClient, id);
    },
  });
}

export function useRenameIndividualConversation() {
  const queryClient = useQueryClient();

  return useMutation<
    IndividualConversation,
    ApiError,
    { id: string; title: string }
  >({
    mutationFn: async ({ id, title }) => {
      const { data } = await apiClient.put<
        IndividualApiResponse<IndividualConversation>
      >(`/concierge/conversations/${id}`, {
        title,
      });
      return data.data;
    },
    onSuccess: (_conversation, variables) => {
      invalidateIndividualAssistantConversationCaches(queryClient, variables.id);
    },
  });
}

export function useExportIndividualConversation() {
  return useMutation<IndividualConversationExport, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualConversationExport>
      >(`/concierge/conversations/${id}/export`);
      return data.data;
    },
  });
}

export function useIndividualAIProvider() {
  return useQuery<IndividualAIProviderInfo>({
    queryKey: individualAssistantProviderKey,
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualAIProviderInfo>
      >("/concierge/provider");
      return data.data;
    },
    staleTime: 60_000,
    refetchInterval: (query) =>
      query.state.data?.providerStatus === "starting" ? 3_000 : false,
  });
}

export function useStartIndividualAIProvider() {
  const queryClient = useQueryClient();

  return useMutation<IndividualAIProviderInfo, ApiError>({
    mutationFn: async () => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualAIProviderInfo>
      >("/concierge/provider/start");
      return data.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: individualAssistantProviderKey,
      });
    },
  });
}

export function useSubmitIndividualAssistantFeedback() {
  const queryClient = useQueryClient();

  return useMutation<
    IndividualAssistantFeedbackResult,
    ApiError,
    IndividualAssistantFeedbackPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualAssistantFeedbackResult>
      >("/concierge/feedback", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.assistantFeedbackSummary(),
      });
    },
  });
}

export function useIndividualAssistantFeedbackSummary() {
  return useQuery<IndividualAssistantFeedbackSummary>({
    queryKey: individualQueryKeys.assistantFeedbackSummary(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualAssistantFeedbackSummary>
      >("/concierge/feedback/stats");
      return data.data;
    },
  });
}

export function useIndividualKnowledgeEntities() {
  return useQuery<IndividualKnowledgeEntity[]>({
    queryKey: individualQueryKeys.assistantEntities(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualKnowledgeEntity[]>
      >("/concierge/knowledge/entities");
      if (!Array.isArray(data.data)) {
        throw new Error("Knowledge entities response was incomplete.");
      }
      return data.data;
    },
  });
}

export function useIndividualKnowledgeGraph() {
  return useQuery<IndividualKnowledgeGraph>({
    queryKey: individualQueryKeys.assistantGraph(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualKnowledgeGraph>
      >("/concierge/knowledge/graph");
      if (
        !Array.isArray(data.data.entities) ||
        !Array.isArray(data.data.relations)
      ) {
        throw new Error("Knowledge graph response was incomplete.");
      }
      return data.data;
    },
  });
}

export function useIndividualKnowledgeAnalytics() {
  return useQuery<IndividualKnowledgeAnalyticsResponse>({
    queryKey: individualQueryKeys.assistantAnalytics(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualKnowledgeAnalyticsResponse>
      >("/concierge/knowledge/analytics");
      if (!Array.isArray(data.data.recent)) {
        throw new Error("Knowledge analytics response was incomplete.");
      }
      return data.data;
    },
  });
}
