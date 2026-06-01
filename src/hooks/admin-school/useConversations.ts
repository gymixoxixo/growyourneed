import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  confidence_json?: string | null;
  citations_json?: string | null;
  search_method?: string | null;
  attachment_json?: string | null;
  created_at: string;
}

export function useConversations() {
  return useQuery<Conversation[]>({
    queryKey: ["conversations"],
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/conversations");
      return data.data;
    },
  });
}

export function useConversationMessages(conversationId: string | null) {
  return useQuery<ChatMessage[]>({
    queryKey: ["conversation-messages", conversationId],
    queryFn: async () => {
      const { data } = await apiClient.get(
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
      const { data } = await apiClient.post("/concierge/conversations", {
        title,
      });
      return data.data as Conversation;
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

export interface AIProviderInfo {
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

export function useAIProvider() {
  return useQuery<AIProviderInfo>({
    queryKey: ["ai-provider"],
    queryFn: async () => {
      const { data } = await apiClient.get("/concierge/provider");
      return data.data;
    },
    staleTime: 60_000,
    refetchInterval: (query) =>
      query.state.data?.providerStatus === "starting" ? 3_000 : false,
  });
}
