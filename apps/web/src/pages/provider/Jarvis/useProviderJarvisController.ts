import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useConciergeStream } from "../../../hooks/useConciergeStream";
import { useProviderSubroute } from "../routing";
import { jarvisTabs, type ProviderJarvisController } from "./types";
import { useJarvisConversationState, useSyncJarvisMessages } from "./useJarvisConversationState";
import {
  useJarvisConversationsQuery,
  useJarvisMessagesQuery,
  useJarvisProviderQuery,
  useJarvisRefreshers,
  useStartJarvisProviderMutation,
} from "./useJarvisQueries";
import { useJarvisSubmit } from "./useJarvisSubmit";
import { useJarvisVoice } from "./useJarvisVoice";

const useJarvisSuggestions = () => {
  const { t } = useTranslation();

  return useMemo(
    () => [
      t("provider.jarvis.prompt.priority", {
        defaultValue: "What should I prioritize across the provider console today?",
      }),
      t("provider.jarvis.prompt.support", {
        defaultValue: "Summarize support and SLA risk.",
      }),
      t("provider.jarvis.prompt.revenue", {
        defaultValue: "Where is revenue or collections pressure highest?",
      }),
      t("provider.jarvis.prompt.readiness", {
        defaultValue: "Which readiness blockers should I clear first?",
      }),
    ],
    [t],
  );
};

export function useProviderJarvisController(): ProviderJarvisController {
  const activeTab = useProviderSubroute(jarvisTabs, "chat");
  const { isStreaming, stream, abort } = useConciergeStream({
    streamUrl: "/api/provider/concierge/chat/stream",
  });
  const providerQuery = useJarvisProviderQuery();
  const conversationsQuery = useJarvisConversationsQuery();
  const provider = providerQuery.data;
  const providerReady = Boolean(provider?.ready && provider.capabilities.chat);
  const state = useJarvisConversationState(abort);
  const messagesQuery = useJarvisMessagesQuery(state.selectedConversationId, isStreaming);
  const startProviderMutation = useStartJarvisProviderMutation();
  const refreshers = useJarvisRefreshers();
  const suggestions = useJarvisSuggestions();
  useSyncJarvisMessages(state.setMessages, messagesQuery.data, isStreaming);
  const voice = useJarvisVoice({
    draft: state.draft,
    isStreaming,
    messages: state.messages,
    providerReady,
    setDraft: state.setDraft,
  });

  const submit = useJarvisSubmit({
    ...state,
    isStreaming,
    providerReady,
    stream,
    refreshConversations: refreshers.refreshConversations,
    refreshMessages: refreshers.refreshMessages,
  });

  return buildProviderJarvisController({
    activeTab,
    provider,
    providerReady,
    providerQuery,
    conversations: conversationsQuery.data ?? [],
    conversationsIsLoading: conversationsQuery.isLoading,
    messagesQuery,
    state,
    suggestions,
    isStreaming,
    voice,
    startProviderMutation,
    submit,
    abort,
  });
}

interface ControllerParts {
  activeTab: ProviderJarvisController["activeTab"];
  provider: ProviderJarvisController["provider"];
  providerReady: boolean;
  providerQuery: ReturnType<typeof useJarvisProviderQuery>;
  conversations: ProviderJarvisController["conversations"];
  conversationsIsLoading: boolean;
  messagesQuery: ReturnType<typeof useJarvisMessagesQuery>;
  state: ReturnType<typeof useJarvisConversationState>;
  suggestions: string[];
  isStreaming: boolean;
  voice: ProviderJarvisController["voice"];
  startProviderMutation: ReturnType<typeof useStartJarvisProviderMutation>;
  submit: () => Promise<void>;
  abort: () => void;
}

function buildProviderJarvisController(parts: ControllerParts): ProviderJarvisController {
  return {
    activeTab: parts.activeTab,
    provider: parts.provider,
    providerReady: parts.providerReady,
    providerIsLoading: parts.providerQuery.isLoading,
    providerIsError: parts.providerQuery.isError,
    providerError: parts.providerQuery.error,
    refetchProvider: () => {
      parts.providerQuery.refetch().catch(() => undefined);
    },
    conversations: parts.conversations,
    conversationsIsLoading: parts.conversationsIsLoading,
    selectedConversationId: parts.state.selectedConversationId,
    messages: parts.state.messages,
    messagesIsLoading: parts.messagesQuery.isLoading,
    messagesIsError: parts.messagesQuery.isError,
    messagesError: parts.messagesQuery.error,
    refetchMessages: () => {
      parts.messagesQuery.refetch().catch(() => undefined);
    },
    draft: parts.state.draft,
    sendError: parts.state.sendError,
    suggestions: parts.suggestions,
    isStreaming: parts.isStreaming,
    startProvider: () => parts.startProviderMutation.mutate(),
    startProviderIsPending: parts.startProviderMutation.isPending,
    startProviderIsError: parts.startProviderMutation.isError,
    startProviderError: parts.startProviderMutation.error,
    beginNewChat: parts.state.beginNewChat,
    selectConversation: parts.state.selectConversation,
    setDraft: parts.state.setDraft,
    submit: parts.submit,
    abort: parts.abort,
    voice: parts.voice,
  };
}
