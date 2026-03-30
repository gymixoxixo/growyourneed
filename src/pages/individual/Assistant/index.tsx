import { useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Brain,
  FileText,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  useAIProvider,
  useConversationMessages,
  useConversations,
  useDeleteConversation,
} from "../../../hooks/admin-school/useConversations";
import { useConciergeStream } from "../../../hooks/useConciergeStream";
import {
  useCreateIndividualTrainingSource,
  useDeleteIndividualTrainingSource,
  useIndividualKnowledgeDocuments,
  useIndividualKnowledgeStats,
  useIndividualTrainingJobs,
  useIndividualTrainingSources,
  useStartIndividualTrainingJob,
} from "../../../hooks/individual";
import {
  EmptyState,
  formatDateTime,
  formatRelativeTime,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
} from "../ui";

type AssistantTab = "chat" | "knowledge";
type KnowledgeDocument = {
  id: string;
  title: string;
  type?: string | null;
  created_at: string;
};

interface ChatUiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

const initialAssistantMessage: ChatUiMessage = {
  id: "assistant-welcome",
  role: "assistant",
  content:
    "Ask me about your files, notes, billing context, or account activity. I can search your personal workspace and answer from what you've stored here.",
  created_at: new Date().toISOString(),
};

const getTab = (): AssistantTab => {
  const slug = window.location.pathname.split("/").filter(Boolean)[2];
  return slug === "knowledge" ? "knowledge" : "chat";
};

const mapConversationMessages = (
  messages?: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    created_at: string;
  }>,
): ChatUiMessage[] =>
  messages && messages.length > 0 ? messages : [initialAssistantMessage];

