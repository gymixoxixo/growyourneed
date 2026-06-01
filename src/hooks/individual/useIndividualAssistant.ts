import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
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

const individualAssistantProviderKey = ["individual", "assistant", "provider"];

export function useIndividualConversations() {
  return useQuery<IndividualConversation[]>({
    queryKey: individualQueryKeys.assistantConversations(),
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/conversations");
      return data.data;
    },
  });
}

export function useIndividualConversationMessages(conversationId: string | null) {
  return useQuery<IndividualChatMessage[]>({
    queryKey: individualQueryKeys.assistantMessages(conversationId),
    queryFn: async () => {
      const { data } = await apiClient.get(
        `/concierge/conversations/${conversationId}/messages`,
      );
      return data.data;
    },
    enabled: Boolean(conversationId),
  });
}

export function useDeleteIndividualConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/concierge/conversations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.assistantConversations(),
      });
    },
  });
}

export function useRenameIndividualConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      const { data } = await apiClient.put(`/concierge/conversations/${id}`, {
        title,
      });
      return data.data as IndividualConversation;
    },
    onSuccess: (_conversation, variables) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.assistantConversations(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.assistantMessages(variables.id),
      });
    },
  });
}

export function useExportIndividualConversation() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.get(`/concierge/conversations/${id}/export`);
      return data.data as IndividualConversationExport;
    },
  });
}

export function useIndividualAIProvider() {
  return useQuery<IndividualAIProviderInfo>({
    queryKey: individualAssistantProviderKey,
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/provider");
      return data.data;
    },
    staleTime: 60_000,
    refetchInterval: (query) =>
      query.state.data?.providerStatus === "starting" ? 3_000 : false,
  });
}

export function useStartIndividualAIProvider() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post("/concierge/provider/start");
      return data.data as IndividualAIProviderInfo;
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

  return useMutation({
    mutationFn: async (payload: {
      messageId: string;
      conversationId?: string;
      rating: AssistantFeedbackRating;
      comment?: string;
    }) => {
      const { data } = await apiClient.post("/concierge/feedback", payload);
      return data.data as { id: string };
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
      const { data } = await apiClient.get("/concierge/feedback/stats");
      return data.data;
    },
  });
}

export function useIndividualKnowledgeEntities() {
  return useQuery<IndividualKnowledgeEntity[]>({
    queryKey: individualQueryKeys.assistantEntities(),
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/knowledge/entities");
      return data.data;
    },
  });
}

export function useIndividualKnowledgeGraph() {
  return useQuery<IndividualKnowledgeGraph>({
    queryKey: individualQueryKeys.assistantGraph(),
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/knowledge/graph");
      return data.data;
    },
  });
}

export function useIndividualKnowledgeAnalytics() {
  return useQuery<{
    recent: IndividualSearchAnalyticsRecord[];
    summary: IndividualSearchAnalyticsSummary;
  }>({
    queryKey: individualQueryKeys.assistantAnalytics(),
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/knowledge/analytics");
      return data.data;
    },
  });
}
