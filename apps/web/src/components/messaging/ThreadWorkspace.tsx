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
import type { ChangeEvent, Dispatch, RefObject, SetStateAction } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { getSafeMessageAttachmentUrl } from "../../../shared/platform";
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
import { useAuthSession } from "../../lib/auth-session";
import type {
  MessageAttachment,
  MessageCallSession,
  MessageContact,
  MessageItem,
  MessageThreadSummary,
} from "../../types/platform";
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

const CONTACT_SKELETON_KEYS = [
  "contact-skeleton-1",
  "contact-skeleton-2",
  "contact-skeleton-3",
  "contact-skeleton-4",
];

interface ThreadWorkspaceText {
  activeConversations: string;
  attachFiles: string;
  audio: string;
  callInProgress: string | null;
  clear: string;
  contactsNoMatches: string;
  contactsNoMatchesDescription: string;
  contactsSearchPlaceholder: string;
  contactsUnavailable: string;
  contactsUnavailableDescription: string;
  end: string;
  join: string;
  loadingConversation: string;
  noActivity: string;
  noMessages: string;
  participants: string;
  retry: string;
  removeAttachment: (name: string) => string;
  send: string;
  sending: string;
  startConversation: string;
  subjectPlaceholder: string;
  threadUnavailable: string;
  threadUnavailableDescription: string;
  unavailableAttachment: string;
  video: string;
  you: string;
}

interface ContactListState {
  error: boolean;
  loading: boolean;
  refreshing: boolean;
}

interface CallControlState {
  busy: boolean;
  currentCall: MessageCallSession | null;
  hasActiveCall: boolean;
  isEnding: boolean;
  isJoining: boolean;
  isStarting: boolean;
  joined: boolean;
  threadId: string | null;
}

interface ComposerState {
  draftContent: string;
  draftSubject: string;
  isWorking: boolean;
  pendingAttachments: PendingAttachment[];
  typingSummary: string | null;
}

interface ComposerActions {
  attachFiles: () => void;
  changeContent: (value: string) => void;
  changeSubject: (value: string) => void;
  clear: () => void;
  removeAttachment: (attachmentId: string) => void;
  send: () => Promise<void>;
}

interface ThreadActions {
  endCall: () => Promise<void>;
  joinCall: () => Promise<void>;
  refetchThread: () => Promise<void>;
  startAudioCall: () => Promise<void>;
  startVideoCall: () => Promise<void>;
}

type TranslationFn = ReturnType<typeof useTranslation>["t"];

interface ThreadRuntime {
  activeThread: MessageThreadSummary | null;
  createThread: ReturnType<typeof useCreateDirectThread>;
  endCall: ReturnType<typeof useEndThreadCall>;
  joinCall: ReturnType<typeof useJoinThreadCall>;
  sendMessage: ReturnType<typeof useSendThreadMessage>;
  startCall: ReturnType<typeof useStartThreadCall>;
  threadId: string | null;
  threadMessages: MessageItem[];
  threadQuery: ReturnType<typeof useMessageThread>;
  uploadAttachment: ReturnType<typeof useUploadMessageAttachment>;
}

interface JoinedCallController {
  currentCall: MessageCallSession | null;
  joinedCallSession: MessageCallSession | null;
  setJoinedCallSession: (session: MessageCallSession | null) => void;
}

interface TypingController {
  stopTyping: () => void;
  typingSummary: string | null;
  updateTypingState: (value: string) => void;
}

interface DirectoryController {
  contacts: MessageContact[];
  contactsQuery: ReturnType<typeof useMessageContacts>;
  contactState: ContactListState;
  retryContactData: () => Promise<void>;
  search: string;
  selectedContact: MessageContact | null;
  selectedContactId: string | null;
  setSearch: (value: string) => void;
  setSelectedContactId: (value: string | null) => void;
  threadsQuery: ReturnType<typeof useMessageThreads>;
}

interface ThreadWorkspaceController {
  callState: CallControlState;
  composerActions: ComposerActions;
  composerState: ComposerState;
  directory: DirectoryController;
  fileInputRef: RefObject<HTMLInputElement>;
  formatRelativeTimeLabel: (value: string | null) => string;
  getRoleLabel: (role: string) => string;
  handleFileInputChange: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  joinedCallSession: MessageCallSession | null;
  runtime: ThreadRuntime;
  text: ThreadWorkspaceText;
  threadActions: ThreadActions;
  userId?: string;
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

function formatAttachmentSize(size: number): string {
  return `${(size / 1024).toFixed(1)}KB`;
}

function ContactSkeletonList() {
  return (
    <div className="space-y-2">
      {CONTACT_SKELETON_KEYS.map((key) => (
        <div key={key} className="h-24 animate-pulse rounded-2xl bg-white/80" />
      ))}
    </div>
  );
}

function ContactsErrorCard({
  onRetry,
  refreshing,
  text,
}: {
  onRetry: () => Promise<void>;
  refreshing: boolean;
  text: ThreadWorkspaceText;
}) {
  return (
    <div className="rounded-2xl border border-amber-100 bg-white p-5 text-center shadow-sm">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="mt-3 text-sm font-bold text-slate-800">{text.contactsUnavailable}</p>
      <p className="mt-1 text-xs font-medium text-slate-500">
        {text.contactsUnavailableDescription}
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={refreshing}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        {text.retry}
      </button>
    </div>
  );
}

function EmptyContactsCard({ text }: { text: ThreadWorkspaceText }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 p-6 text-center">
      <Users className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-slate-700">{text.contactsNoMatches}</p>
      <p className="mt-1 text-xs text-slate-500">{text.contactsNoMatchesDescription}</p>
    </div>
  );
}