export default function IndividualAssistantPage() {
  const tab = getTab();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: conversations = [] } = useConversations();
  const { data: provider } = useAIProvider();
  const deleteConversation = useDeleteConversation();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const { data: loadedMessages } = useConversationMessages(conversationId);
  const { isStreaming, stream, streamWithFile, abort } = useConciergeStream();

  const { data: knowledgeStats } = useIndividualKnowledgeStats();
  const { data: trainingSources = [] } = useIndividualTrainingSources();
  const { data: trainingJobs = [] } = useIndividualTrainingJobs();
  const { data: knowledgeDocs = [] } = useIndividualKnowledgeDocuments();
  const createTrainingSource = useCreateIndividualTrainingSource();
  const deleteTrainingSource = useDeleteIndividualTrainingSource();
  const startTrainingJob = useStartIndividualTrainingJob();

  const [messages, setMessages] = useState<ChatUiMessage[]>([
    initialAssistantMessage,
  ]);
  const [input, setInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [streamError, setStreamError] = useState("");
  const [sourceForm, setSourceForm] = useState({
    source_type: "text" as "text" | "qa_pair",
    title: "",
    content: "",
    question: "",
    answer: "",
  });

  useEffect(() => {
    if (!isStreaming) {
      setMessages(mapConversationMessages(loadedMessages));
    }
  }, [conversationId, isStreaming, loadedMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const activeConversationTitle = useMemo(() => {
    return conversations.find((item) => item.id === conversationId)?.title || "";
  }, [conversationId, conversations]);

  const handleNewChat = () => {
    abort();
    setConversationId(null);
    setMessages([initialAssistantMessage]);
    setInput("");
    setSelectedFile(null);
    setStreamError("");
  };

  const handleDeleteConversation = async (id: string) => {
    if (!window.confirm("Delete this conversation?")) return;
    await deleteConversation.mutateAsync(id);
    if (conversationId === id) {
      handleNewChat();
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed && !selectedFile) return;

    const optimisticUserMessage: ChatUiMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed || `Attached file: ${selectedFile?.name}`,
      created_at: new Date().toISOString(),
    };
    const optimisticAssistantMessage: ChatUiMessage = {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      content: "",
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [
      ...current.filter((item) => item.id !== initialAssistantMessage.id),
      optimisticUserMessage,
      optimisticAssistantMessage,
    ]);
    setInput("");
    setStreamError("");

    const currentConversationId = conversationId;
    const currentFile = selectedFile;
    setSelectedFile(null);

    const commonCallbacks = {
      onMeta: (meta: { conversationId?: string }) => {
        if (meta.conversationId && !currentConversationId) {
          setConversationId(meta.conversationId);
          queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      },
      onDelta: (text: string) => {
        setMessages((current) =>
          current.map((item) =>
            item.id === optimisticAssistantMessage.id
              ? { ...item, content: `${item.content}${text}` }
              : item,
          ),
        );
      },
      onDone: () => {
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
        if (conversationId) {
          queryClient.invalidateQueries({
            queryKey: ["conversation-messages", conversationId],
          });
        }
      },
      onError: (message: string) => {
        setStreamError(message);
        setMessages((current) =>
          current.map((item) =>
            item.id === optimisticAssistantMessage.id
              ? {
                  ...item,
                  content:
                    item.content ||
                    "I hit a connection issue while answering that request.",
                }
              : item,
          ),
        );
      },
    };

    if (currentFile) {
      await streamWithFile(
        {
          message: trimmed || `Analyze this file: ${currentFile.name}`,
          conversationId: currentConversationId || undefined,
          file: currentFile,
        },
        commonCallbacks,
      );
      return;
    }

    await stream(
      {
        message: trimmed,
        conversationId: currentConversationId || undefined,
      },
      commonCallbacks,
    );
  };

  if (tab === "knowledge") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={Brain}
            label="Knowledge Docs"
            value={knowledgeStats?.totalDocs ?? knowledgeDocs.length}
            hint="Indexed files and notes"
            tone="indigo"
          />
          <MetricCard
            icon={Sparkles}
            label="Embedded Chunks"
            value={knowledgeStats?.embeddedChunks ?? 0}
            hint="Searchable AI fragments"
            tone="emerald"
          />
          <MetricCard
            icon={FileText}
            label="Training Sources"
            value={knowledgeStats?.trainingSources ?? trainingSources.length}
            hint="Structured sources added manually"
            tone="amber"
          />
          <MetricCard
            icon={RefreshCw}
            label="Search Coverage"
            value={
              knowledgeStats ? `${knowledgeStats.embeddingCoverage}%` : "0%"
            }
            hint="How much of your knowledge base is embedded"
            tone="rose"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr,0.9fr]">
          <SectionCard>
            <SectionHeader
              title="Add Training Source"
              subtitle="Feed structured knowledge directly into your assistant without uploading a file."
            />

            <form
              className="space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();
                if (sourceForm.source_type === "qa_pair") {
                  await createTrainingSource.mutateAsync({
                    source_type: "qa_pair",
                    title: sourceForm.title,
                    question: sourceForm.question,
                    answer: sourceForm.answer,
                  });
                } else {
                  await createTrainingSource.mutateAsync({
                    source_type: "text",
                    title: sourceForm.title,
                    content: sourceForm.content,
                  });
                }

                setSourceForm({
                  source_type: "text",
                  title: "",
                  content: "",
                  question: "",
                  answer: "",
                });
              }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                    Source Type
                  </span>
                  <select
                    value={sourceForm.source_type}
                    onChange={(event) =>
                      setSourceForm((current) => ({
                        ...current,
                        source_type: event.target.value as "text" | "qa_pair",
                      }))
                    }
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                  >
                    <option value="text">Text note</option>
                    <option value="qa_pair">Question and answer</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                    Title
                  </span>
                  <input
                    required
                    value={sourceForm.title}
                    onChange={(event) =>
                      setSourceForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                    placeholder="Support policy summary"
                  />
                </label>
              </div>

              {sourceForm.source_type === "qa_pair" ? (
                <div className="grid grid-cols-1 gap-4">
                  <label className="block">
                    <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                      Question
                    </span>
                    <input
                      required
                      value={sourceForm.question}
                      onChange={(event) =>
                        setSourceForm((current) => ({
                          ...current,
                          question: event.target.value,
                        }))
                      }
                      className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                      placeholder="How do I reset my password?"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                      Answer
                    </span>
                    <textarea
                      required
                      value={sourceForm.answer}
                      onChange={(event) =>
                        setSourceForm((current) => ({
                          ...current,
                          answer: event.target.value,
                        }))
                      }
                      className="min-h-32 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                      placeholder="Use Account > Security, enter your current password, then save the new one."
                    />
                  </label>
                </div>
              ) : (
                <label className="block">
                  <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                    Content
                  </span>
                  <textarea
                    required
                    value={sourceForm.content}
                    onChange={(event) =>
                      setSourceForm((current) => ({
                        ...current,
                        content: event.target.value,
                      }))
                    }
                    className="min-h-40 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                    placeholder="Write the knowledge you want the assistant to retain."
                  />
                </label>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={createTrainingSource.isPending}
                  className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {createTrainingSource.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add source
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard>
            <SectionHeader
              title="Training Jobs"
              subtitle="Rebuild embeddings after changing your knowledge base."
              action={
                <button
                  type="button"
                  onClick={() => startTrainingJob.mutate()}
                  disabled={startTrainingJob.isPending}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {startTrainingJob.isPending ? "Starting..." : "Run training"}
                </button>
              }
            />

            <div className="space-y-3">
              {trainingJobs.length === 0 ? (
                <EmptyState
                  title="No jobs yet"
                  description="Start a training job after adding or changing knowledge."
                />
              ) : (
                trainingJobs.slice(0, 6).map((job) => (
                  <div
                    key={job.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusPill
                            label={job.status}
                            tone={
                              job.status === "completed"
                                ? "emerald"
                                : job.status === "failed"
                                  ? "rose"
                                  : "amber"
                            }
                          />
                          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                            {job.processed_docs}/{job.total_docs} docs
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          {job.embedded_chunks}/{job.total_chunks} chunks embedded
                        </p>
                      </div>
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                        {formatRelativeTime(job.created_at)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </SectionCard>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1fr]">
          <SectionCard>
            <SectionHeader
              title="Structured Sources"
              subtitle="Sources added directly through the dashboard."
            />

            {trainingSources.length === 0 ? (
              <EmptyState
                title="No structured sources"
                description="Add text notes or question-answer pairs to build a richer AI memory."
              />
            ) : (
              <div className="space-y-3">
                {trainingSources.map((source) => (
                  <div
                    key={source.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill
                            label={source.source_type.replace(/_/g, " ")}
                            tone="indigo"
                          />
                          <StatusPill
                            label={source.embedded ? "embedded" : "queued"}
                            tone={source.embedded ? "emerald" : "amber"}
                          />
                        </div>
                        <h3 className="mt-3 truncate text-base font-black tracking-tight text-slate-900">
                          {source.title}
                        </h3>
                        <p className="mt-2 text-sm text-slate-600">
                          {(source.content || source.question || source.answer || "")
                            .slice(0, 180)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Remove this training source?")) {
                            deleteTrainingSource.mutate(source.id);
                          }
                        }}
                        className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-500 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard>
            <SectionHeader
              title="Indexed Documents"
              subtitle="Files currently available to the assistant."
            />

            {knowledgeDocs.length === 0 ? (
              <EmptyState
                title="No indexed documents"
                description="Upload files from Documents > Uploads to build your AI document library."
              />
            ) : (
              <div className="space-y-3">
                {knowledgeDocs.slice(0, 8).map((document: KnowledgeDocument) => (
                  <div
                    key={document.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {document.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {document.type || "document"}
                        </p>
                      </div>
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                        {formatDateTime(document.created_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[320px,1fr]">
        <SectionCard className="flex min-h-[620px] flex-col">
          <SectionHeader
            title="Conversations"
            subtitle="Switch between saved chats or start a fresh one."
            action={
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                New chat
              </button>
            }
          />

          <div className="space-y-3 overflow-y-auto">
            {conversations.length === 0 ? (
              <EmptyState
                title="No saved conversations"
                description="Your assistant history will appear here after your first chat."
              />
            ) : (
              conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => setConversationId(conversation.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    conversation.id === conversationId
                      ? "border-indigo-200 bg-indigo-50/80 shadow-sm"
                      : "border-slate-100 bg-slate-50/70 hover:border-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {conversation.title || "Untitled conversation"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatRelativeTime(conversation.updated_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleDeleteConversation(conversation.id);
                      }}
                      className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-500 transition hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </button>
              ))
            )}
          </div>
        </SectionCard>

        <SectionCard className="flex min-h-[620px] flex-col">
          <SectionHeader
            title={activeConversationTitle || "Workspace Chat"}
            subtitle="Ask questions about your uploaded documents, notes, and personal workspace data."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {provider ? (
                  <StatusPill
                    label={`${provider.provider}:${provider.model}`}
                    tone="indigo"
                  />
                ) : null}
                <StatusPill label={isStreaming ? "streaming" : "ready"} tone="emerald" />
              </div>
            }
          />

          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-100 bg-slate-50/60">
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${
                      message.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-100 bg-white text-slate-800"
                    }`}
                  >
                    <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em]">
                      {message.role === "user" ? (
                        <MessageSquare className="h-3.5 w-3.5" />
                      ) : (
                        <Bot className="h-3.5 w-3.5" />
                      )}
                      {message.role}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6">
                      {message.content || (isStreaming ? "Thinking..." : "")}
                    </p>
                    <p
                      className={`mt-3 text-[11px] font-semibold ${
                        message.role === "user"
                          ? "text-indigo-100"
                          : "text-slate-400"
                      }`}
                    >
                      {formatRelativeTime(message.created_at)}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-slate-100 bg-white p-4">
              {streamError ? (
                <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
                  {streamError}
                </div>
              ) : null}

              {selectedFile ? (
                <div className="mb-3 flex items-center justify-between rounded-2xl border border-indigo-100 bg-indigo-50/80 px-4 py-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-indigo-700">
                    <Paperclip className="h-4 w-4" />
                    {selectedFile.name}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-500"
                  >
                    Remove
                  </button>
                </div>
              ) : null}

              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.csv,.md,image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setSelectedFile(file);
                  event.target.value = "";
                }}
              />

              <div className="flex items-end gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-500 transition hover:border-slate-300 hover:bg-slate-100"
                >
                  <Paperclip className="h-5 w-5" />
                </button>
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask about your workspace, uploaded files, or account activity..."
                  className="min-h-28 flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={isStreaming || (!input.trim() && !selectedFile)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isStreaming ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send
                </button>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
