import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bot,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useConversationMessages,
  useDeleteConversation,
  useSendTutorMessage,
  useStartConversation,
  useStudentConversations,
  useUpdateConversation,
} from "../../../hooks/student/useStudentAITutor";
import type { StudentAiTutorConversation } from "../../../hooks/student/useStudentAITutor";
import {
  studentAiTutorConversationTitleMaxLength,
  studentAiTutorMessageMaxLength,
} from "../../../../shared/student-ai-tutor";

const messageFormSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(studentAiTutorMessageMaxLength),
});

const conversationTitleFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Conversation title is required")
    .max(studentAiTutorConversationTitleMaxLength),
});

type MessageFormValues = z.infer<typeof messageFormSchema>;
type ConversationTitleFormValues = z.infer<typeof conversationTitleFormSchema>;

function formatSessionDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function LoadingBlock() {
  return (
    <div className="flex h-full items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-sky-500" />
    </div>
  );
}

function ErrorBlock({
  title,
  onRetry,
}: {
  title: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-14 text-center">
      <Bot className="h-10 w-10 text-red-300" />
      <p className="text-sm font-semibold text-red-800">{title}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
      >
        <RefreshCw className="h-4 w-4" />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function RenameConversationModal({
  conversation,
  onClose,
}: {
  conversation: StudentAiTutorConversation;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const updateConversation = useUpdateConversation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ConversationTitleFormValues>({
    resolver: zodResolver(conversationTitleFormSchema),
    defaultValues: { title: conversation.title },
  });
  const isSaving = updateConversation.isPending || isSubmitting;

  useEffect(() => {
    reset({ title: conversation.title });
  }, [conversation, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateConversation.mutateAsync({
        conversationId: conversation.id,
        title: values.title.trim(),
      });
      toast.success(t("student.ai_tutor.renamed", "Session renamed"));
      onClose();
    } catch {
      toast.error(
        t("student.ai_tutor.rename_failed", "Could not rename session"),
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="font-semibold text-gray-800">
            {t("student.ai_tutor.rename_session", "Rename session")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label={t("common.close", "Close")}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-50 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="student-ai-tutor-session-title"
              className="mb-1 block text-xs font-semibold text-gray-600"
            >
              {t("student.ai_tutor.session_title", "Session title")}
            </label>
            <input
              id="student-ai-tutor-session-title"
              type="text"
              maxLength={studentAiTutorConversationTitleMaxLength}
              {...register("title")}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            {errors.title && (
              <p className="mt-1 text-xs font-semibold text-red-600">
                {t(
                  "student.ai_tutor.title_error",
                  "Enter a title under {{count}} characters.",
                  { count: studentAiTutorConversationTitleMaxLength },
                )}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700 disabled:opacity-60"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving
                ? t("common.saving", "Saving")
                : t("student.ai_tutor.save_title", "Save title")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ChatView() {
  const { t } = useTranslation();
  const {
    data: conversations = [],
    isLoading,
    isError,
    refetch,
  } = useStudentConversations();
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] =
    useState<StudentAiTutorConversation | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<StudentAiTutorConversation | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeConversation = useMemo(
    () =>
      conversations.find((conversation) => conversation.id === activeConvId) ??
      null,
    [activeConvId, conversations],
  );
  const {
    data: messages = [],
    isFetching: isFetchingMessages,
    isError: isMessagesError,
    refetch: refetchMessages,
  } = useConversationMessages(activeConvId);
  const startConv = useStartConversation();
  const sendMessage = useSendTutorMessage();
  const deleteConv = useDeleteConversation();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<MessageFormValues>({
    resolver: zodResolver(messageFormSchema),
    defaultValues: { message: "" },
  });
  const watchedMessage = watch("message");
  const canSend =
    Boolean(watchedMessage?.trim()) &&
    Boolean(activeConvId) &&
    !sendMessage.isPending &&
    !isSubmitting;

  useEffect(() => {
    if (conversations.length === 0) {
      setActiveConvId(null);
      return;
    }

    if (
      !activeConvId ||
      !conversations.some((conversation) => conversation.id === activeConvId)
    ) {
      setActiveConvId(conversations[0].id);
    }
  }, [activeConvId, conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sendMessage.isPending]);

  const handleNewConversation = async () => {
    try {
      const conversation = await startConv.mutateAsync(undefined);
      setActiveConvId(conversation.id);
    } catch {
      toast.error(
        t("student.ai_tutor.start_failed", "Could not start a new session"),
      );
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!activeConvId) return;

    try {
      await sendMessage.mutateAsync({
        conversationId: activeConvId,
        message: values.message.trim(),
      });
      reset({ message: "" });
    } catch {
      toast.error(t("student.ai_tutor.send_failed", "Failed to send message"));
    }
  });

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await deleteConv.mutateAsync(deleteTarget.id);
      if (activeConvId === deleteTarget.id) {
        setActiveConvId(null);
      }
      setDeleteTarget(null);
      toast.success(t("student.ai_tutor.deleted", "Session deleted"));
    } catch {
      toast.error(
        t("student.ai_tutor.delete_failed", "Could not delete conversation"),
      );
    }
  };

  if (isLoading) {
    return <LoadingBlock />;
  }

  if (isError) {
    return (
      <div className="p-4">
        <ErrorBlock
          title={t(
            "student.ai_tutor.conversations_load_failed",
            "Could not load study sessions",
          )}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4 lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-2 lg:w-60">
        <button
          type="button"
          onClick={() => void handleNewConversation()}
          disabled={startConv.isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-60"
        >
          {startConv.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {t("student.ai_tutor.new_session", "New session")}
        </button>

        <div className="flex min-h-0 flex-1 gap-1 overflow-x-auto lg:flex-col lg:overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="w-full rounded-2xl border border-gray-100 bg-white px-4 py-6 text-center text-xs text-gray-400">
              {t(
                "student.ai_tutor.no_sessions_hint",
                "No study sessions yet.",
              )}
            </p>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`group flex min-w-44 items-center gap-1 rounded-lg px-2 py-1.5 text-sm transition-colors lg:min-w-0 ${
                  activeConvId === conversation.id
                    ? "bg-sky-100 font-medium text-sky-800"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveConvId(conversation.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5 text-start"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">
                    {conversation.title}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={t(
                    "student.ai_tutor.rename_session",
                    "Rename session",
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    setRenameTarget(conversation);
                  }}
                  className="hidden rounded-md p-1 text-gray-400 hover:bg-sky-50 hover:text-sky-600 group-hover:inline-flex"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={t(
                    "student.ai_tutor.delete_session",
                    "Delete session",
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    setDeleteTarget(conversation);
                  }}
                  className="hidden rounded-md p-1 text-red-400 hover:bg-red-50 hover:text-red-600 group-hover:inline-flex"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-gray-100 bg-white shadow-sm">
        {!activeConversation ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center text-gray-400">
            <Bot className="h-12 w-12 text-sky-200" />
            <p className="max-w-sm text-sm">
              {t(
                "student.ai_tutor.start_prompt",
                "Start a study session to chat with your AI tutor.",
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="border-b border-gray-100 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-gray-800">
                    {activeConversation.title}
                  </h2>
                  <p className="text-xs text-gray-400">
                    {t("student.ai_tutor.updated_at", "Updated {{date}}", {
                      date: formatSessionDate(activeConversation.updated_at),
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRenameTarget(activeConversation)}
                  aria-label={t(
                    "student.ai_tutor.rename_session",
                    "Rename session",
                  )}
                  className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-sky-50 hover:text-sky-600"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
              {isFetchingMessages && messages.length === 0 ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                </div>
              ) : isMessagesError ? (
                <ErrorBlock
                  title={t(
                    "student.ai_tutor.messages_load_failed",
                    "Could not load messages",
                  )}
                  onRetry={() => void refetchMessages()}
                />
              ) : messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center text-gray-400">
                  <Bot className="h-8 w-8 text-sky-300" />
                  <p className="max-w-sm text-sm">
                    {t(
                      "student.ai_tutor.empty_chat",
                      "Ask a question when you are ready.",
                    )}
                  </p>
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {message.role === "assistant" && (
                      <div className="me-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100">
                        <Bot className="h-4 w-4 text-sky-600" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed md:max-w-[70%] ${
                        message.role === "user"
                          ? "rounded-br-sm bg-sky-500 text-white"
                          : "rounded-bl-sm bg-gray-100 text-gray-800"
                      }`}
                    >
                      {message.content}
                    </div>
                  </div>
                ))
              )}

              {sendMessage.isPending && (
                <div className="flex justify-start">
                  <div className="me-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100">
                    <Bot className="h-4 w-4 text-sky-600" />
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-gray-100 px-4 py-3 text-xs font-semibold text-gray-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t("student.ai_tutor.generating", "Generating")}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="border-t border-gray-100 p-3" onSubmit={onSubmit}>
              <div className="flex gap-2">
                <label htmlFor="student-ai-tutor-message" className="sr-only">
                  {t("student.ai_tutor.message_label", "Message")}
                </label>
                <input
                  id="student-ai-tutor-message"
                  type="text"
                  {...register("message")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void onSubmit();
                    }
                  }}
                  aria-label={t("student.ai_tutor.message_label", "Message")}
                  className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label={t("student.ai_tutor.send", "Send")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white transition-colors hover:bg-sky-600 disabled:opacity-50"
                >
                  {sendMessage.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.message && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {t(
                    "student.ai_tutor.message_error",
                    "Enter a message under {{count}} characters.",
                    { count: studentAiTutorMessageMaxLength },
                  )}
                </p>
              )}
            </form>
          </>
        )}
      </section>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.ai_tutor.confirm_delete_title", "Delete session")}
        message={t(
          "student.ai_tutor.confirm_delete_message",
          "This study session and its messages will be removed.",
        )}
        confirmLabel={t("student.ai_tutor.confirm_delete", "Delete session")}
        loading={deleteConv.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
      {renameTarget && (
        <RenameConversationModal
          conversation={renameTarget}
          onClose={() => setRenameTarget(null)}
        />
      )}
    </div>
  );
}

function HistoryView() {
  const { t } = useTranslation();
  const {
    data: conversations = [],
    isLoading,
    isError,
    refetch,
  } = useStudentConversations();
  const deleteConv = useDeleteConversation();
  const [renameTarget, setRenameTarget] =
    useState<StudentAiTutorConversation | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<StudentAiTutorConversation | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await deleteConv.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success(t("student.ai_tutor.deleted", "Session deleted"));
    } catch {
      toast.error(
        t("student.ai_tutor.delete_failed", "Could not delete conversation"),
      );
    }
  };

  if (isLoading) {
    return <LoadingBlock />;
  }

  if (isError) {
    return (
      <div className="p-4">
        <ErrorBlock
          title={t(
            "student.ai_tutor.conversations_load_failed",
            "Could not load study sessions",
          )}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="font-semibold text-gray-800">
            {t("student.ai_tutor.history_title", "Past study sessions")}
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            {t("student.ai_tutor.session_count", "{{count}} session(s)", {
              count: conversations.length,
            })}
          </p>
        </div>

        {conversations.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-gray-400">
            <Bot className="h-10 w-10 text-sky-200" />
            <p className="text-sm">
              {t("student.ai_tutor.no_sessions", "No sessions yet")}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-50">
            {conversations.map((conversation) => (
              <li
                key={conversation.id}
                className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-gray-50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100">
                  <MessageSquare className="h-4 w-4 text-sky-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-800">
                    {conversation.title}
                  </p>
                  <p className="text-xs text-gray-400">
                    {formatSessionDate(conversation.updated_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRenameTarget(conversation)}
                    aria-label={t(
                      "student.ai_tutor.rename_session",
                      "Rename session",
                    )}
                    className="rounded-lg p-2 text-gray-300 transition-colors hover:bg-sky-50 hover:text-sky-600"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(conversation)}
                    aria-label={t(
                      "student.ai_tutor.delete_session",
                      "Delete session",
                    )}
                    className="rounded-lg p-2 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.ai_tutor.confirm_delete_title", "Delete session")}
        message={t(
          "student.ai_tutor.confirm_delete_message",
          "This study session and its messages will be removed.",
        )}
        confirmLabel={t("student.ai_tutor.confirm_delete", "Delete session")}
        loading={deleteConv.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
      {renameTarget && (
        <RenameConversationModal
          conversation={renameTarget}
          onClose={() => setRenameTarget(null)}
        />
      )}
    </div>
  );
}

export const studentAITutorViewKeys = ["chat", "history"] as const;
type StudentAITutorViewKey = (typeof studentAITutorViewKeys)[number];

const studentAITutorViewKeySet: ReadonlySet<string> = new Set(
  studentAITutorViewKeys,
);

function isStudentAITutorViewKey(value: string): value is StudentAITutorViewKey {
  return studentAITutorViewKeySet.has(value);
}

export default function StudentAITutor() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const activeView = isStudentAITutorViewKey(slug) ? slug : null;

  useEffect(() => {
    if (!isStudentAITutorViewKey(slug)) {
      navigate("/s/ai-tutor/chat", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {activeView === "history" ? (
        <HistoryView />
      ) : activeView === "chat" ? (
        <ChatView />
      ) : null}
    </motion.div>
  );
}
