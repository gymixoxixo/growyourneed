export const jarvisProviderQueryKey = ["provider", "jarvis", "ai-provider"] as const;
export const jarvisConversationsQueryKey = ["provider", "jarvis", "conversations"] as const;
export const jarvisMessagesQueryKey = (conversationId: string | null) =>
  ["provider", "jarvis", "messages", conversationId] as const;
