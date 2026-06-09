import type {
  ConciergeProviderInfo,
  ProviderJarvisConversation,
} from "../../../../shared/concierge";

export const jarvisTabs = ["chat", "readiness"] as const;

export type JarvisTab = (typeof jarvisTabs)[number];
export type JarvisMessageStatus = "saved" | "streaming" | "error";

export interface JarvisMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  status: JarvisMessageStatus;
}

export interface ProviderJarvisVoiceController {
  recognitionSupported: boolean;
  speechSupported: boolean;
  isListening: boolean;
  speechEnabled: boolean;
  interimTranscript: string;
  voiceError: string | null;
  toggleListening: () => void;
  toggleSpeech: () => void;
  stopSpeaking: () => void;
}

export interface ProviderJarvisController {
  activeTab: JarvisTab;
  provider: ConciergeProviderInfo | undefined;
  providerReady: boolean;
  providerIsLoading: boolean;
  providerIsError: boolean;
  providerError: Error | null;
  refetchProvider: () => void;
  conversations: ProviderJarvisConversation[];
  conversationsIsLoading: boolean;
  selectedConversationId: string | null;
  messages: JarvisMessage[];
  messagesIsLoading: boolean;
  messagesIsError: boolean;
  messagesError: Error | null;
  refetchMessages: () => void;
  draft: string;
  sendError: string | null;
  suggestions: string[];
  isStreaming: boolean;
  startProvider: () => void;
  startProviderIsPending: boolean;
  startProviderIsError: boolean;
  startProviderError: Error | null;
  beginNewChat: () => void;
  selectConversation: (conversationId: string) => void;
  setDraft: (value: string) => void;
  submit: () => Promise<void>;
  abort: () => void;
  voice: ProviderJarvisVoiceController;
}
