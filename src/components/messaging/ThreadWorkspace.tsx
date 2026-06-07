import {
  AlertTriangle,
  Bell,
  LoaderCircle,
  MessageSquare,
  Paperclip,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  Users,
  Video,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { useAuthSession } from "../../lib/auth-session";
import {
  useCreateDirectThread,
  useEndThreadCall,
  useJoinThreadCall,
  useMessageContacts,
  useMessageThread,
  useMessageThreads,
  useRealtimeMessageThreads,
  useSendThreadMessage,
  useStartThreadCall,
  useThreadTyping,
  useUploadMessageAttachment,
} from "../../hooks/platform/useMessageThreads";
import type { MessageCallSession } from "../../types/platform";
import { getSafeMessageAttachmentUrl } from "../../../shared/platform";
import CallStudio from "./CallStudio";

interface ThreadWorkspaceProps {
  title: string;
  subtitle: string;
  accentClassName: string;
  actionClassName: string;
  emptySelectionTitle: string;
  emptySelectionDescription: string;
  composerHint: string;
  allowedRoles?: readonly string[];
  defaultCompose?: boolean;
}

interface PendingAttachment {
  id: string;
  name: string;
  size: number;
}

function formatMessageTime(value: string): string {
  const date = new Date(value);
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function roleLabel(role: string): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function ThreadWorkspace({
  title,
  subtitle,
  accentClassName,
  actionClassName,
  emptySelectionTitle,
  emptySelectionDescription,
  composerHint,
  allowedRoles,
  defaultCompose = false,
}: ThreadWorkspaceProps) {
  const { user } = useAuthSession();
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );
  const [draftSubject, setDraftSubject] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [joinedCallSession, setJoinedCallSession] =
    useState<MessageCallSession | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachment[]
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const contactsQuery = useMessageContacts();
  const threadsQuery = useMessageThreads();
  const createThread = useCreateDirectThread();
  const uploadAttachment = useUploadMessageAttachment();
  const contactsLoading = contactsQuery.isLoading || threadsQuery.isLoading;
  const contactsError = contactsQuery.isError || threadsQuery.isError;
  const contactsRefreshing = contactsQuery.isFetching || threadsQuery.isFetching;

  const retryContactData = () => {
    void contactsQuery.refetch();
    void threadsQuery.refetch();
  };

  const contacts = useMemo(() => {
    const rows = contactsQuery.data ?? [];
    return rows
      .filter((contact) =>
        allowedRoles ? allowedRoles.includes(contact.role) : true,
      )
      .filter((contact) => {
        const query = search.trim().toLowerCase();
        if (!query) return true;
        return [contact.name, contact.email, contact.role]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query);
      })
      .sort((left, right) => {
        const leftTime = new Date(left.last_message_at ?? 0).getTime();
        const rightTime = new Date(right.last_message_at ?? 0).getTime();
        return rightTime - leftTime;
      });
  }, [allowedRoles, contactsQuery.data, search]);

  useEffect(() => {
    if (!selectedContactId && contacts.length > 0 && !defaultCompose) {
      setSelectedContactId(contacts[0].id);
    }
  }, [contacts, defaultCompose, selectedContactId]);

  const selectedContact = useMemo(
    () => contacts.find((contact) => contact.id === selectedContactId) ?? null,
    [contacts, selectedContactId],
  );

  const threadId = selectedContact?.thread_id ?? null;
  const threadQuery = useMessageThread(threadId);
  const sendMessage = useSendThreadMessage(threadId);
  const startCall = useStartThreadCall(threadId);
  const joinCall = useJoinThreadCall();
  const endCall = useEndThreadCall(threadId);
  useRealtimeMessageThreads(threadId);
  const { typingUsers, sendTypingState } = useThreadTyping(threadId);

  const threadSummary = threadQuery.data?.thread ?? null;
  const threadMessages = threadQuery.data?.messages ?? [];

  const threadIndex = useMemo(() => {
    return new Map(
      (threadsQuery.data ?? []).map((thread) => [thread.id, thread]),
    );
  }, [threadsQuery.data]);

  const activeThread =
    threadSummary ?? (threadId ? threadIndex.get(threadId) ?? null : null);
  const currentCall = joinedCallSession ?? activeThread?.active_call ?? null;
  const callBusy = startCall.isPending || joinCall.isPending || endCall.isPending;
  const isWorking =
    createThread.isPending || sendMessage.isPending || uploadAttachment.isPending;

  const formatRelativeTimeLabel = (value: string | null): string => {
    if (!value) {
      return t("messaging.time.noActivity", "No activity yet");
    }

    const date = new Date(value);
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    if (diffMinutes < 1) {
      return t("messaging.time.justNow", "Just now");
    }
    if (diffMinutes < 60) {
      return t("messaging.time.minutesAgo", {
        count: diffMinutes,
        defaultValue: "{{count}}m ago",
      });
    }

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return t("messaging.time.hoursAgo", {
        count: diffHours,
        defaultValue: "{{count}}h ago",
      });
    }

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) {
      return t("messaging.time.daysAgo", {
        count: diffDays,
        defaultValue: "{{count}}d ago",
      });
    }

    return date.toLocaleDateString();
  };

  const getRoleLabel = (role: string): string =>
    t(`roles.${role}`, roleLabel(role));

  const typingSummary = useMemo(() => {
    if (typingUsers.length === 0) {
      return null;
    }

    const labels = typingUsers
      .map((item) => item.user_name || t("messaging.typing.someone", "Someone"))
      .filter(Boolean);

    if (labels.length === 1) {
      return t("messaging.typing.single", {
        name: labels[0],
        defaultValue: "{{name}} is typing...",
      });
    }

    return t("messaging.typing.multiple", {
      count: labels.length,
      defaultValue: "{{count}} people are typing...",
    });
  }, [t, typingUsers]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      sendTypingState(false);
    };
  }, [sendTypingState]);

  useEffect(() => {
    if (!activeThread?.active_call && joinedCallSession) {
      setJoinedCallSession(null);
      return;
    }

    if (
      joinedCallSession &&
      activeThread?.active_call &&
      activeThread.active_call.id !== joinedCallSession.id
    ) {
      setJoinedCallSession(null);
    }
  }, [activeThread?.active_call, joinedCallSession]);

  const resetComposer = () => {
    setDraftSubject("");
    setDraftContent("");
    setPendingAttachments([]);
    sendTypingState(false);
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const files = Array.from(fileList);

    for (const file of files) {
      try {
        const uploaded = await uploadAttachment.mutateAsync({ file, threadId });
        setPendingAttachments((current) => [
          ...current,
          {
            id: uploaded.id,
            name: uploaded.originalName,
            size: uploaded.size,
          },
        ]);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("messaging.attachments.uploadError", {
                name: file.name,
                defaultValue: "Unable to upload {{name}}.",
              }),
        );
      }
    }
  };

  const handleComposerChange = (value: string) => {
    setDraftContent(value);

    if (!threadId) {
      return;
    }

    sendTypingState(value.trim().length > 0);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      sendTypingState(false);
    }, 1200);
  };

  const handleStartCall = async (mode: "audio" | "video") => {
    if (!threadId) {
      toast.error(
        t(
          "messaging.call.requiresThread",
          "Open an existing conversation before starting a call.",
        ),
      );
      return;
    }

    try {
      const session = await startCall.mutateAsync({ mode });
      setJoinedCallSession(session);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("messaging.call.startError", "Unable to start the call."),
      );
    }
  };

  const handleJoinCall = async () => {
    const callId = activeThread?.active_call?.id;
    if (!callId) {
      return;
    }

    try {
      const session = await joinCall.mutateAsync(callId);
      setJoinedCallSession(session);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("messaging.call.joinError", "Unable to join the call."),
      );
    }
  };

  const handleEndCall = async () => {
    const callId = joinedCallSession?.id ?? activeThread?.active_call?.id;
    if (!callId) {
      return;
    }

    try {
      await endCall.mutateAsync(callId);
      setJoinedCallSession(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("messaging.call.endError", "Unable to end the call."),
      );
    }
  };

  const handleSend = async () => {
    if (!selectedContactId) {
      toast.error(
        t("messaging.composer.chooseRecipient", "Choose a recipient to continue."),
      );
      return;
    }
    if (!draftContent.trim()) {
      toast.error(
        t("messaging.composer.contentRequired", "Message content is required."),
      );
      return;
    }

    try {
      if (threadId) {
        await sendMessage.mutateAsync({
          subject: draftSubject.trim() || undefined,
          content: draftContent.trim(),
          attachment_ids: pendingAttachments.map((attachment) => attachment.id),
        });
      } else {
        await createThread.mutateAsync({
          participantId: selectedContactId,
          subject: draftSubject.trim() || undefined,
          content: draftContent.trim(),
          attachmentIds: pendingAttachments.map((attachment) => attachment.id),
        });
      }
      resetComposer();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t("messaging.composer.sendError", "Failed to send the message.");
      toast.error(message);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
      <div className={`border-b border-slate-100 px-5 py-4 ${accentClassName}`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-950">
              {title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
          </div>
          <div className="rounded-2xl bg-slate-950/5 px-3 py-2 text-xs font-semibold text-slate-700">
            {threadsQuery.isError
              ? t(
                  "messaging.threadList.unavailable",
                  "Conversations unavailable",
                )
              : t("messaging.threadList.activeCount", {
                  count: (threadsQuery.data ?? []).length,
                  defaultValue: "{{count}} active conversations",
                })}
          </div>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[320px,1fr]">
        <aside className="border-b border-slate-100 bg-slate-50/70 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-100 p-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t(
                  "messaging.contacts.searchPlaceholder",
                  "Search contacts",
                )}
                className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-slate-300 focus:ring-4 focus:ring-slate-100"
              />
            </label>
          </div>

          <div className="max-h-full overflow-y-auto p-3">
            {contactsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <div
                    key={index}
                    className="h-24 animate-pulse rounded-2xl bg-white/80"
                  />
                ))}
              </div>
            ) : null}

            {contactsError ? (
              <div className="rounded-2xl border border-amber-100 bg-white p-5 text-center shadow-sm">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  {t("messaging.contacts.unavailable", "Contacts unavailable")}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {t(
                    "messaging.contacts.unavailableDescription",
                    "The school messaging directory could not be loaded.",
                  )}
                </p>
                <button
                  type="button"
                  onClick={retryContactData}
                  disabled={contactsRefreshing}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${contactsRefreshing ? "animate-spin" : ""}`}
                  />
                  {t("common.retry", "Retry")}
                </button>
              </div>
            ) : null}

            {!contactsLoading && !contactsError ? contacts.map((contact) => {
              const isActive = contact.id === selectedContactId;
              return (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => setSelectedContactId(contact.id)}
                  data-testid="message-contact-item"
                  data-contact-name={contact.name || contact.email}
                  className={`mb-2 w-full rounded-2xl border p-4 text-left transition ${
                    isActive
                      ? "border-slate-900 bg-white shadow-sm"
                      : "border-transparent bg-white/70 hover:border-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-sm font-black text-white">
                      {(contact.name || contact.email).charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {contact.name || contact.email}
                        </p>
                        <span className="text-[11px] font-medium text-slate-400">
                          {formatRelativeTimeLabel(contact.last_message_at)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                        <span>{getRoleLabel(contact.role)}</span>
                        {contact.unread_count > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] tracking-[0.12em] text-amber-800">
                            <Bell className="h-3 w-3" />
                            {contact.unread_count}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                        {contact.last_message_preview ||
                          t(
                            "messaging.contacts.startConversation",
                            "Start a conversation",
                          )}
                      </p>
                    </div>
                  </div>
                </button>
              );
            }) : null}

            {!contactsLoading && !contactsError && contacts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 p-6 text-center">
                <Users className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  {t("messaging.contacts.noMatches", "No matching contacts")}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t(
                    "messaging.contacts.noMatchesDescription",
                    "Adjust your search or wait for new school members to appear.",
                  )}
                </p>
              </div>
            ) : null}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col overflow-hidden">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            data-testid="message-file-input"
            onChange={(event) => {
              void handleUploadFiles(event.target.files);
              event.target.value = "";
            }}
          />
          {selectedContact ? (
            <>
              <div className="border-b border-slate-100 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-black text-slate-950">
                      {selectedContact.name || selectedContact.email}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {getRoleLabel(selectedContact.role)} / {selectedContact.email}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-right text-xs text-slate-400">
                      <div>
                        {formatRelativeTimeLabel(selectedContact.last_message_at)}
                      </div>
                      <div>
                        {t("messaging.thread.participants", {
                          count: activeThread?.participant_count ?? 2,
                          defaultValue: "{{count}} participants",
                        })}
                      </div>
                    </div>
                    {threadId && !currentCall ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleStartCall("audio")}
                          disabled={callBusy}
                          data-testid="thread-call-start-audio"
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {startCall.isPending ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <PhoneCall className="h-3.5 w-3.5" />
                          )}
                          {t("messaging.call.audio", "Audio")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStartCall("video")}
                          disabled={callBusy}
                          data-testid="thread-call-start-video"
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Video className="h-3.5 w-3.5" />
                          {t("messaging.call.video", "Video")}
                        </button>
                      </>
                    ) : null}
                    {activeThread?.active_call && !joinedCallSession ? (
                      <button
                        type="button"
                        onClick={() => void handleJoinCall()}
                        disabled={callBusy}
                        data-testid="thread-call-join"
                        className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-100 disabled:opacity-50"
                      >
                        {joinCall.isPending ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <PhoneCall className="h-3.5 w-3.5" />
                        )}
                        {t("messaging.call.join", "Join")}
                      </button>
                    ) : null}
                    {currentCall ? (
                      <button
                        type="button"
                        onClick={() => void handleEndCall()}
                        disabled={callBusy}
                        data-testid="thread-call-end"
                        className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        {t("messaging.call.end", "End")}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-linear-to-b from-white to-slate-50/60 px-5 py-5">
                {joinedCallSession ? (
                  <div className="mb-5" data-testid="thread-call-panel">
                    <CallStudio
                      session={joinedCallSession}
                      participantLabel={selectedContact.name || selectedContact.email}
                      onEndCall={handleEndCall}
                    />
                  </div>
                ) : activeThread?.active_call ? (
                  <div className="mb-5 rounded-[1.5rem] border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-800">
                    {t("messaging.call.inProgress", {
                      mode: activeThread.active_call.mode,
                      defaultValue:
                        "A {{mode}} call is in progress. Join to open the live room and collaborate in real time.",
                    })}
                  </div>
                ) : null}

                {threadId && threadQuery.isError ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-[1.75rem] border border-amber-100 bg-white p-8 text-center shadow-sm">
                    <AlertTriangle className="h-10 w-10 text-amber-500" />
                    <p className="mt-4 text-sm font-bold text-slate-800">
                      {t(
                        "messaging.thread.unavailable",
                        "Conversation unavailable",
                      )}
                    </p>
                    <p className="mt-2 max-w-sm text-sm text-slate-500">
                      {t(
                        "messaging.thread.unavailableDescription",
                        "This message thread could not be loaded right now.",
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => void threadQuery.refetch()}
                      disabled={threadQuery.isFetching}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${threadQuery.isFetching ? "animate-spin" : ""}`}
                      />
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                ) : threadId && threadQuery.isLoading ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    {t(
                      "messaging.thread.loading",
                      "Loading conversation...",
                    )}
                  </div>
                ) : threadMessages.length > 0 ? (
                  <div className="space-y-4">
                    {threadMessages.map((message) => {
                      const isOwn = message.sender_id === user.id;
                      return (
                        <div
                          key={message.id}
                          data-testid="thread-message-item"
                          className={`flex ${isOwn ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-[1.75rem] px-4 py-3 shadow-sm ${
                              isOwn
                                ? `${actionClassName} text-white`
                                : "border border-slate-200 bg-white text-slate-900"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-xs font-black uppercase tracking-[0.15em] opacity-80">
                                {isOwn
                                  ? t("messaging.thread.you", "You")
                                  : message.sender_name ||
                                    selectedContact.name ||
                                    selectedContact.email}
                              </p>
                              <span className="text-[11px] opacity-70">
                                {formatMessageTime(message.created_at)}
                              </span>
                            </div>
                            {message.subject ? (
                              <p className="mt-2 text-sm font-bold">{message.subject}</p>
                            ) : null}
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
                              {message.content}
                            </p>
                            {message.attachments.length > 0 ? (
                              <div className="mt-3 space-y-2">
                                {message.attachments.map((attachment) => {
                                  const safeAttachmentUrl =
                                    getSafeMessageAttachmentUrl(
                                      attachment.file_url,
                                    );
                                  const attachmentClassName = `flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-xs font-medium ${
                                    isOwn
                                      ? "bg-white/15 text-white hover:bg-white/20"
                                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                  }`;

                                  return safeAttachmentUrl ? (
                                    <a
                                      key={attachment.id}
                                      data-testid="thread-message-attachment"
                                      href={safeAttachmentUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className={attachmentClassName}
                                    >
                                      <span className="truncate">
                                        {attachment.original_name}
                                      </span>
                                      <span>
                                        {(attachment.size / 1024).toFixed(1)}KB
                                      </span>
                                    </a>
                                  ) : (
                                    <div
                                      key={attachment.id}
                                      data-testid="thread-message-attachment-unavailable"
                                      aria-disabled="true"
                                      className={`cursor-not-allowed opacity-70 ${attachmentClassName}`}
                                    >
                                      <span className="truncate">
                                        {attachment.original_name}
                                      </span>
                                      <span>
                                        {t(
                                          "messaging.attachments.unavailable",
                                          "Unavailable",
                                        )}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <MessageSquare className="h-10 w-10 text-slate-300" />
                    <p className="mt-4 text-sm font-bold text-slate-700">
                      {t("messaging.thread.noMessages", "No messages yet")}
                    </p>
                    <p className="mt-2 max-w-sm text-sm text-slate-500">
                      {composerHint}
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 bg-white px-5 py-4">
                <div className="grid gap-3">
                  {typingSummary ? (
                    <div
                      data-testid="thread-typing-indicator"
                      className="rounded-full bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700"
                    >
                      {typingSummary}
                    </div>
                  ) : null}

                  <input
                    type="text"
                    value={draftSubject}
                    onChange={(event) => setDraftSubject(event.target.value)}
                    placeholder={t(
                      "messaging.composer.subjectPlaceholder",
                      "Subject (optional)",
                    )}
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-300 focus:ring-4 focus:ring-slate-100"
                  />

                  {pendingAttachments.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {pendingAttachments.map((attachment) => (
                        <div
                          key={attachment.id}
                          data-testid="pending-message-attachment"
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          <span className="max-w-44 truncate">{attachment.name}</span>
                          <button
                            type="button"
                            aria-label={t(
                              "messaging.composer.removeAttachment",
                              {
                                name: attachment.name,
                                defaultValue: "Remove {{name}}",
                              },
                            )}
                            onClick={() =>
                              setPendingAttachments((current) =>
                                current.filter((item) => item.id !== attachment.id),
                              )
                            }
                            className="text-slate-400 transition hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <textarea
                    value={draftContent}
                    onChange={(event) => handleComposerChange(event.target.value)}
                    placeholder={composerHint}
                    rows={4}
                    data-testid="message-composer-input"
                    className="min-h-32 w-full rounded-[1.75rem] border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-300 focus:ring-4 focus:ring-slate-100"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isWorking}
                        data-testid="message-attach-button"
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Paperclip className="h-4 w-4" />
                        {t("messaging.composer.attachFiles", "Attach files")}
                      </button>
                      <button
                        type="button"
                        onClick={resetComposer}
                        disabled={isWorking}
                        className="inline-flex items-center gap-2 rounded-full border border-transparent px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                      >
                        {t("common.clear", "Clear")}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSend()}
                      disabled={isWorking || !draftContent.trim()}
                      data-testid="message-send-button"
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black text-white shadow-sm transition disabled:opacity-50 ${actionClassName}`}
                    >
                      <Send className="h-4 w-4" />
                      {isWorking
                        ? t("messaging.composer.sending", "Sending...")
                        : t("messaging.composer.send", "Send message")}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center">
              <MessageSquare className="h-12 w-12 text-slate-300" />
              <p className="mt-4 text-base font-black text-slate-800">
                {emptySelectionTitle}
              </p>
              <p className="mt-2 max-w-md text-sm text-slate-500">
                {emptySelectionDescription}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
