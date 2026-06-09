import { type Dispatch, type MutableRefObject, type SetStateAction, useCallback } from "react";
import type { StreamCallbacks } from "../../../hooks/useConciergeStream";
import { buildOptimisticJarvisMessages } from "./messageUtils";
import type { JarvisMessage } from "./types";

type JarvisStream = (
  payload: { message: string; conversationId?: string },
  callbacks: StreamCallbacks,
) => Promise<void>;

interface JarvisSubmitOptions {
  draft: string;
  isStreaming: boolean;
  providerReady: boolean;
  selectedConversationId: string | null;
  stream: JarvisStream;
  pendingAssistantIdRef: MutableRefObject<string | null>;
  setMessages: Dispatch<SetStateAction<JarvisMessage[]>>;
  setDraft: (value: string) => void;
  setSendError: (value: string | null) => void;
  setSelectedConversationId: (conversationId: string | null) => void;
  appendToAssistant: (assistantId: string, text: string) => void;
  markAssistantDone: (assistantId: string, messageId?: string) => void;
  markAssistantError: (assistantId: string, message: string) => void;
  refreshConversations: () => void;
  refreshMessages: (conversationId: string | null) => void;
}

interface PendingJarvisSend {
  message: string;
  assistantId: string;
  activeConversationId: string | null;
}

function beginOptimisticSend(options: JarvisSubmitOptions): PendingJarvisSend | null {
  const message = options.draft.trim();
  if (!message || options.isStreaming || !options.providerReady) return null;

  const optimistic = buildOptimisticJarvisMessages(message);
  options.pendingAssistantIdRef.current = optimistic.assistantId;
  options.setMessages((current) => [
    ...current,
    optimistic.userMessage,
    optimistic.assistantMessage,
  ]);
  options.setDraft("");
  options.setSendError(null);

  return {
    message,
    assistantId: optimistic.assistantId,
    activeConversationId: options.selectedConversationId,
  };
}

function createStreamCallbacks(
  options: JarvisSubmitOptions,
  pending: PendingJarvisSend,
): StreamCallbacks {
  let activeConversationId = pending.activeConversationId;

  return {
    onMeta: (meta) => {
      if (meta.conversationId) {
        activeConversationId = meta.conversationId;
        options.setSelectedConversationId(meta.conversationId);
        options.refreshConversations();
      }
      if (meta.messageId && options.pendingAssistantIdRef.current) {
        options.markAssistantDone(options.pendingAssistantIdRef.current, meta.messageId);
      }
    },
    onDelta: (text) => options.appendToAssistant(pending.assistantId, text),
    onDone: () => {
      options.markAssistantDone(pending.assistantId);
      options.pendingAssistantIdRef.current = null;
      options.refreshConversations();
      options.refreshMessages(activeConversationId);
    },
    onError: (messageText) => {
      options.setSendError(messageText);
      options.markAssistantError(pending.assistantId, messageText);
      options.pendingAssistantIdRef.current = null;
    },
  };
}

export function useJarvisSubmit(options: JarvisSubmitOptions) {
  return useCallback(async () => {
    const pending = beginOptimisticSend(options);
    if (!pending) return;

    await options.stream(
      {
        message: pending.message,
        conversationId: options.selectedConversationId ?? undefined,
      },
      createStreamCallbacks(options, pending),
    );
  }, [options]);
}