interface ContactButtonProps {
  contact: MessageContact;
  formatRelativeTimeLabel: (value: string | null) => string;
  getRoleLabel: (role: string) => string;
  isActive: boolean;
  onSelect: (contactId: string) => void;
  text: ThreadWorkspaceText;
}

function ContactButton({
  contact,
  formatRelativeTimeLabel,
  getRoleLabel,
  isActive,
  onSelect,
  text,
}: ContactButtonProps) {
  const displayName = contact.name || contact.email;

  return (
    <button
      type="button"
      onClick={() => onSelect(contact.id)}
      data-testid="message-contact-item"
      data-contact-name={displayName}
      className={`mb-2 w-full rounded-2xl border p-4 text-left transition ${
        isActive
          ? "border-slate-900 bg-white shadow-sm"
          : "border-transparent bg-white/70 hover:border-slate-200"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-sm font-black text-white">
          {displayName.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
            <span className="text-[11px] font-medium text-slate-400">
              {formatRelativeTimeLabel(contact.last_message_at)}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            <span>{getRoleLabel(contact.role)}</span>
            {contact.unread_count > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] tracking-[0.12em] text-amber-800">
                <Bell className="h-3 w-3" aria-hidden="true" />
                {contact.unread_count}
              </span>
            ) : null}
          </div>
          <p className="mt-2 line-clamp-2 text-xs text-slate-500">
            {contact.last_message_preview || text.startConversation}
          </p>
        </div>
      </div>
    </button>
  );
}

interface ContactsSidebarProps {
  contacts: MessageContact[];
  formatRelativeTimeLabel: (value: string | null) => string;
  getRoleLabel: (role: string) => string;
  onRetry: () => Promise<void>;
  onSearchChange: (value: string) => void;
  onSelectContact: (contactId: string) => void;
  search: string;
  selectedContactId: string | null;
  state: ContactListState;
  text: ThreadWorkspaceText;
}

function ContactsSidebar({
  contacts,
  formatRelativeTimeLabel,
  getRoleLabel,
  onRetry,
  onSearchChange,
  onSelectContact,
  search,
  selectedContactId,
  state,
  text,
}: ContactsSidebarProps) {
  const hasContacts = !(state.loading || state.error) && contacts.length > 0;
  const isEmpty = !(state.loading || state.error) && contacts.length === 0;

  return (
    <aside className="border-b border-slate-100 bg-slate-50/70 lg:border-b-0 lg:border-r">
      <div className="border-b border-slate-100 p-4">
        <label className="relative block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={text.contactsSearchPlaceholder}
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-slate-300 focus:ring-4 focus:ring-slate-100"
          />
        </label>
      </div>

      <div className="max-h-full overflow-y-auto p-3">
        {state.loading ? <ContactSkeletonList /> : null}
        {state.error ? (
          <ContactsErrorCard onRetry={onRetry} refreshing={state.refreshing} text={text} />
        ) : null}
        {hasContacts
          ? contacts.map((contact) => (
              <ContactButton
                key={contact.id}
                contact={contact}
                formatRelativeTimeLabel={formatRelativeTimeLabel}
                getRoleLabel={getRoleLabel}
                isActive={contact.id === selectedContactId}
                onSelect={onSelectContact}
                text={text}
              />
            ))
          : null}
        {isEmpty ? <EmptyContactsCard text={text} /> : null}
      </div>
    </aside>
  );
}

interface CallControlsProps {
  actions: ThreadActions;
  state: CallControlState;
  text: ThreadWorkspaceText;
}

function CallControls({ actions, state, text }: CallControlsProps) {
  return (
    <>
      {state.threadId && !state.currentCall ? (
        <>
          <button
            type="button"
            onClick={actions.startAudioCall}
            disabled={state.busy}
            data-testid="thread-call-start-audio"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
          >
            {state.isStarting ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {text.audio}
          </button>
          <button
            type="button"
            onClick={actions.startVideoCall}
            disabled={state.busy}
            data-testid="thread-call-start-video"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
          >
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
            {text.video}
          </button>
        </>
      ) : null}
      {state.hasActiveCall && !state.joined ? (
        <button
          type="button"
          onClick={actions.joinCall}
          disabled={state.busy}
          data-testid="thread-call-join"
          className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-100 disabled:opacity-50"
        >
          {state.isJoining ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {text.join}
        </button>
      ) : null}
      {state.currentCall ? (
        <button
          type="button"
          onClick={actions.endCall}
          disabled={state.busy}
          data-testid="thread-call-end"
          className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
        >
          {state.isEnding ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {text.end}
        </button>
      ) : null}
    </>
  );
}

interface ThreadHeaderProps {
  actions: ThreadActions;
  callState: CallControlState;
  contact: MessageContact;
  formatRelativeTimeLabel: (value: string | null) => string;
  getRoleLabel: (role: string) => string;
  text: ThreadWorkspaceText;
}

function ThreadHeader({
  actions,
  callState,
  contact,
  formatRelativeTimeLabel,
  getRoleLabel,
  text,
}: ThreadHeaderProps) {
  return (
    <div className="border-b border-slate-100 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate text-base font-black text-slate-950">
            {contact.name || contact.email}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {getRoleLabel(contact.role)} / {contact.email}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-right text-xs text-slate-400">
            <div>{formatRelativeTimeLabel(contact.last_message_at)}</div>
            <div>{text.participants}</div>
          </div>
          <CallControls actions={actions} state={callState} text={text} />
        </div>
      </div>
    </div>
  );
}

function CallStatusBanner({ text }: { text: ThreadWorkspaceText }) {
  return text.callInProgress ? (
    <div className="mb-5 rounded-[1.5rem] border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-800">
      {text.callInProgress}
    </div>
  ) : null;
}

interface ThreadErrorStateProps {
  fetching: boolean;
  onRetry: () => Promise<void>;
  text: ThreadWorkspaceText;
}

function ThreadErrorState({ fetching, onRetry, text }: ThreadErrorStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-[1.75rem] border border-amber-100 bg-white p-8 text-center shadow-sm">
      <AlertTriangle className="h-10 w-10 text-amber-500" aria-hidden="true" />
      <p className="mt-4 text-sm font-bold text-slate-800">{text.threadUnavailable}</p>
      <p className="mt-2 max-w-sm text-sm text-slate-500">{text.threadUnavailableDescription}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={fetching}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${fetching ? "animate-spin" : ""}`} aria-hidden="true" />
        {text.retry}
      </button>
    </div>
  );
}

