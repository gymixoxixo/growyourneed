import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Cpu,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { type RefObject, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type {
  ConciergeProviderInfo,
  ProviderJarvisConversation,
} from "../../../../shared/concierge";
import { getProviderErrorMessage } from "../api";
import { EmptyState, formatDate, InlineErrorState, InlineLoadingState, SectionCard } from "../ui";
import type { JarvisMessage, ProviderJarvisVoiceController } from "./types";

interface ProviderStatusPillProps {
  provider?: ConciergeProviderInfo;
}

export function ProviderStatusPill({ provider }: ProviderStatusPillProps) {
  const { t } = useTranslation();
  const ready = Boolean(provider?.ready && provider.capabilities.chat);
  const tone = ready
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : provider?.providerStatus === "starting"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-rose-200 bg-rose-50 text-rose-700";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${tone}`}
    >
      {ready ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
      {ready
        ? t("provider.jarvis.ready", { defaultValue: "Ready" })
        : t("provider.jarvis.notReady", { defaultValue: "Not ready" })}
    </span>
  );
}

function ProviderJarvisMessage({ message }: { message: JarvisMessage }) {
  const { t } = useTranslation();
  const isAssistant = message.role === "assistant";
  const isError = message.status === "error";

  return (
    <div className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[86%] rounded-3xl border px-4 py-3 shadow-[0_10px_24px_rgba(15,23,42,0.06)] ${
          isAssistant
            ? isError
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-slate-200/80 bg-white text-[var(--app-text)]"
            : "border-cyan-500/20 bg-cyan-600 text-white"
        }`}
      >
        <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] uppercase opacity-75">
          {isAssistant ? (
            <Bot className="h-3.5 w-3.5" />
          ) : (
            <MessageSquare className="h-3.5 w-3.5" />
          )}
          {isAssistant
            ? t("provider.jarvis.assistantName", { defaultValue: "Jarvis" })
            : t("provider.jarvis.providerName", { defaultValue: "Provider" })}
          {message.status === "streaming" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : null}
        </div>
        {message.content ? (
          <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
        ) : (
          <p className="text-sm leading-6 opacity-70">
            {t("provider.jarvis.streaming", { defaultValue: "Jarvis is responding..." })}
          </p>
        )}
      </div>
    </div>
  );
}

interface JarvisHistoryPanelProps {
  conversations: ProviderJarvisConversation[];
  conversationsIsLoading: boolean;
  selectedConversationId: string | null;
  beginNewChat: () => void;
  selectConversation: (conversationId: string) => void;
}

export function JarvisHistoryPanel({
  conversations,
  conversationsIsLoading,
  selectedConversationId,
  beginNewChat,
  selectConversation,
}: JarvisHistoryPanelProps) {
  const { t } = useTranslation();

  return (
    <aside className="hidden min-h-0 flex-col gap-4 overflow-hidden lg:flex">
      <SectionCard
        title={t("provider.jarvis.history", { defaultValue: "History" })}
        subtitle={t("provider.jarvis.historySubtitle", {
          defaultValue: "Provider-owned sessions",
        })}
        action={
          <button
            type="button"
            onClick={beginNewChat}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("provider.jarvis.newChat", { defaultValue: "New" })}
          </button>
        }
        className="min-h-0 flex-1"
        bodyClassName="min-h-0"
      >
        <div className="max-h-[calc(100vh-18rem)] space-y-2 overflow-auto pr-1">
          {conversationsIsLoading ? (
            <InlineLoadingState
              label={t("provider.jarvis.loadingHistory", { defaultValue: "Loading history" })}
            />
          ) : conversations.length ? (
            conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => selectConversation(conversation.id)}
                className={`w-full rounded-2xl border px-3 py-3 text-start transition ${
                  selectedConversationId === conversation.id
                    ? "border-cyan-300 bg-cyan-50 text-cyan-950"
                    : "border-slate-200/80 bg-white/70 text-[var(--app-text)] hover:bg-white"
                }`}
              >
                <p className="line-clamp-2 text-sm font-semibold">{conversation.title}</p>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                  {formatDate(conversation.updated_at)}
                </p>
              </button>
            ))
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-200/80 bg-white/70 px-4 py-5 text-sm text-[var(--app-text-muted)]">
              {t("provider.jarvis.noHistory", { defaultValue: "No Jarvis sessions yet." })}
            </p>
          )}
        </div>
      </SectionCard>
    </aside>
  );
}

interface JarvisChatHeaderProps {
  provider?: ConciergeProviderInfo;
}

export function JarvisChatHeader({ provider }: JarvisChatHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 px-5 py-4">
      <div className="flex min-w-0 items-start gap-3">
        <div className="rounded-2xl bg-cyan-500/10 p-3 text-cyan-700">
          <Bot className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.24em] text-cyan-700 uppercase">
            {t("provider.jarvis.eyebrow", { defaultValue: "AI concierge" })}
          </p>
          <h1 className="mt-1 text-xl font-semibold text-[var(--app-text)]">
            {t("provider.jarvis.title", { defaultValue: "Jarvis for providers" })}
          </h1>
          <p className="mt-1 text-sm text-[var(--app-text-muted)]">
            {provider?.statusMessage ??
              t("provider.jarvis.statusUnavailable", {
                defaultValue: "Provider status unavailable.",
              })}
          </p>
        </div>
      </div>
      <ProviderStatusPill provider={provider} />
    </div>
  );
}

interface JarvisUnavailableBannerProps {
  provider?: ConciergeProviderInfo;
  providerReady: boolean;
  startProvider: () => void;
  startProviderIsPending: boolean;
}

export function JarvisUnavailableBanner({
  provider,
  providerReady,
  startProvider,
  startProviderIsPending,
}: JarvisUnavailableBannerProps) {
  const { t } = useTranslation();

  if (providerReady) return null;

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <span>{provider?.statusMessage}</span>
        {provider?.autoStartSupported ? (
          <button
            type="button"
            onClick={startProvider}
            disabled={startProviderIsPending}
            className="inline-flex items-center gap-2 rounded-full bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {startProviderIsPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cpu className="h-3.5 w-3.5" />
            )}
            {t("provider.jarvis.startProvider", { defaultValue: "Start provider" })}
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface JarvisMessagesPanelProps {
  selectedConversationId: string | null;
  messages: JarvisMessage[];
  messagesIsLoading: boolean;
  messagesIsError: boolean;
  messagesError: Error | null;
  refetchMessages: () => void;
  suggestions: string[];
  setDraft: (value: string) => void;
}

export function JarvisMessagesPanel({
  selectedConversationId,
  messages,
  messagesIsLoading,
  messagesIsError,
  messagesError,
  refetchMessages,
  suggestions,
  setDraft,
}: JarvisMessagesPanelProps) {
  const { t } = useTranslation();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  });

  if (messagesIsLoading && selectedConversationId) {
    return (
      <InlineLoadingState
        label={t("provider.jarvis.loadingMessages", { defaultValue: "Loading messages" })}
      />
    );
  }

  if (messagesIsError) {
    return (
      <InlineErrorState
        title={t("provider.jarvis.messagesErrorTitle", {
          defaultValue: "Messages could not load",
        })}
        description={getProviderErrorMessage(
          messagesError,
          t("provider.jarvis.messagesErrorDescription", {
            defaultValue: "The selected Jarvis session could not be loaded.",
          }),
        )}
        onRetry={refetchMessages}
      />
    );
  }

  if (messages.length) {
    return <JarvisSavedMessages endRef={endRef} messages={messages} />;
  }

  return <JarvisEmptyPrompts suggestions={suggestions} setDraft={setDraft} />;
}

function JarvisSavedMessages({
  endRef,
  messages,
}: {
  endRef: RefObject<HTMLDivElement>;
  messages: JarvisMessage[];
}) {
  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <ProviderJarvisMessage key={message.id} message={message} />
      ))}
      <div ref={endRef} />
    </div>
  );
}

function JarvisEmptyPrompts({
  suggestions,
  setDraft,
}: {
  suggestions: string[];
  setDraft: (value: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <EmptyState
      icon={Bot}
      title={t("provider.jarvis.emptyTitle", { defaultValue: "Ask Jarvis" })}
      description={t("provider.jarvis.emptyDescription", {
        defaultValue:
          "Use live provider telemetry to review readiness, revenue, support, adoption, and operational risk.",
      })}
      action={
        <div className="mt-5 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setDraft(suggestion)}
              className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-start text-sm font-medium text-[var(--app-text)] transition hover:border-cyan-200 hover:bg-cyan-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      }
    />
  );
}

interface JarvisComposerProps {
  draft: string;
  providerReady: boolean;
  isStreaming: boolean;
  voice: ProviderJarvisVoiceController;
  setDraft: (value: string) => void;
  submit: () => Promise<void>;
  abort: () => void;
}

interface JarvisVoiceButtonProps {
  voice: ProviderJarvisVoiceController;
  disabled: boolean;
}

function JarvisVoiceButton({ voice, disabled }: JarvisVoiceButtonProps) {
  const { t } = useTranslation();
  const label = voice.isListening
    ? t("provider.jarvis.voice.stopListening", { defaultValue: "Stop voice input" })
    : t("provider.jarvis.voice.startListening", { defaultValue: "Start voice input" });

  return (
    <button
      type="button"
      onClick={voice.toggleListening}
      disabled={disabled}
      title={label}
      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition ${
        voice.isListening
          ? "border-cyan-300 bg-cyan-50 text-cyan-700"
          : "border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50"
      } disabled:cursor-not-allowed disabled:opacity-50`}
      aria-label={label}
    >
      {voice.isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  );
}

function JarvisSpeechButton({ voice }: { voice: ProviderJarvisVoiceController }) {
  const { t } = useTranslation();
  const label = voice.speechEnabled
    ? t("provider.jarvis.voice.disableSpeech", {
        defaultValue: "Disable spoken replies",
      })
    : t("provider.jarvis.voice.enableSpeech", { defaultValue: "Enable spoken replies" });

  return (
    <button
      type="button"
      onClick={voice.toggleSpeech}
      disabled={!voice.speechSupported}
      title={label}
      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition ${
        voice.speechEnabled
          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
          : "border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50"
      } disabled:cursor-not-allowed disabled:opacity-50`}
      aria-label={label}
    >
      {voice.speechEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </button>
  );
}

function JarvisSubmitButton({
  abort,
  canSubmit,
  isStreaming,
}: {
  abort: () => void;
  canSubmit: boolean;
  isStreaming: boolean;
}) {
  const { t } = useTranslation();

  if (isStreaming) {
    return (
      <button
        type="button"
        onClick={abort}
        className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
        aria-label={t("provider.jarvis.stop", { defaultValue: "Stop response" })}
      >
        <Square className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button
      type="submit"
      disabled={!canSubmit}
      className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-600 text-white shadow-[0_14px_30px_rgba(8,145,178,0.24)] transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
      aria-label={t("provider.jarvis.send", { defaultValue: "Send message" })}
    >
      <Send className="h-4 w-4" />
    </button>
  );
}

function JarvisVoiceStatus({ voice }: { voice: ProviderJarvisVoiceController }) {
  const { t } = useTranslation();

  return (
    <>
      {voice.interimTranscript ? (
        <p className="mt-2 text-xs font-medium text-cyan-700">
          {t("provider.jarvis.voice.listening", {
            defaultValue: "Listening: {{transcript}}",
            transcript: voice.interimTranscript,
          })}
        </p>
      ) : null}
      {voice.voiceError ? (
        <p className="mt-2 text-xs font-medium text-rose-700">{voice.voiceError}</p>
      ) : null}
    </>
  );
}

export function JarvisComposer({
  draft,
  providerReady,
  isStreaming,
  voice,
  setDraft,
  submit,
  abort,
}: JarvisComposerProps) {
  const { t } = useTranslation();
  const voiceInputDisabled = !voice.recognitionSupported || isStreaming || !providerReady;

  return (
    <div className="border-t border-slate-200/80 bg-white/85 px-5 py-4">
      <form
        className="flex items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit().catch(() => undefined);
        }}
      >
        <JarvisVoiceButton disabled={voiceInputDisabled} voice={voice} />
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          disabled={isStreaming || !providerReady}
          rows={2}
          maxLength={5000}
          aria-label={t("provider.jarvis.inputLabel", { defaultValue: "Message Jarvis" })}
          placeholder={
            providerReady
              ? t("provider.jarvis.inputPlaceholder", {
                  defaultValue: "Ask about readiness, revenue, support, adoption, or risk...",
                })
              : t("provider.jarvis.inputDisabled", {
                  defaultValue: "Jarvis is unavailable until the AI provider is ready.",
                })
          }
          className="min-h-[3.5rem] flex-1 resize-none rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm text-[var(--app-text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.98)] outline-none transition focus:border-cyan-300 focus:ring-4 focus:ring-cyan-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
        />
        <JarvisSpeechButton voice={voice} />
        <JarvisSubmitButton
          abort={abort}
          canSubmit={Boolean(draft.trim() && providerReady)}
          isStreaming={isStreaming}
        />
      </form>
      <JarvisVoiceStatus voice={voice} />
    </div>
  );
}
