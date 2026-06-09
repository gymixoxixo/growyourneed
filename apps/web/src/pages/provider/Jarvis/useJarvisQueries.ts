import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ConciergeProviderInfo,
  ProviderJarvisChatMessage,
  ProviderJarvisConversation,
} from "../../../../shared/concierge";
import { providerGet, providerPost } from "../api";
import {
  jarvisConversationsQueryKey,
  jarvisMessagesQueryKey,
  jarvisProviderQueryKey,
} from "./queryKeys";

export function useJarvisProviderQuery() {
  return useQuery({
    queryKey: jarvisProviderQueryKey,
    queryFn: () => providerGet<ConciergeProviderInfo>("/provider/concierge/ai-provider"),
    staleTime: 15_000,
  });
}

export function useJarvisConversationsQuery() {
  return useQuery({
    queryKey: jarvisConversationsQueryKey,
    queryFn: () => providerGet<ProviderJarvisConversation[]>("/provider/concierge/conversations"),
    staleTime: 10_000,
  });
}

export function useJarvisMessagesQuery(conversationId: string | null, isStreaming: boolean) {
  return useQuery({
    queryKey: jarvisMessagesQueryKey(conversationId),
    queryFn: () =>
      providerGet<ProviderJarvisChatMessage[]>(
        `/provider/concierge/conversations/${conversationId}/messages`,
      ),
    enabled: Boolean(conversationId) && !isStreaming,
  });
}

export function useStartJarvisProviderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      providerPost<ConciergeProviderInfo, Record<string, never>>(
        "/provider/concierge/ai-provider/start",
        {},
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(jarvisProviderQueryKey, data);
    },
  });
}

export function useJarvisRefreshers() {
  const queryClient = useQueryClient();

  return {
    refreshConversations: () => {
      queryClient
        .invalidateQueries({ queryKey: jarvisConversationsQueryKey })
        .catch(() => undefined);
    },
    refreshMessages: (conversationId: string | null) => {
      if (!conversationId) return;
      queryClient
        .invalidateQueries({ queryKey: jarvisMessagesQueryKey(conversationId) })
        .catch(() => undefined);
    },
  };
}