function EmptyThreadState({
  composerHint,
  text,
}: {
  composerHint: string;
  text: ThreadWorkspaceText;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <MessageSquare className="h-10 w-10 text-slate-300" aria-hidden="true" />
      <p className="mt-4 text-sm font-bold text-slate-700">{text.noMessages}</p>
      <p className="mt-2 max-w-sm text-sm text-slate-500">{composerHint}</p>
    </div>
  );
}

interface MessageAttachmentRowProps {
  attachment: MessageAttachment;
  isOwn: boolean;
  text: ThreadWorkspaceText;
}

function MessageAttachmentRow({ attachment, isOwn, text }: MessageAttachmentRowProps) {
  const safeAttachmentUrl = getSafeMessageAttachmentUrl(attachment.file_url);
  const attachmentClassName = `flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-xs font-medium ${
    isOwn
      ? "bg-white/15 text-white hover:bg-white/20"
      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
  }`;

  if (!safeAttachmentUrl) {
    return (
      <div
        data-testid="thread-message-attachment-unavailable"
        aria-disabled="true"
        className={`cursor-not-allowed opacity-70 ${attachmentClassName}`}
      >
        <span className="truncate">{attachment.original_name}</span>
        <span>{text.unavailableAttachment}</span>
      </div>
    );
  }

  return (
    <a
      data-testid="thread-message-attachment"
      href={safeAttachmentUrl}
      target="_blank"
      rel="noreferrer"
      className={attachmentClassName}
    >
      <span className="truncate">{attachment.original_name}</span>
      <span>{formatAttachmentSize(attachment.size)}</span>
    </a>
  );
}

function MessageAttachmentList({
  attachments,
  isOwn,
  text,
}: {
  attachments: MessageAttachment[];
  isOwn: boolean;
  text: ThreadWorkspaceText;
}) {
  return attachments.length > 0 ? (
    <div className="mt-3 space-y-2">
      {attachments.map((attachment) => (
        <MessageAttachmentRow
          key={attachment.id}
          attachment={attachment}
          isOwn={isOwn}
          text={text}
        />
      ))}
    </div>
  ) : null;
}

interface MessageBubbleProps {
  actionClassName: string;
  contact: MessageContact;
  isOwn: boolean;
  message: MessageItem;
  text: ThreadWorkspaceText;
}

function MessageBubble({ actionClassName, contact, isOwn, message, text }: MessageBubbleProps) {
  const senderLabel = isOwn ? text.you : message.sender_name || contact.name || contact.email;

  return (
    <div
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
          <p className="text-xs font-black uppercase tracking-[0.15em] opacity-80">{senderLabel}</p>
          <span className="text-[11px] opacity-70">{formatMessageTime(message.created_at)}</span>
        </div>
        {message.subject ? <p className="mt-2 text-sm font-bold">{message.subject}</p> : null}
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
        <MessageAttachmentList attachments={message.attachments} isOwn={isOwn} text={text} />
      </div>
    </div>
  );
}

function MessageList({
  actionClassName,
  contact,
  messages,
  text,
  userId,
}: {
  actionClassName: string;
  contact: MessageContact;
  messages: MessageItem[];
  text: ThreadWorkspaceText;
  userId?: string;
}) {
  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          actionClassName={actionClassName}
          contact={contact}
          isOwn={message.sender_id === userId}
          message={message}
          text={text}
        />
      ))}
    </div>
  );
}

