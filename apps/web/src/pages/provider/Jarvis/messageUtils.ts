import type { ProviderJarvisChatMessage } from "../../../../shared/concierge";
import type { JarvisMessage } from "./types";

export interface OptimisticJarvisMessages {
  userMessage: JarvisMessage;
  assistantMessage: JarvisMessage;
  assistantId: string;
}

export const createLocalId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const mapMessage = (message: ProviderJarvisChatMessage): JarvisMessage => ({
  id: message.id,
  role: message.role,
  content: message.content,
  created_at: message.created_at,
  status: "saved",
});

export const buildOptimisticJarvisMessages = (
  content: string,
  createdAt = new Date().toISOString(),
): OptimisticJarvisMessages => {
  const assistantId = createLocalId();

  return {
    userMessage: {
      id: createLocalId(),
      role: "user",
      content,
      created_at: createdAt,
      status: "saved",
    },
    assistantMessage: {
      id: assistantId,
      role: "assistant",
      content: "",
      created_at: createdAt,
      status: "streaming",
    },
    assistantId,
  };
};

export const appendAssistantText = (
  current: JarvisMessage[],
  assistantId: string,
  text: string,
): JarvisMessage[] =>
  current.map((message) =>
    message.id === assistantId
      ? { ...message, content: `${message.content}${text}`, status: "streaming" }
      : message,
  );

export const markAssistantSaved = (
  current: JarvisMessage[],
  assistantId: string,
  messageId?: string,
): JarvisMessage[] =>
  current.map((message) =>
    message.id === assistantId
      ? { ...message, id: messageId ?? message.id, status: "saved" }
      : message,
  );

export const markAssistantFailed = (
  current: JarvisMessage[],
  assistantId: string,
  message: string,
): JarvisMessage[] =>
  current.map((entry) =>
    entry.id === assistantId ? { ...entry, content: message, status: "error" } : entry,
  );
