import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ProviderJarvisChatMessage } from "../../../../shared/concierge";
import {
  appendAssistantText,
  mapMessage,
  markAssistantFailed,
  markAssistantSaved,
} from "./messageUtils";
import type { JarvisMessage } from "./types";

export interface JarvisConversationState {
  selectedConversationId: string | null;
  setSelectedConversationId: (conversationId: string | null) => void;
  messages: JarvisMessage[];
  setMessages: Dispatch<SetStateAction<JarvisMessage[]>>;
  draft: string;
  setDraft: (value: string) => void;
  sendError: string | null;
  setSendError: (value: string | null) => void;
  pendingAssistantIdRef: MutableRefObject<string | null>;
  beginNewChat: () => void;
  selectConversation: (conversationId: string) => void;
  appendToAssistant: (assistantId: string, text: string) => void;
  markAssistantDone: (assistantId: string, messageId?: string) => void;
  markAssistantError: (assistantId: string, message: string) => void;
}

export function useJarvisConversationState(abort: () => void): JarvisConversationState {
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<JarvisMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const pendingAssistantIdRef = useRef<string | null>(null);

  const beginNewChat = useCallback(() => {
    abort();
    setSelectedConversationId(null);
    setMessages([]);
    setDraft("");
    setSendError(null);
  }, [abort]);

  const selectConversation = useCallback(
    (conversationId: string) => {
      abort();
      setSelectedConversationId(conversationId);
      setSendError(null);
    },
    [abort],
  );

  return {
    selectedConversationId,
    setSelectedConversationId,
    messages,
    setMessages,
    draft,
    setDraft,
    sendError,
    setSendError,
    pendingAssistantIdRef,
    beginNewChat,
    selectConversation,
    appendToAssistant: (assistantId, text) =>
      setMessages((current) => appendAssistantText(current, assistantId, text)),
    markAssistantDone: (assistantId, messageId) =>
      setMessages((current) => markAssistantSaved(current, assistantId, messageId)),
    markAssistantError: (assistantId, message) =>
      setMessages((current) => markAssistantFailed(current, assistantId, message)),
  };
}

export function useSyncJarvisMessages(
  setMessages: Dispatch<SetStateAction<JarvisMessage[]>>,
  messagesData: ProviderJarvisChatMessage[] | undefined,
  isStreaming: boolean,
) {
  useEffect(() => {
    if (messagesData && !isStreaming) {
      setMessages(messagesData.map(mapMessage));
    }
  }, [isStreaming, messagesData, setMessages]);
}