interface ThreadBodyProps {
  actionClassName: string;
  actions: ThreadActions;
  activeThread: MessageThreadSummary | null;
  composerHint: string;
  contact: MessageContact;
  joinedCallSession: MessageCallSession | null;
  messages: MessageItem[];
  queryState: {
    error: boolean;
    fetching: boolean;
    loading: boolean;
  };
  text: ThreadWorkspaceText;
  userId?: string;
}

function ThreadBody({
  actionClassName,
  actions,
  activeThread,
  composerHint,
  contact,
  joinedCallSession,
  messages,
  queryState,
  text,
  userId,
}: ThreadBodyProps) {
  const hasMessages = messages.length > 0;

  return (
    <div className="flex-1 overflow-y-auto bg-linear-to-b from-white to-slate-50/60 px-5 py-5">
      {joinedCallSession ? (
        <div className="mb-5" data-testid="thread-call-panel">
          <CallStudio
            session={joinedCallSession}
            participantLabel={contact.name || contact.email}
            onEndCall={actions.endCall}
          />
        </div>
      ) : activeThread?.active_call ? (
        <CallStatusBanner text={text} />
      ) : null}

      {queryState.error ? (
        <ThreadErrorState
          fetching={queryState.fetching}
          onRetry={actions.refetchThread}
          text={text}
        />
      ) : queryState.loading ? (
        <div className="flex h-full items-center justify-center text-sm text-slate-400">
          {text.loadingConversation}
        </div>
      ) : hasMessages ? (
        <MessageList
          actionClassName={actionClassName}
          contact={contact}
          messages={messages}
          text={text}
          userId={userId}
        />
      ) : (
        <EmptyThreadState composerHint={composerHint} text={text} />
      )}
    </div>
  );
}

