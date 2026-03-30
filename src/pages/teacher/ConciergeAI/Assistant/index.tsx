import { useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  Copy,
  File,
  Image,
  MessageSquarePlus,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import ConfirmModal from "../../../../components/ConfirmModal";
import type { Conversation } from "../../../../hooks/admin-school/useConversations";
import {
  useConversationMessages,
  useConversations,
  useDeleteConversation,
} from "../../../../hooks/admin-school/useConversations";
import type {
  Citation,
  Confidence,
  StreamMeta,
} from "../../../../hooks/useConciergeStream";
import { useConciergeStream } from "../../../../hooks/useConciergeStream";

/* ── Types ─────────────────────────────────────────────────── */
interface AttachmentPreview {
  name: string;
  type: string;
  size: number;
  file: File;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  messageId?: string;
  confidence?: Confidence;
  citations?: Citation[];
  searchMethod?: string;
  attachmentName?: string;
}

/* ── Helpers ────────────────────────────────────────────────── */
function confidenceColor(level: Confidence["level"]) {
  const map: Record<Confidence["level"], string> = {
    high: "bg-emerald-100 text-emerald-700",
    medium: "bg-yellow-100 text-yellow-700",
    low: "bg-orange-100 text-orange-700",
    none: "bg-gray-100 text-gray-500",
  };
  return map[level];
}

function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${confidenceColor(confidence.level)}`}
      title={confidence.reason}
    >
      <CheckCircle2 className="w-3 h-3" />
      {confidence.level} · {Math.round(confidence.score * 100)}%
    </span>
  );
}

function CitationList({ citations }: { citations: Citation[] }) {
  if (!citations.length) return null;
  return (
    <div className="mt-2 space-y-1">
      {citations.map((c) => (
        <div
          key={c.index}
          className="flex items-start gap-2 bg-indigo-50/60 rounded-lg px-2 py-1.5 text-[11px] text-gray-600"
        >
          <span className="shrink-0 font-bold text-indigo-500">
            [{c.index}]
          </span>
          <div className="min-w-0">
            <p className="font-medium text-gray-700 truncate">{c.title}</p>
            <p className="text-gray-500 line-clamp-2">{c.snippet}</p>
          </div>
          <span className="shrink-0 text-[10px] text-indigo-400 font-medium">
            {Math.round(c.relevance * 100)}%
          </span>
        </div>
      ))}
    </div>
  );
}

/* ── MAIN COMPONENT ─────────────────────────────────────────── */
export default function Assistant() {
  const queryClient = useQueryClient();
  const { isStreaming, stream, streamWithFile, abort } = useConciergeStream();

  /* conversation state */
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  /* message state */
  const skipNextLoadRef = useRef(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm your AI Teaching Assistant. Ask me anything — lesson planning, student feedback, classroom strategies, content summaries, or grading help.",
      timestamp: new Date(),
    },
  ]);

  /* input */
  const [input, setInput] = useState("");
  const [lastFailed, setLastFailed] = useState<string | null>(null);
  const [pendingAttachment, setPendingAttachment] =
    useState<AttachmentPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* scroll */
  const endRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const userScrolledUp = useRef(false);

  /* hooks */
  const { data: conversations } = useConversations();
  const { data: loadedMessages } = useConversationMessages(conversationId);
  const deleteConversation = useDeleteConversation();

  /* ── sync loaded messages into local state ── */
  useEffect(() => {
    if (isStreaming) return;
    if (skipNextLoadRef.current) {
      skipNextLoadRef.current = false;
      return;
    }
    if (loadedMessages && conversationId) {
      const mapped: ChatMessage[] = loadedMessages.map((m) => {
        let confidence: Confidence | undefined;
        let citations: Citation[] | undefined;
        let searchMethod: string | undefined;
        if (m.confidence_json) {
          try {
            confidence = JSON.parse(m.confidence_json) as Confidence;
          } catch {
            /* skip */
          }
        }
        if (m.citations_json) {
          try {
            citations = JSON.parse(m.citations_json) as Citation[];
          } catch {
            /* skip */
          }
        }
        if (m.search_method) searchMethod = m.search_method;
        return {
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at),
          messageId: m.role === "assistant" ? m.id : undefined,
          confidence,
          citations,
          searchMethod,
        };
      });
      setMessages(
        mapped.length > 0
          ? mapped
          : [
              {
                id: "welcome",
                role: "assistant",
                content:
                  "Hello! I'm your AI Teaching Assistant. Ask me anything — lesson planning, student feedback, classroom strategies, content summaries, or grading help.",
                timestamp: new Date(),
              },
            ],
      );
    }
  }, [loadedMessages, conversationId, isStreaming]);

  /* ── auto scroll ── */
  useEffect(() => {
    if (!userScrolledUp.current)
      endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = () => {
      userScrolledUp.current =
        el.scrollHeight - el.scrollTop - el.clientHeight > 100;
    };
    el.addEventListener("scroll", handler, { passive: true });
    return () => el.removeEventListener("scroll", handler);
  }, []);

  /* ── new chat ── */
  const handleNewChat = useCallback(() => {
    abort();
    setConversationId(null);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Hello! I'm your AI Teaching Assistant. Ask me anything — lesson planning, student feedback, classroom strategies, content summaries, or grading help.",
        timestamp: new Date(),
      },
    ]);
    setShowSidebar(false);
    setLastFailed(null);
  }, [abort]);

  /* ── load conversation ── */
  const handleLoadConversation = useCallback((conv: Conversation) => {
    setConversationId(conv.id);
    setShowSidebar(false);
  }, []);

  /* ── delete conversation ── */
  const handleDelete = useCallback(
    (id: string) => {
      deleteConversation.mutate(id, {
        onSuccess: () => {
          if (conversationId === id) handleNewChat();
          toast.success("Conversation deleted");
        },
      });
      setConfirmDeleteId(null);
    },
    [conversationId, deleteConversation, handleNewChat],
  );

  /* ── file attachment ── */
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large — max 10 MB");
      return;
    }
    setPendingAttachment({
      name: file.name,
      type: file.type,
      size: file.size,
      file,
    });
    toast.success(`"${file.name}" attached`);
  };

  /* ── send ── */
  const handleSend = useCallback(
    async (retryText?: string) => {
      const messageText = retryText ?? input.trim();
      const attachment = pendingAttachment;
      if (!messageText && !attachment) return;

      const userMsg: ChatMessage = {
        id: Date.now().toString(),
        role: "user",
        content: messageText || `[Attached: ${attachment?.name}]`,
        timestamp: new Date(),
        attachmentName: attachment?.name,
      };
      setMessages((prev) => [...prev, userMsg]);
      if (!retryText) setInput("");
      setPendingAttachment(null);
      setLastFailed(null);
      userScrolledUp.current = false;

      const assistantId = (Date.now() + 1).toString();
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: "",
          timestamp: new Date(),
        },
      ]);

      const callbacks = {
        onDelta: (text: string) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + text } : m,
            ),
          );
        },
        onMeta: (meta: StreamMeta) => {
          if (meta.conversationId && !conversationId) {
            skipNextLoadRef.current = true;
            setConversationId(meta.conversationId);
            queryClient.invalidateQueries({ queryKey: ["conversations"] });
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    confidence: meta.confidence,
                    citations: meta.citations,
                    searchMethod: meta.searchMethod,
                    messageId: meta.messageId,
                  }
                : m,
            ),
          );
        },
        onDone: () => {
          /* streaming completed */
        },
        onError: (err: string) => {
          toast.error(err);
          setMessages((prev) => prev.filter((m) => m.id !== assistantId));
          setLastFailed(messageText);
        },
      };

      if (attachment) {
        await streamWithFile(
          {
            message: messageText,
            conversationId: conversationId ?? undefined,
            file: attachment.file,
          },
          callbacks,
        );
      } else {
        await stream(
          { message: messageText, conversationId: conversationId ?? undefined },
          callbacks,
        );
      }
    },
    [
      input,
      pendingAttachment,
      conversationId,
      stream,
      streamWithFile,
      queryClient,
    ],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming) void handleSend();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success("Copied"));
  };

  /* ── RENDER ─────────────────────────────────────────────── */
  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Conversation Sidebar ── */}
      <AnimatePresence>
        {showSidebar && (
          <motion.aside
            initial={{ x: -280, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -280, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.1, duration: 0.35 }}
            className="absolute inset-y-0 start-0 z-20 w-64 bg-white border-e border-gray-100 shadow-xl flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <span className="text-sm font-bold text-gray-800">
                Conversations
              </span>
              <button
                onClick={() => setShowSidebar(false)}
                className="p-1 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>

            <button
              onClick={handleNewChat}
              className="mx-3 mt-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              New Chat
            </button>

            <div className="flex-1 overflow-y-auto mt-2 px-2 pb-4 space-y-1">
              {(conversations?.length ?? 0) === 0 && (
                <p className="text-xs text-gray-400 text-center mt-6 px-3">
                  No conversations yet
                </p>
              )}
              {conversations?.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                    conv.id === conversationId
                      ? "bg-indigo-50 text-indigo-700"
                      : "hover:bg-gray-50 text-gray-700"
                  }`}
                  onClick={() => handleLoadConversation(conv)}
                >
                  <Bot className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  <span className="flex-1 text-xs font-medium truncate">
                    {conv.title}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 hover:text-red-500 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ── Main chat area ── */}
      <div className="flex flex-col flex-1 min-w-0 h-full">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 bg-white shrink-0">
          <button
            onClick={() => setShowSidebar((v) => !v)}
            className="p-2 rounded-xl hover:bg-gray-100 transition-colors relative cursor-pointer"
            title="Conversation history"
          >
            <Bot className="w-5 h-5 text-indigo-600" />
            {(conversations?.length ?? 0) > 0 && (
              <span className="absolute top-0.5 end-0.5 w-2 h-2 rounded-full bg-indigo-500" />
            )}
          </button>
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              AI Teaching Assistant
            </h2>
            <p className="text-[11px] text-gray-400">
              {isStreaming ? "Generating…" : "Ready to help"}
            </p>
          </div>
          <div className="ms-auto flex items-center gap-2">
            {isStreaming && (
              <button
                onClick={abort}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-red-600 text-xs font-medium hover:bg-red-100 transition-colors cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Stop
              </button>
            )}
            <button
              onClick={handleNewChat}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-600 text-xs font-medium hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </div>

        {/* Messages */}
        <div
          ref={containerRef}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
        >
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, type: "spring", bounce: 0.2 }}
              className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
            >
              <div
                className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  msg.role === "assistant"
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                {msg.role === "assistant" ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  "T"
                )}
              </div>

              <div
                className={`group relative max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white rounded-tr-sm"
                      : "bg-white border border-gray-100 shadow-sm text-gray-800 rounded-tl-sm"
                  }`}
                >
                  {msg.attachmentName && (
                    <div className="flex items-center gap-1.5 mb-2 text-xs opacity-70">
                      <Paperclip className="w-3 h-3" />
                      {msg.attachmentName}
                    </div>
                  )}
                  {msg.role === "assistant" ? (
                    msg.content ? (
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => (
                            <p className="mb-2 last:mb-0">{children}</p>
                          ),
                          ul: ({ children }) => (
                            <ul className="list-disc ps-4 mb-2 space-y-1">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="list-decimal ps-4 mb-2 space-y-1">
                              {children}
                            </ol>
                          ),
                          li: ({ children }) => (
                            <li className="text-sm">{children}</li>
                          ),
                          code: ({ children }) => (
                            <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs font-mono">
                              {children}
                            </code>
                          ),
                          pre: ({ children }) => (
                            <pre className="bg-gray-900 text-gray-100 p-3 rounded-xl text-xs font-mono overflow-x-auto my-2">
                              {children}
                            </pre>
                          ),
                          h1: ({ children }) => (
                            <h1 className="text-base font-bold mb-2">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="text-sm font-bold mb-1">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="text-sm font-semibold mb-1">
                              {children}
                            </h3>
                          ),
                          strong: ({ children }) => (
                            <strong className="font-semibold">
                              {children}
                            </strong>
                          ),
                          blockquote: ({ children }) => (
                            <blockquote className="border-s-2 border-indigo-300 ps-3 text-gray-600 italic my-2">
                              {children}
                            </blockquote>
                          ),
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    ) : (
                      <span className="inline-flex gap-1 items-center">
                        <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0ms]" />
                        <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:150ms]" />
                        <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:300ms]" />
                      </span>
                    )
                  ) : (
                    <span className="whitespace-pre-wrap">{msg.content}</span>
                  )}
                </div>

                {msg.role === "assistant" && msg.content && (
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {msg.confidence && (
                      <ConfidenceBadge confidence={msg.confidence} />
                    )}
                    {msg.searchMethod && (
                      <span className="text-[10px] text-gray-400">
                        via {msg.searchMethod}
                      </span>
                    )}
                    <button
                      onClick={() => copyToClipboard(msg.content)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
                      title="Copy response"
                    >
                      <Copy className="w-3 h-3 text-gray-400" />
                    </button>
                  </div>
                )}

                {msg.role === "assistant" &&
                  msg.citations &&
                  msg.citations.length > 0 && (
                    <div className="mt-1 w-full">
                      <CitationList citations={msg.citations} />
                    </div>
                  )}
              </div>
            </motion.div>
          ))}

          {lastFailed && !isStreaming && (
            <div className="flex justify-center">
              <button
                onClick={() => void handleSend(lastFailed)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-50 text-orange-600 text-xs font-medium hover:bg-orange-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry last message
              </button>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Suggested prompts (visible when on welcome message) */}
        {messages.length === 1 && messages[0].id === "welcome" && (
          <div className="px-4 pb-3 grid grid-cols-2 gap-2 shrink-0">
            {[
              "Create a 5-day lesson plan for Year 8 algebra",
              "Write exit ticket questions for photosynthesis",
              "Give feedback on this student essay…",
              "Design a rubric for an oral presentation",
            ].map((prompt) => (
              <button
                key={prompt}
                onClick={() => setInput(prompt)}
                className="text-start text-xs text-gray-600 bg-white border border-gray-200 hover:border-indigo-300 hover:text-indigo-700 rounded-xl px-3 py-2.5 transition-colors cursor-pointer line-clamp-2"
              >
                <ChevronRight className="inline w-3 h-3 me-0.5 opacity-50" />
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Input area */}
        <div className="px-4 pb-4 pt-2 border-t border-gray-100 bg-white shrink-0">
          {pendingAttachment && (
            <div className="mb-2 flex items-center gap-2 px-3 py-1.5 bg-indigo-50 rounded-xl text-xs text-indigo-700 w-fit">
              {pendingAttachment.type.startsWith("image/") ? (
                <Image className="w-3.5 h-3.5" />
              ) : (
                <File className="w-3.5 h-3.5" />
              )}
              <span className="font-medium truncate max-w-[180px]">
                {pendingAttachment.name}
              </span>
              <button
                onClick={() => setPendingAttachment(null)}
                className="hover:text-red-500 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.docx,.doc,.txt,.csv,.md,image/jpeg,image/png,image/gif,image/webp"
              onChange={handleFileChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-indigo-600 transition-colors cursor-pointer"
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Ask anything about teaching…"
              disabled={isStreaming}
              className="flex-1 resize-none rounded-2xl border border-gray-200 px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60 max-h-40 overflow-y-auto"
              style={{ minHeight: "42px" }}
            />
            <button
              onClick={() => void handleSend()}
              disabled={isStreaming || (!input.trim() && !pendingAttachment)}
              className="shrink-0 p-2.5 rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-1.5 text-[10px] text-gray-400 text-center">
            Shift+Enter for new line · Enter to send
          </p>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmDeleteId !== null}
        title="Delete conversation"
        message="This will permanently remove this conversation and all its messages."
        onConfirm={() => confirmDeleteId && handleDelete(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