function PendingAttachmentPill({
  attachment,
  onRemove,
  text,
}: {
  attachment: PendingAttachment;
  onRemove: (attachmentId: string) => void;
  text: ThreadWorkspaceText;
}) {
  return (
    <div
      data-testid="pending-message-attachment"
      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600"
    >
      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="max-w-44 truncate">{attachment.name}</span>
      <button
        type="button"
        aria-label={text.removeAttachment(attachment.name)}
        onClick={() => onRemove(attachment.id)}
        className="text-slate-400 transition hover:text-slate-700"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function PendingAttachmentList({
  attachments,
  onRemove,
  text,
}: {
  attachments: PendingAttachment[];
  onRemove: (attachmentId: string) => void;
  text: ThreadWorkspaceText;
}) {
  return attachments.length > 0 ? (
    <div className="flex flex-wrap gap-2">
      {attachments.map((attachment) => (
        <PendingAttachmentPill
          key={attachment.id}
          attachment={attachment}
          onRemove={onRemove}
          text={text}
        />
      ))}
    </div>
  ) : null;
}

interface ComposerProps {
  actionClassName: string;
  actions: ComposerActions;
  composerHint: string;
  state: ComposerState;
  text: ThreadWorkspaceText;
}

function MessageComposer({ actionClassName, actions, composerHint, state, text }: ComposerProps) {
  return (
    <div className="border-t border-slate-100 bg-white px-5 py-4">
      <div className="grid gap-3">
        {state.typingSummary ? (
          <div
            data-testid="thread-typing-indicator"
            className="rounded-full bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700"
          >
            {state.typingSummary}
          </div>
        ) : null}

        <input
          type="text"
          value={state.draftSubject}
          onChange={(event) => actions.changeSubject(event.target.value)}
          placeholder={text.subjectPlaceholder}
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-300 focus:ring-4 focus:ring-slate-100"
        />

        <PendingAttachmentList
          attachments={state.pendingAttachments}
          onRemove={actions.removeAttachment}
          text={text}
        />

        <textarea
          value={state.draftContent}
          onChange={(event) => actions.changeContent(event.target.value)}
          placeholder={composerHint}
          rows={4}
          data-testid="message-composer-input"
          className="min-h-32 w-full rounded-[1.75rem] border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-300 focus:ring-4 focus:ring-slate-100"
        />

        <ComposerActionsRow
          actionClassName={actionClassName}
          actions={actions}
          disabled={state.isWorking}
          sendDisabled={state.isWorking || !state.draftContent.trim()}
          text={text}
        />
      </div>
    </div>
  );
}

function ComposerActionsRow({
  actionClassName,
  actions,
  disabled,
  sendDisabled,
  text,
}: {
  actionClassName: string;
  actions: ComposerActions;
  disabled: boolean;
  sendDisabled: boolean;
  text: ThreadWorkspaceText;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={actions.attachFiles}
          disabled={disabled}
          data-testid="message-attach-button"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
        >
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          {text.attachFiles}
        </button>
        <button
          type="button"
          onClick={actions.clear}
          disabled={disabled}
          className="inline-flex items-center gap-2 rounded-full border border-transparent px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
        >
          {text.clear}
        </button>
      </div>
      <button
        type="button"
        onClick={actions.send}
        disabled={sendDisabled}
        data-testid="message-send-button"
        className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black text-white shadow-sm transition disabled:opacity-50 ${actionClassName}`}
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {disabled ? text.sending : text.send}
      </button>
    </div>
  );
}

function EmptySelectionState({ description, title }: { description: string; title: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <MessageSquare className="h-12 w-12 text-slate-300" aria-hidden="true" />
      <p className="mt-4 text-base font-black text-slate-800">{title}</p>
      <p className="mt-2 max-w-md text-sm text-slate-500">{description}</p>
    </div>
  );
}

function getVisibleContacts(
  rows: MessageContact[],
  allowedRoles: readonly string[] | undefined,
  search: string,
) {
  const query = search.trim().toLowerCase();
  return rows
    .filter((contact) => (allowedRoles ? allowedRoles.includes(contact.role) : true))
    .filter((contact) => {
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
}

function useContactDirectory(
  allowedRoles: readonly string[] | undefined,
  defaultCompose: boolean,
): DirectoryController {
  const [search, setSearch] = useState("");
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const contactsQuery = useMessageContacts();
  const threadsQuery = useMessageThreads();
  const contacts = useMemo(
    () => getVisibleContacts(contactsQuery.data ?? [], allowedRoles, search),
    [allowedRoles, contactsQuery.data, search],
  );

  useEffect(() => {
    if (!selectedContactId && contacts.length > 0 && !defaultCompose) {
      setSelectedContactId(contacts[0].id);
    }
  }, [contacts, defaultCompose, selectedContactId]);

  const selectedContact = useMemo(
    () => contacts.find((contact) => contact.id === selectedContactId) ?? null,
    [contacts, selectedContactId],
  );
  const retryContactData = async () => {
    await Promise.all([contactsQuery.refetch(), threadsQuery.refetch()]);
  };

  return {
    contacts,
    contactsQuery,
    contactState: {
      error: contactsQuery.isError || threadsQuery.isError,
      loading: contactsQuery.isLoading || threadsQuery.isLoading,
      refreshing: contactsQuery.isFetching || threadsQuery.isFetching,
    },
    retryContactData,
    search,
    selectedContact,
    selectedContactId,
    setSearch,
    setSelectedContactId,
    threadsQuery,
  };
}

function useThreadRuntime(
  selectedContact: MessageContact | null,
  threads: MessageThreadSummary[] | undefined,
): ThreadRuntime {
  const threadId = selectedContact?.thread_id ?? null;
  const threadQuery = useMessageThread(threadId);
  const sendMessage = useSendThreadMessage(threadId);
  const startCall = useStartThreadCall(threadId);
  const joinCall = useJoinThreadCall();
  const endCall = useEndThreadCall(threadId);
  const createThread = useCreateDirectThread();
  const uploadAttachment = useUploadMessageAttachment();
  useRealtimeMessageThreads(threadId);

  const threadIndex = useMemo(
    () => new Map((threads ?? []).map((thread) => [thread.id, thread])),
    [threads],
  );
  const threadSummary = threadQuery.data?.thread ?? null;

  return {
    activeThread: threadSummary ?? (threadId ? (threadIndex.get(threadId) ?? null) : null),
    createThread,
    endCall,
    joinCall,
    sendMessage,
    startCall,
    threadId,
    threadMessages: threadQuery.data?.messages ?? [],
    threadQuery,
    uploadAttachment,
  };
}

function useJoinedCallController(activeThread: MessageThreadSummary | null): JoinedCallController {
  const [joinedCallSession, setJoinedCallSession] = useState<MessageCallSession | null>(null);

  useEffect(() => {
    if (!activeThread?.active_call && joinedCallSession) {
      setJoinedCallSession(null);
      return;
    }
    if (joinedCallSession && activeThread?.active_call?.id !== joinedCallSession.id) {
      setJoinedCallSession(null);
    }
  }, [activeThread?.active_call, joinedCallSession]);

  return {
    currentCall: joinedCallSession ?? activeThread?.active_call ?? null,
    joinedCallSession,
    setJoinedCallSession,
  };
}

function buildTypingSummary(
  typingUsers: ReturnType<typeof useThreadTyping>["typingUsers"],
  t: TranslationFn,
) {
  if (typingUsers.length === 0) return null;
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
}

function useTypingController(threadId: string | null, t: TranslationFn): TypingController {
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { typingUsers, sendTypingState } = useThreadTyping(threadId);
  const typingSummary = useMemo(() => buildTypingSummary(typingUsers, t), [t, typingUsers]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      sendTypingState(false);
    };
  }, [sendTypingState]);

  return {
    stopTyping: () => sendTypingState(false),
    typingSummary,
    updateTypingState: (value) => {
      if (!threadId) return;
      sendTypingState(value.trim().length > 0);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => sendTypingState(false), 1200);
    },
  };
}

function useComposerController(
  runtime: ThreadRuntime,
  selectedContactId: string | null,
  typing: TypingController,
  t: TranslationFn,
): {
  actions: ComposerActions;
  fileInputRef: RefObject<HTMLInputElement>;
  handleFileInputChange: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  state: ComposerState;
} {
  const [draftSubject, setDraftSubject] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isWorking =
    runtime.createThread.isPending ||
    runtime.sendMessage.isPending ||
    runtime.uploadAttachment.isPending;
  const resetComposer = () => {
    setDraftSubject("");
    setDraftContent("");
    setPendingAttachments([]);
    typing.stopTyping();
  };
  const uploadFiles = async (fileList: FileList | null) => {
    await uploadPendingAttachments(fileList, runtime, setPendingAttachments, t);
  };
  const send = async () => {
    await sendComposerMessage({
      draftContent,
      draftSubject,
      pendingAttachments,
      resetComposer,
      runtime,
      selectedContactId,
      t,
    });
  };

  return {
    actions: {
      attachFiles: () => fileInputRef.current?.click(),
      changeContent: (value) => {
        setDraftContent(value);
        typing.updateTypingState(value);
      },
      changeSubject: setDraftSubject,
      clear: resetComposer,
      removeAttachment: (id) =>
        setPendingAttachments((current) => current.filter((item) => item.id !== id)),
      send,
    },
    fileInputRef,
    handleFileInputChange: async (event) => {
      await uploadFiles(event.target.files);
      event.target.value = "";
    },
    state: {
      draftContent,
      draftSubject,
      isWorking,
      pendingAttachments,
      typingSummary: typing.typingSummary,
    },
  };
}

async function uploadPendingAttachments(
  fileList: FileList | null,
  runtime: ThreadRuntime,
  setPendingAttachments: Dispatch<SetStateAction<PendingAttachment[]>>,
  t: TranslationFn,
) {
  if (!fileList) return;

  for (const file of Array.from(fileList)) {
    try {
      const uploaded = await runtime.uploadAttachment.mutateAsync({
        file,
        threadId: runtime.threadId,
      });
      setPendingAttachments((current) => [
        ...current,
        { id: uploaded.id, name: uploaded.originalName, size: uploaded.size },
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
}

interface SendComposerMessageInput {
  draftContent: string;
  draftSubject: string;
  pendingAttachments: PendingAttachment[];
  resetComposer: () => void;
  runtime: ThreadRuntime;
  selectedContactId: string | null;
  t: TranslationFn;
}

async function sendComposerMessage({
  draftContent,
  draftSubject,
  pendingAttachments,
  resetComposer,
  runtime,
  selectedContactId,
  t,
}: SendComposerMessageInput) {
  if (!selectedContactId) {
    toast.error(t("messaging.composer.chooseRecipient", "Choose a recipient to continue."));
    return;
  }
  if (!draftContent.trim()) {
    toast.error(t("messaging.composer.contentRequired", "Message content is required."));
    return;
  }

  try {
    const attachmentIds = pendingAttachments.map((attachment) => attachment.id);
    if (runtime.threadId) {
      await runtime.sendMessage.mutateAsync({
        subject: draftSubject.trim() || undefined,
        content: draftContent.trim(),
        attachment_ids: attachmentIds,
      });
    } else {
      await runtime.createThread.mutateAsync({
        participantId: selectedContactId,
        subject: draftSubject.trim() || undefined,
        content: draftContent.trim(),
        attachmentIds,
      });
    }
    resetComposer();
  } catch (error) {
    toast.error(
      error instanceof Error
        ? error.message
        : t("messaging.composer.sendError", "Failed to send the message."),
    );
  }
}

type CallMode = "audio" | "video";

function getActionErrorMessage(
  error: unknown,
  fallbackKey: string,
  fallbackValue: string,
  t: TranslationFn,
) {
  return error instanceof Error ? error.message : t(fallbackKey, fallbackValue);
}

function getRelativeTimeLabel(value: string | null, t: TranslationFn): string {
  if (!value) return t("messaging.time.noActivity", "No activity yet");

  const date = new Date(value);
  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return t("messaging.time.justNow", "Just now");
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
}

function useMessageFormatters(t: TranslationFn) {
  return useMemo(
    () => ({
      formatRelativeTimeLabel: (value: string | null) => getRelativeTimeLabel(value, t),
      getRoleLabel: (role: string) => t(`roles.${role}`, roleLabel(role)),
    }),
    [t],
  );
}

async function startThreadCall(
  runtime: ThreadRuntime,
  joinedCall: JoinedCallController,
  mode: CallMode,
  t: TranslationFn,
) {
  if (!runtime.threadId) {
    toast.error(
      t("messaging.call.requiresThread", "Open an existing conversation before starting a call."),
    );
    return;
  }

  try {
    const session = await runtime.startCall.mutateAsync({ mode });
    joinedCall.setJoinedCallSession(session);
  } catch (error) {
    toast.error(
      getActionErrorMessage(error, "messaging.call.startError", "Unable to start the call.", t),
    );
  }
}

async function joinThreadCall(
  runtime: ThreadRuntime,
  joinedCall: JoinedCallController,
  t: TranslationFn,
) {
  const callId = runtime.activeThread?.active_call?.id;
  if (!callId) return;

  try {
    const session = await runtime.joinCall.mutateAsync(callId);
    joinedCall.setJoinedCallSession(session);
  } catch (error) {
    toast.error(
      getActionErrorMessage(error, "messaging.call.joinError", "Unable to join the call.", t),
    );
  }
}

async function endThreadCall(
  runtime: ThreadRuntime,
  joinedCall: JoinedCallController,
  t: TranslationFn,
) {
  const callId = joinedCall.joinedCallSession?.id ?? runtime.activeThread?.active_call?.id;
  if (!callId) return;

  try {
    await runtime.endCall.mutateAsync(callId);
    joinedCall.setJoinedCallSession(null);
  } catch (error) {
    toast.error(
      getActionErrorMessage(error, "messaging.call.endError", "Unable to end the call.", t),
    );
  }
}

function buildThreadActionController(
  runtime: ThreadRuntime,
  joinedCall: JoinedCallController,
  t: TranslationFn,
): Pick<ThreadWorkspaceController, "callState" | "threadActions"> {
  const busy =
    runtime.startCall.isPending || runtime.joinCall.isPending || runtime.endCall.isPending;

  return {
    callState: {
      busy,
      currentCall: joinedCall.currentCall,
      hasActiveCall: Boolean(runtime.activeThread?.active_call),
      isEnding: runtime.endCall.isPending,
      isJoining: runtime.joinCall.isPending,
      isStarting: runtime.startCall.isPending,
      joined: Boolean(joinedCall.joinedCallSession),
      threadId: runtime.threadId,
    },
    threadActions: {
      endCall: () => endThreadCall(runtime, joinedCall, t),
      joinCall: () => joinThreadCall(runtime, joinedCall, t),
      refetchThread: async () => {
        await runtime.threadQuery.refetch();
      },
      startAudioCall: () => startThreadCall(runtime, joinedCall, "audio", t),
      startVideoCall: () => startThreadCall(runtime, joinedCall, "video", t),
    },
  };
}

function buildThreadListText(directory: DirectoryController, t: TranslationFn) {
  if (directory.threadsQuery.isError) {
    return {
      activeConversations: t("messaging.threadList.unavailable", "Conversations unavailable"),
    };
  }

  return {
    activeConversations: t("messaging.threadList.activeCount", {
      count: (directory.threadsQuery.data ?? []).length,
      defaultValue: "{{count}} active conversations",
    }),
  };
}

function buildContactText(t: TranslationFn) {
  return {
    contactsNoMatches: t("messaging.contacts.noMatches", "No matching contacts"),
    contactsNoMatchesDescription: t(
      "messaging.contacts.noMatchesDescription",
      "Adjust your search or wait for new school members to appear.",
    ),
    contactsSearchPlaceholder: t("messaging.contacts.searchPlaceholder", "Search contacts"),
    contactsUnavailable: t("messaging.contacts.unavailable", "Contacts unavailable"),
    contactsUnavailableDescription: t(
      "messaging.contacts.unavailableDescription",
      "The school messaging directory could not be loaded.",
    ),
    startConversation: t("messaging.contacts.startConversation", "Start a conversation"),
  };
}

function buildCallText(activeThread: MessageThreadSummary | null, t: TranslationFn) {
  return {
    audio: t("messaging.call.audio", "Audio"),
    callInProgress: activeThread?.active_call
      ? t("messaging.call.inProgress", {
          mode: activeThread.active_call.mode,
          defaultValue:
            "A {{mode}} call is in progress. Join to open the live room and collaborate in real time.",
        })
      : null,
    end: t("messaging.call.end", "End"),
    join: t("messaging.call.join", "Join"),
    video: t("messaging.call.video", "Video"),
  };
}

function buildComposerText(t: TranslationFn) {
  return {
    attachFiles: t("messaging.composer.attachFiles", "Attach files"),
    clear: t("common.clear", "Clear"),
    removeAttachment: (name: string) =>
      t("messaging.composer.removeAttachment", {
        name,
        defaultValue: "Remove {{name}}",
      }),
    send: t("messaging.composer.send", "Send message"),
    sending: t("messaging.composer.sending", "Sending..."),
    subjectPlaceholder: t("messaging.composer.subjectPlaceholder", "Subject (optional)"),
  };
}

function buildThreadText(activeThread: MessageThreadSummary | null, t: TranslationFn) {
  return {
    loadingConversation: t("messaging.thread.loading", "Loading conversation..."),
    noActivity: t("messaging.time.noActivity", "No activity yet"),
    noMessages: t("messaging.thread.noMessages", "No messages yet"),
    participants: t("messaging.thread.participants", {
      count: activeThread?.participant_count ?? 2,
      defaultValue: "{{count}} participants",
    }),
    retry: t("common.retry", "Retry"),
    threadUnavailable: t("messaging.thread.unavailable", "Conversation unavailable"),
    threadUnavailableDescription: t(
      "messaging.thread.unavailableDescription",
      "This message thread could not be loaded right now.",
    ),
    unavailableAttachment: t("messaging.attachments.unavailable", "Unavailable"),
    you: t("messaging.thread.you", "You"),
  };
}

function buildWorkspaceText(
  runtime: ThreadRuntime,
  directory: DirectoryController,
  t: TranslationFn,
): ThreadWorkspaceText {
  return {
    ...buildThreadListText(directory, t),
    ...buildCallText(runtime.activeThread, t),
    ...buildContactText(t),
    ...buildComposerText(t),
    ...buildThreadText(runtime.activeThread, t),
  };
}

function useThreadWorkspaceController(props: ThreadWorkspaceProps): ThreadWorkspaceController {
  const { defaultCompose = false, allowedRoles } = props;
  const { user } = useAuthSession();
  const { t } = useTranslation();
  const directory = useContactDirectory(allowedRoles, defaultCompose);
  const runtime = useThreadRuntime(directory.selectedContact, directory.threadsQuery.data);
  const joinedCall = useJoinedCallController(runtime.activeThread);
  const typing = useTypingController(runtime.threadId, t);
  const composer = useComposerController(runtime, directory.selectedContactId, typing, t);
  const actions = buildThreadActionController(runtime, joinedCall, t);
  const formatters = useMessageFormatters(t);

  return {
    ...actions,
    composerActions: composer.actions,
    composerState: composer.state,
    directory,
    fileInputRef: composer.fileInputRef,
    handleFileInputChange: composer.handleFileInputChange,
    joinedCallSession: joinedCall.joinedCallSession,
    runtime,
    text: buildWorkspaceText(runtime, directory, t),
    userId: user.id,
    ...formatters,
  };
}

interface WorkspaceHeaderProps {
  accentClassName: string;
  subtitle: string;
  text: ThreadWorkspaceText;
  title: string;
}

function WorkspaceHeader({ accentClassName, subtitle, text, title }: WorkspaceHeaderProps) {
  return (
    <div className={`border-b border-slate-100 px-5 py-4 ${accentClassName}`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black tracking-tight text-slate-950">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <div className="rounded-2xl bg-slate-950/5 px-3 py-2 text-xs font-semibold text-slate-700">
          {text.activeConversations}
        </div>
      </div>
    </div>
  );
}

interface SelectedThreadPaneProps {
  actionClassName: string;
  composerHint: string;
  contact: MessageContact;
  controller: ThreadWorkspaceController;
}

function SelectedThreadPane({
  actionClassName,
  composerHint,
  contact,
  controller,
}: SelectedThreadPaneProps) {
  const { runtime, text } = controller;

  return (
    <>
      <ThreadHeader
        actions={controller.threadActions}
        callState={controller.callState}
        contact={contact}
        formatRelativeTimeLabel={controller.formatRelativeTimeLabel}
        getRoleLabel={controller.getRoleLabel}
        text={text}
      />
      <ThreadBody
        actionClassName={actionClassName}
        actions={controller.threadActions}
        activeThread={runtime.activeThread}
        composerHint={composerHint}
        contact={contact}
        joinedCallSession={controller.joinedCallSession}
        messages={runtime.threadMessages}
        queryState={{
          error: Boolean(runtime.threadId && runtime.threadQuery.isError),
          fetching: runtime.threadQuery.isFetching,
          loading: Boolean(runtime.threadId && runtime.threadQuery.isLoading),
        }}
        text={text}
        userId={controller.userId}
      />
      <MessageComposer
        actionClassName={actionClassName}
        actions={controller.composerActions}
        composerHint={composerHint}
        state={controller.composerState}
        text={text}
      />
    </>
  );
}

interface ThreadContentPaneProps {
  actionClassName: string;
  composerHint: string;
  controller: ThreadWorkspaceController;
  emptySelectionDescription: string;
  emptySelectionTitle: string;
}

function ThreadContentPane({
  actionClassName,
  composerHint,
  controller,
  emptySelectionDescription,
  emptySelectionTitle,
}: ThreadContentPaneProps) {
  const contact = controller.directory.selectedContact;

  return (
    <section className="flex min-h-0 flex-col overflow-hidden">
      <input
        ref={controller.fileInputRef}
        type="file"
        multiple
        className="hidden"
        data-testid="message-file-input"
        onChange={controller.handleFileInputChange}
      />
      {contact ? (
        <SelectedThreadPane
          actionClassName={actionClassName}
          composerHint={composerHint}
          contact={contact}
          controller={controller}
        />
      ) : (
        <EmptySelectionState description={emptySelectionDescription} title={emptySelectionTitle} />
      )}
    </section>
  );
}

interface ThreadWorkspaceLayoutProps {
  controller: ThreadWorkspaceController;
  props: ThreadWorkspaceProps;
}

function ThreadWorkspaceLayout({ controller, props }: ThreadWorkspaceLayoutProps) {
  const { directory, text } = controller;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
      <WorkspaceHeader
        accentClassName={props.accentClassName}
        subtitle={props.subtitle}
        text={text}
        title={props.title}
      />
      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[320px,1fr]">
        <ContactsSidebar
          contacts={directory.contacts}
          formatRelativeTimeLabel={controller.formatRelativeTimeLabel}
          getRoleLabel={controller.getRoleLabel}
          onRetry={directory.retryContactData}
          onSearchChange={directory.setSearch}
          onSelectContact={directory.setSelectedContactId}
          search={directory.search}
          selectedContactId={directory.selectedContactId}
          state={directory.contactState}
          text={text}
        />
        <ThreadContentPane
          actionClassName={props.actionClassName}
          composerHint={props.composerHint}
          controller={controller}
          emptySelectionDescription={props.emptySelectionDescription}
          emptySelectionTitle={props.emptySelectionTitle}
        />
      </div>
    </div>
  );
}

export default function ThreadWorkspace(props: ThreadWorkspaceProps) {
  const controller = useThreadWorkspaceController(props);
  return <ThreadWorkspaceLayout controller={controller} props={props} />;
}
