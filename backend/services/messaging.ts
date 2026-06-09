import type { Knex } from "knex";
import { AccessToken } from "livekit-server-sdk";
import { v4 as uuidv4 } from "uuid";
import { isParentMessageAllowedRecipientRole } from "../../shared/parent-messages";
import type {
  MessageAttachment,
  MessageCallSession,
  MessageContact,
  MessageItem,
  MessageSendRequest,
  MessageThreadMessagesResponse,
  MessageThreadParticipant,
  MessageThreadSummary,
  StartCallRequest,
} from "../../shared/platform";
import { getSafeMessageAttachmentUrl } from "../../shared/platform";
import { isStudentMessageAllowedRecipientRole } from "../../shared/student-messages";
import config from "../config";
import { knex } from "../db-query";
import type { AuthUser } from "../middleware/auth";
import {
  emitCallEnded,
  emitCallInvited,
  emitMessageCreated,
  emitMessageRead,
  notifyUser,
} from "../socket";
import { sendEmail } from "../utils/email";
import { getErrorMessage, getErrorStack } from "../utils/error-details";
import { AppError } from "../utils/error-handler";
import logger from "../utils/logger";
import { trackAnalyticsEvent } from "./analytics";

interface ThreadRow {
  id: string;
  thread_type: "direct" | "group" | "support";
  topic: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  created_by: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

interface ParticipantRow {
  thread_id: string;
  user_id: string;
  joined_at: string;
  last_read_message_id: string | null;
  last_read_at: string | null;
  name: string | null;
  email: string;
  role: string;
}

interface UserRow {
  id: string;
  name: string | null;
  email: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
}

interface MessageRow {
  id: string;
  thread_id: string;
  sender_id: string;
  receiver_id: string;
  subject: string | null;
  content: string;
  read: number;
  read_at: string | null;
  delivery_status: "sent" | "delivered" | "read";
  school_id: string;
  created_at: string;
  updated_at: string;
  sender_name: string | null;
  sender_email: string | null;
}

interface UnreadCountRow {
  thread_id: string;
  unread_count: string | number;
}

interface AttachmentRow {
  id: string;
  original_name: string;
  mime_type: string;
  size: number;
  category: "document" | "avatar" | "general";
  file_url: string;
  storage_key: string | null;
  uploaded_by: string | null;
  thread_id: string | null;
  message_id: string | null;
  owner_type: "school" | "individual" | "provider";
  owner_id: string | null;
  file_purpose: "general" | "message-attachment" | "broadcast-attachment" | "profile-avatar";
  created_at: string;
}

interface CallRow {
  id: string;
  thread_id: string;
  room_name: string;
  provider: "livekit";
  mode: "audio" | "video";
  status: "scheduled" | "ringing" | "active" | "ended" | "missed" | "failed";
  initiated_by: string;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  initiated_by_name: string | null;
}

interface ThreadMembership {
  thread: ThreadRow;
  participants: MessageThreadParticipant[];
}

interface SentMessageResult {
  message: MessageItem;
  peer: MessageThreadParticipant;
  threadId: string;
  schoolId: string;
  subject: string | null;
  content: string;
  attachmentCount: number;
}

function currentTimestamp(): string {
  return new Date().toISOString();
}

function requireSchoolId(user: AuthUser): string {
  if (!user.school_id) {
    throw new AppError("This messaging surface is only available for school-based accounts.", 400);
  }
  return user.school_id;
}

function canMessageRole(user: AuthUser, role: string): boolean {
  if (user.role === "student") {
    return isStudentMessageAllowedRecipientRole(role);
  }

  if (user.role === "parent") {
    return isParentMessageAllowedRecipientRole(role);
  }

  return true;
}

function assertMessagePeerRole(user: AuthUser, role: string): void {
  if (canMessageRole(user, role)) {
    return;
  }

  if (user.role === "parent") {
    throw new AppError("Parents can message school administrators, teachers, and staff only.", 403);
  }

  throw new AppError(
    "Students can message school administrators, teachers, staff, and parents only.",
    403,
  );
}

function findDirectThreadPeer(
  user: AuthUser,
  membership: ThreadMembership,
): MessageThreadParticipant | undefined {
  return membership.participants.find((participant) => participant.user_id !== user.id);
}

function assertDirectThreadPeerAllowed(user: AuthUser, membership: ThreadMembership): void {
  if (user.role !== "student" || membership.thread.thread_type !== "direct") {
    return;
  }

  const peer = findDirectThreadPeer(user, membership);
  if (!peer) {
    throw new AppError("A direct conversation requires another participant.", 400);
  }

  assertMessagePeerRole(user, peer.role);
}

function canAccessThreadSummary(user: AuthUser, summary: MessageThreadSummary): boolean {
  if (user.role !== "student" || summary.thread_type !== "direct") {
    return true;
  }

  const peer = summary.participants.find((participant) => participant.user_id !== user.id);
  return Boolean(peer && canMessageRole(user, peer.role));
}

function countValue(value: string | number): number {
  return typeof value === "number" ? value : Number(value || 0);
}

function mapAttachment(row: AttachmentRow): MessageAttachment {
  return {
    id: row.id,
    original_name: row.original_name,
    mime_type: row.mime_type,
    size: row.size,
    category: row.category,
    purpose: row.file_purpose,
    file_url: getSafeMessageAttachmentUrl(row.file_url),
    storage_key: row.storage_key,
    uploaded_by: row.uploaded_by,
    thread_id: row.thread_id,
    message_id: row.message_id,
    owner_type: row.owner_type,
    owner_id: row.owner_id,
    created_at: row.created_at,
  };
}

function mapParticipant(row: ParticipantRow): MessageThreadParticipant {
  return {
    user_id: row.user_id,
    name: row.name,
    email: row.email,
    role: row.role,
    joined_at: row.joined_at,
    last_read_message_id: row.last_read_message_id,
    last_read_at: row.last_read_at,
  };
}

function mapMessage(row: MessageRow, attachments: MessageAttachment[]): MessageItem {
  return {
    id: row.id,
    thread_id: row.thread_id,
    sender_id: row.sender_id,
    sender_name: row.sender_name,
    sender_email: row.sender_email,
    content: row.content,
    subject: row.subject,
    read: row.read,
    read_at: row.read_at,
    delivery_status: row.delivery_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    attachments,
  };
}

function mapCall(row: CallRow, joinToken?: string): MessageCallSession {
  return {
    id: row.id,
    thread_id: row.thread_id,
    room_name: row.room_name,
    provider: row.provider,
    mode: row.mode,
    status: row.status,
    initiated_by: row.initiated_by,
    initiated_by_name: row.initiated_by_name,
    started_at: row.started_at,
    ended_at: row.ended_at,
    created_at: row.created_at,
    join_token: joinToken,
    server_url: joinToken ? config.livekitUrl : undefined,
  };
}

async function findThreadRowsForUser(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
): Promise<ThreadRow[]> {
  const schoolId = requireSchoolId(user);
  return (await dbExecutor("message_threads as mt")
    .join("message_thread_participants as mtp", "mtp.thread_id", "mt.id")
    .where("mtp.user_id", user.id)
    .andWhere("mt.school_id", schoolId)
    .select<ThreadRow[]>(
      "mt.id",
      "mt.thread_type",
      "mt.topic",
      "mt.school_id",
      "mt.individual_account_id",
      "mt.created_by",
      "mt.last_message_at",
      "mt.created_at",
      "mt.updated_at",
    )
    .orderBy("mt.last_message_at", "desc")) as ThreadRow[];
}

async function loadParticipantsForThreads(
  dbExecutor: Knex | Knex.Transaction,
  threadIds: string[],
): Promise<Map<string, MessageThreadParticipant[]>> {
  if (threadIds.length === 0) {
    return new Map<string, MessageThreadParticipant[]>();
  }

  const rows = (await dbExecutor("message_thread_participants as mtp")
    .join("users as u", "u.id", "mtp.user_id")
    .whereIn("mtp.thread_id", threadIds)
    .select<ParticipantRow[]>(
      "mtp.thread_id",
      "mtp.user_id",
      "mtp.joined_at",
      "mtp.last_read_message_id",
      "mtp.last_read_at",
      "u.name",
      "u.email",
      "u.role",
    )
    .orderBy("mtp.joined_at", "asc")) as ParticipantRow[];

  const map = new Map<string, MessageThreadParticipant[]>();
  for (const row of rows) {
    const list = map.get(row.thread_id) ?? [];
    list.push(mapParticipant(row));
    map.set(row.thread_id, list);
  }
  return map;
}

async function loadLatestMessagesForThreads(
  dbExecutor: Knex | Knex.Transaction,
  threadIds: string[],
): Promise<Map<string, MessageRow>> {
  if (threadIds.length === 0) {
    return new Map<string, MessageRow>();
  }

  const rows = (await dbExecutor("messages as m")
    .leftJoin("users as sender", "sender.id", "m.sender_id")
    .whereIn("m.thread_id", threadIds)
    .select<MessageRow[]>(
      "m.id",
      "m.thread_id",
      "m.sender_id",
      "m.receiver_id",
      "m.subject",
      "m.content",
      "m.read",
      "m.read_at",
      "m.delivery_status",
      "m.school_id",
      "m.created_at",
      "m.updated_at",
      "sender.name as sender_name",
      "sender.email as sender_email",
    )
    .orderBy("m.thread_id", "asc")
    .orderBy("m.created_at", "desc")) as MessageRow[];

  const latestByThread = new Map<string, MessageRow>();
  for (const row of rows) {
    if (!latestByThread.has(row.thread_id)) {
      latestByThread.set(row.thread_id, row);
    }
  }
  return latestByThread;
}

async function loadUnreadCountsForThreads(
  dbExecutor: Knex | Knex.Transaction,
  threadIds: string[],
  userId: string,
): Promise<Map<string, number>> {
  if (threadIds.length === 0) {
    return new Map<string, number>();
  }

  const rows = (await dbExecutor("messages")
    .whereIn("thread_id", threadIds)
    .andWhere("read", 0)
    .andWhereNot("sender_id", userId)
    .groupBy("thread_id")
    .select<UnreadCountRow[]>("thread_id")
    .count<{ unread_count: string | number }[]>("id as unread_count")) as UnreadCountRow[];

  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(row.thread_id, countValue(row.unread_count));
  }
  return map;
}

async function loadActiveCallsForThreads(
  dbExecutor: Knex | Knex.Transaction,
  threadIds: string[],
): Promise<Map<string, MessageCallSession>> {
  if (threadIds.length === 0) {
    return new Map<string, MessageCallSession>();
  }

  const rows = (await dbExecutor("call_sessions as cs")
    .leftJoin("users as initiator", "initiator.id", "cs.initiated_by")
    .whereIn("cs.thread_id", threadIds)
    .whereIn("cs.status", ["scheduled", "ringing", "active"])
    .select<CallRow[]>(
      "cs.id",
      "cs.thread_id",
      "cs.room_name",
      "cs.provider",
      "cs.mode",
      "cs.status",
      "cs.initiated_by",
      "cs.started_at",
      "cs.ended_at",
      "cs.created_at",
      "initiator.name as initiated_by_name",
    )
    .orderBy("cs.thread_id", "asc")
    .orderBy("cs.created_at", "desc")) as CallRow[];

  const map = new Map<string, MessageCallSession>();
  for (const row of rows) {
    if (!map.has(row.thread_id)) {
      map.set(row.thread_id, mapCall(row));
    }
  }
  return map;
}

async function buildThreadSummaries(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
  threadRows?: ThreadRow[],
): Promise<MessageThreadSummary[]> {
  const rows = threadRows ?? (await findThreadRowsForUser(dbExecutor, user));
  const threadIds = rows.map((row) => row.id);
  const [participantsByThread, latestByThread, unreadByThread, callsByThread] = await Promise.all([
    loadParticipantsForThreads(dbExecutor, threadIds),
    loadLatestMessagesForThreads(dbExecutor, threadIds),
    loadUnreadCountsForThreads(dbExecutor, threadIds, user.id),
    loadActiveCallsForThreads(dbExecutor, threadIds),
  ]);

  return rows.map((row) => {
    const participants = participantsByThread.get(row.id) ?? [];
    const latest = latestByThread.get(row.id);
    return {
      id: row.id,
      thread_type: row.thread_type,
      topic: row.topic,
      created_by: row.created_by,
      created_at: row.created_at,
      updated_at: row.updated_at,
      last_message_at: row.last_message_at,
      participant_count: participants.length,
      participants,
      unread_count: unreadByThread.get(row.id) ?? 0,
      latest_message: latest
        ? {
            id: latest.id,
            content: latest.content,
            subject: latest.subject,
            created_at: latest.created_at,
            sender_id: latest.sender_id,
            sender_name: latest.sender_name,
            attachment_count: 0,
          }
        : null,
      active_call: callsByThread.get(row.id) ?? null,
    };
  });
}

async function assertDirectThreadMembership(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
  threadId: string,
): Promise<ThreadMembership> {
  const schoolId = requireSchoolId(user);
  const thread = (await dbExecutor("message_threads as mt")
    .join("message_thread_participants as mtp", "mtp.thread_id", "mt.id")
    .where("mt.id", threadId)
    .andWhere("mt.school_id", schoolId)
    .andWhere("mtp.user_id", user.id)
    .first<ThreadRow>(
      "mt.id",
      "mt.thread_type",
      "mt.topic",
      "mt.school_id",
      "mt.individual_account_id",
      "mt.created_by",
      "mt.last_message_at",
      "mt.created_at",
      "mt.updated_at",
    )) as ThreadRow | undefined;

  if (!thread) {
    throw new AppError("Conversation not found.", 404);
  }

  const participantsMap = await loadParticipantsForThreads(dbExecutor, [threadId]);
  const participants = participantsMap.get(threadId) ?? [];
  return { thread, participants };
}

async function findOrCreateDirectThread(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
  participantId: string,
): Promise<ThreadMembership> {
  const schoolId = requireSchoolId(user);
  const participant = (await dbExecutor("users")
    .where({ id: participantId, school_id: schoolId })
    .first<UserRow>("id", "name", "email", "role", "school_id", "individual_account_id")) as
    | UserRow
    | undefined;

  if (!participant) {
    throw new AppError("Recipient was not found in your school workspace.", 404);
  }
  assertMessagePeerRole(user, participant.role);

  const existing = (await dbExecutor("message_threads as mt")
    .join("message_thread_participants as me", "me.thread_id", "mt.id")
    .join("message_thread_participants as peer", "peer.thread_id", "mt.id")
    .where("mt.thread_type", "direct")
    .andWhere("mt.school_id", schoolId)
    .andWhere("me.user_id", user.id)
    .andWhere("peer.user_id", participantId)
    .whereRaw("(SELECT COUNT(*) FROM message_thread_participants p WHERE p.thread_id = mt.id) = 2")
    .first<ThreadRow>(
      "mt.id",
      "mt.thread_type",
      "mt.topic",
      "mt.school_id",
      "mt.individual_account_id",
      "mt.created_by",
      "mt.last_message_at",
      "mt.created_at",
      "mt.updated_at",
    )) as ThreadRow | undefined;

  if (existing) {
    return assertDirectThreadMembership(dbExecutor, user, existing.id);
  }

  const threadId = uuidv4();
  const now = currentTimestamp();

  await dbExecutor("message_threads").insert({
    id: threadId,
    thread_type: "direct",
    topic: null,
    school_id: schoolId,
    individual_account_id: null,
    created_by: user.id,
    last_message_at: now,
    created_at: now,
    updated_at: now,
  });

  await dbExecutor("message_thread_participants").insert([
    {
      thread_id: threadId,
      user_id: user.id,
      joined_at: now,
      last_read_message_id: null,
      last_read_at: null,
    },
    {
      thread_id: threadId,
      user_id: participantId,
      joined_at: now,
      last_read_message_id: null,
      last_read_at: null,
    },
  ]);

  return assertDirectThreadMembership(dbExecutor, user, threadId);
}

// Retry wrapper for transactions to handle transient SQLITE_BUSY / database locked
async function withTransactionRetry<T>(
  fn: (trx: Knex.Transaction) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  const baseBackoff = 50;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      logger.info("withTransactionRetry: attempt", { attempt });
      const result = await knex.transaction(async (trx) => fn(trx));
      logger.info("withTransactionRetry: success", { attempt });
      return result;
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      const isBusy = msg.includes("database is locked") || msg.includes("SQLITE_BUSY");
      logger.warn("withTransactionRetry: error", {
        attempt,
        message: msg,
        retrying: isBusy && attempt < maxAttempts,
      });

      if (!isBusy || attempt === maxAttempts) {
        logger.error("withTransactionRetry: failing permanently", {
          attempt,
          message: msg,
        });
        throw err;
      }

      const backoffMs = baseBackoff * 2 ** (attempt - 1);
      const jitter = Math.floor(Math.random() * 25);
      const waitMs = backoffMs + jitter;
      logger.info("withTransactionRetry: backing off before retry", {
        attempt,
        waitMs,
      });
      await new Promise((res) => setTimeout(res, waitMs));
      // retry
    }
  }
  throw new Error("withTransactionRetry exhausted attempts");
}

async function attachPendingFiles(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
  schoolId: string,
  threadId: string,
  messageId: string,
  attachmentIds: string[],
): Promise<void> {
  if (attachmentIds.length === 0) {
    return;
  }

  const files = (await dbExecutor("uploaded_files")
    .whereIn("id", attachmentIds)
    .andWhere("uploaded_by", user.id)
    .andWhere("school_id", schoolId)
    .select<AttachmentRow[]>(
      "id",
      "original_name",
      "mime_type",
      "size",
      "category",
      "file_url",
      "storage_key",
      "uploaded_by",
      "thread_id",
      "message_id",
      "owner_type",
      "owner_id",
      "file_purpose",
      "created_at",
    )) as AttachmentRow[];

  if (files.length !== attachmentIds.length) {
    throw new AppError("One or more attachments could not be linked.", 400);
  }

  if (files.some((file) => file.message_id !== null || file.thread_id !== null)) {
    throw new AppError("One or more attachments are already linked.", 400);
  }

  await dbExecutor("uploaded_files").whereIn("id", attachmentIds).update({
    thread_id: threadId,
    message_id: messageId,
    file_purpose: "message-attachment",
  });
}

async function loadAttachmentsForMessages(
  dbExecutor: Knex | Knex.Transaction,
  messageIds: string[],
): Promise<Map<string, MessageAttachment[]>> {
  if (messageIds.length === 0) {
    return new Map<string, MessageAttachment[]>();
  }

  const rows = (await dbExecutor("uploaded_files")
    .whereIn("message_id", messageIds)
    .select<AttachmentRow[]>(
      "id",
      "original_name",
      "mime_type",
      "size",
      "category",
      "file_url",
      "storage_key",
      "uploaded_by",
      "thread_id",
      "message_id",
      "owner_type",
      "owner_id",
      "file_purpose",
      "created_at",
    )
    .orderBy("created_at", "asc")) as AttachmentRow[];

  const map = new Map<string, MessageAttachment[]>();
  for (const row of rows) {
    if (!row.message_id) continue;
    const list = map.get(row.message_id) ?? [];
    list.push(mapAttachment(row));
    map.set(row.message_id, list);
  }
  return map;
}

async function loadThreadMessages(
  dbExecutor: Knex | Knex.Transaction,
  threadId: string,
): Promise<MessageItem[]> {
  const rows = (await dbExecutor("messages as m")
    .leftJoin("users as sender", "sender.id", "m.sender_id")
    .where("m.thread_id", threadId)
    .select<MessageRow[]>(
      "m.id",
      "m.thread_id",
      "m.sender_id",
      "m.receiver_id",
      "m.subject",
      "m.content",
      "m.read",
      "m.read_at",
      "m.delivery_status",
      "m.school_id",
      "m.created_at",
      "m.updated_at",
      "sender.name as sender_name",
      "sender.email as sender_email",
    )
    .orderBy("m.created_at", "asc")) as MessageRow[];

  const attachmentsByMessage = await loadAttachmentsForMessages(
    dbExecutor,
    rows.map((row) => row.id),
  );

  return rows.map((row) => mapMessage(row, attachmentsByMessage.get(row.id) ?? []));
}

async function buildSingleThreadSummary(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
  thread: ThreadRow,
): Promise<MessageThreadSummary> {
  const [summary] = await buildThreadSummaries(dbExecutor, user, [thread]);
  return summary;
}

async function sendMessageNotification(
  sender: AuthUser,
  schoolId: string,
  participant: MessageThreadParticipant | undefined,
  subject: string | null,
  content: string,
): Promise<void> {
  if (!participant) {
    return;
  }

  notifyUser(participant.user_id, schoolId, {
    title: subject || "New message",
    message: content.length > 120 ? `${content.slice(0, 117)}...` : content,
    type: "info",
  });

  try {
    await sendEmail({
      to: participant.email,
      subject: `[EduFlow] ${subject || "New message"}`,
      text: `${sender.name} sent you a new message:\n\n${content}`,
      html: `
        <p><strong>${sender.name}</strong> sent you a new message.</p>
        ${subject ? `<p><strong>Subject:</strong> ${subject}</p>` : ""}
        <p>${content.replace(/\n/g, "<br />")}</p>
      `,
    });
  } catch {
    // Notification email failures should not block in-app delivery.
  }
}

async function issueLiveKitToken(user: AuthUser, roomName: string): Promise<string> {
  if (!(config.livekitApiKey && config.livekitApiSecret && config.livekitUrl)) {
    throw new AppError("LiveKit is not configured for this environment.", 503);
  }

  const token = new AccessToken(config.livekitApiKey, config.livekitApiSecret, {
    identity: user.id,
    name: user.name,
    ttl: "1h",
  });
  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });
  return token.toJwt();
}

async function emitReadReceipts(
  dbExecutor: Knex | Knex.Transaction,
  user: AuthUser,
  threadId: string,
): Promise<void> {
  const now = currentTimestamp();
  const unreadRows = (await dbExecutor("messages")
    .where("thread_id", threadId)
    .andWhere("read", 0)
    .andWhereNot("sender_id", user.id)
    .select<Array<{ id: string; sender_id: string }>>("id", "sender_id")) as Array<{
    id: string;
    sender_id: string;
  }>;

  if (unreadRows.length === 0) {
    return;
  }

  await dbExecutor("messages")
    .whereIn(
      "id",
      unreadRows.map((row) => row.id),
    )
    .update({
      read: 1,
      read_at: now,
      delivery_status: "read",
      updated_at: now,
    });

  const latestReadMessageId = unreadRows[unreadRows.length - 1]?.id ?? null;
  await dbExecutor("message_thread_participants")
    .where({ thread_id: threadId, user_id: user.id })
    .update({
      last_read_message_id: latestReadMessageId,
      last_read_at: now,
    });

  for (const row of unreadRows) {
    emitMessageRead(row.sender_id, {
      thread_id: threadId,
      message_id: row.id,
      user_id: user.id,
      read_at: now,
    });
  }

  try {
    await trackAnalyticsEvent({
      event_name: "message.read",
      event_source: "server",
      user_id: user.id,
      school_id: user.school_id,
      individual_account_id: user.individual_account_id,
      route: `/messages/threads/${threadId}`,
      entity_type: "message_thread",
      entity_id: threadId,
      metadata: { count: unreadRows.length },
    });
  } catch {
    // Analytics must never block reads.
  }
}

async function sendThreadMessageInternal(
  trx: Knex.Transaction,
  user: AuthUser,
  membership: ThreadMembership,
  payload: MessageSendRequest,
): Promise<SentMessageResult> {
  const schoolId = requireSchoolId(user);
  assertDirectThreadPeerAllowed(user, membership);
  const peer = membership.participants.find((participant) => participant.user_id !== user.id);

  if (!peer) {
    throw new AppError("A direct conversation requires another participant.", 400);
  }

  const now = currentTimestamp();
  const messageId = uuidv4();
  try {
    logger.info("sendThreadMessageInternal: inserting message", {
      messageId,
      threadId: membership.thread.id,
      senderId: user.id,
      receiverId: peer.user_id,
      schoolId,
    });

    await trx("messages").insert({
      id: messageId,
      thread_id: membership.thread.id,
      sender_id: user.id,
      receiver_id: peer.user_id,
      subject: payload.subject ?? null,
      content: payload.content,
      read: 0,
      read_at: null,
      delivery_status: "sent",
      school_id: schoolId,
      created_at: now,
      updated_at: now,
    });

    logger.info("sendThreadMessageInternal: insert success", {
      messageId,
      threadId: membership.thread.id,
      senderId: user.id,
      receiverId: peer.user_id,
    });
  } catch (err: unknown) {
    logger.error("sendThreadMessageInternal: insert error", {
      messageId,
      threadId: membership.thread.id,
      senderId: user.id,
      receiverId: peer.user_id,
      error: getErrorMessage(err),
      stack: getErrorStack(err),
    });
    throw err;
  }

  await attachPendingFiles(
    trx,
    user,
    schoolId,
    membership.thread.id,
    messageId,
    payload.attachment_ids ?? [],
  );

  await trx("message_threads").where({ id: membership.thread.id }).update({
    last_message_at: now,
    updated_at: now,
  });

  await trx("message_thread_participants")
    .where({ thread_id: membership.thread.id, user_id: user.id })
    .update({
      last_read_message_id: messageId,
      last_read_at: now,
    });

  const messages = await loadThreadMessages(trx, membership.thread.id);
  const createdMessage = messages.find((item) => item.id === messageId);
  if (!createdMessage) {
    throw new AppError("Message could not be loaded after send.", 500);
  }

  return {
    message: createdMessage,
    peer,
    threadId: membership.thread.id,
    schoolId,
    subject: payload.subject ?? null,
    content: payload.content,
    attachmentCount: (payload.attachment_ids ?? []).length,
  };
}

async function deliverSentMessageSideEffects(
  user: AuthUser,
  result: SentMessageResult,
): Promise<void> {
  emitMessageCreated(result.peer.user_id, {
    thread_id: result.threadId,
    message: result.message,
  });

  await sendMessageNotification(user, result.schoolId, result.peer, result.subject, result.content);

  try {
    await trackAnalyticsEvent({
      event_name: "message.sent",
      event_source: "server",
      user_id: user.id,
      school_id: result.schoolId,
      individual_account_id: user.individual_account_id,
      route: `/messages/threads/${result.threadId}`,
      entity_type: "message_thread",
      entity_id: result.threadId,
      metadata: {
        attachment_count: result.attachmentCount,
      },
    });
  } catch {
    // Analytics must never block message delivery.
  }
}

export async function listMessageThreads(user: AuthUser): Promise<MessageThreadSummary[]> {
  const threadRows = await findThreadRowsForUser(knex, user);
  const summaries = await buildThreadSummaries(knex, user, threadRows);
  return summaries.filter((summary) => canAccessThreadSummary(user, summary));
}

export async function listMessageContacts(user: AuthUser): Promise<MessageContact[]> {
  const schoolId = requireSchoolId(user);
  const [users, threads] = await Promise.all([
    knex("users")
      .where({ school_id: schoolId })
      .whereNot({ id: user.id })
      .select<UserRow[]>("id", "name", "email", "role", "school_id", "individual_account_id"),
    listMessageThreads(user),
  ]);

  const threadByPeer = new Map<string, MessageThreadSummary>();
  for (const thread of threads) {
    const peer = thread.participants.find((participant) => participant.user_id !== user.id);
    if (peer) {
      threadByPeer.set(peer.user_id, thread);
    }
  }

  return users
    .filter((row) => canMessageRole(user, row.role))
    .map((row) => {
      const thread = threadByPeer.get(row.id);
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        school_id: row.school_id,
        individual_account_id: row.individual_account_id,
        thread_id: thread?.id ?? null,
        last_message_at: thread?.last_message_at ?? null,
        last_message_preview: thread?.latest_message?.content ?? null,
        unread_count: thread?.unread_count ?? 0,
      };
    });
}

export async function getMessageThread(
  user: AuthUser,
  threadId: string,
): Promise<MessageThreadMessagesResponse> {
  return knex.transaction(async (trx) => {
    const membership = await assertDirectThreadMembership(trx, user, threadId);
    assertDirectThreadPeerAllowed(user, membership);
    await emitReadReceipts(trx, user, threadId);
    const [thread, messages] = await Promise.all([
      buildSingleThreadSummary(trx, user, membership.thread),
      loadThreadMessages(trx, threadId),
    ]);
    return { thread, messages };
  });
}

export async function createDirectThreadFromMessage(
  user: AuthUser,
  payload: {
    participant_id: string;
    subject?: string;
    content: string;
    attachment_ids?: string[];
  },
): Promise<MessageThreadMessagesResponse> {
  const data = await withTransactionRetry(async (trx) => {
    const membership = await findOrCreateDirectThread(trx, user, payload.participant_id);
    const result = await sendThreadMessageInternal(trx, user, membership, {
      content: payload.content,
      subject: payload.subject,
      attachment_ids: payload.attachment_ids ?? [],
    });
    const [thread, messages] = await Promise.all([
      buildSingleThreadSummary(trx, user, membership.thread),
      loadThreadMessages(trx, membership.thread.id),
    ]);
    return { thread, messages, result };
  });
  await deliverSentMessageSideEffects(user, data.result);
  return { thread: data.thread, messages: data.messages };
}

export async function sendThreadMessage(
  user: AuthUser,
  threadId: string,
  payload: MessageSendRequest,
): Promise<MessageItem> {
  const result = await withTransactionRetry(async (trx) => {
    const membership = await assertDirectThreadMembership(trx, user, threadId);
    assertDirectThreadPeerAllowed(user, membership);
    return sendThreadMessageInternal(trx, user, membership, payload);
  });
  await deliverSentMessageSideEffects(user, result);
  return result.message;
}

export async function listThreadAttachments(
  user: AuthUser,
  threadId: string,
): Promise<MessageAttachment[]> {
  const membership = await assertDirectThreadMembership(knex, user, threadId);
  assertDirectThreadPeerAllowed(user, membership);
  const rows = (await knex("uploaded_files")
    .where({ thread_id: threadId })
    .select<AttachmentRow[]>(
      "id",
      "original_name",
      "mime_type",
      "size",
      "category",
      "file_url",
      "storage_key",
      "uploaded_by",
      "thread_id",
      "message_id",
      "owner_type",
      "owner_id",
      "file_purpose",
      "created_at",
    )
    .orderBy("created_at", "desc")) as AttachmentRow[];
  return rows.map(mapAttachment);
}

export async function startThreadCall(
  user: AuthUser,
  threadId: string,
  payload: StartCallRequest,
): Promise<MessageCallSession> {
  return knex.transaction(async (trx) => {
    const membership = await assertDirectThreadMembership(trx, user, threadId);
    assertDirectThreadPeerAllowed(user, membership);
    const now = currentTimestamp();
    const callId = uuidv4();
    const roomName = `thread-${threadId}-${Date.now()}`;

    await trx("call_sessions").insert({
      id: callId,
      thread_id: threadId,
      provider: "livekit",
      room_name: roomName,
      mode: payload.mode,
      status: "ringing",
      initiated_by: user.id,
      ended_by: null,
      metadata_json: "{}",
      started_at: null,
      ended_at: null,
      created_at: now,
    });

    const callRow = (await trx("call_sessions as cs")
      .leftJoin("users as initiator", "initiator.id", "cs.initiated_by")
      .where("cs.id", callId)
      .first<CallRow>(
        "cs.id",
        "cs.thread_id",
        "cs.room_name",
        "cs.provider",
        "cs.mode",
        "cs.status",
        "cs.initiated_by",
        "cs.started_at",
        "cs.ended_at",
        "cs.created_at",
        "initiator.name as initiated_by_name",
      )) as CallRow | undefined;

    if (!callRow) {
      throw new AppError("Call could not be created.", 500);
    }

    const joinToken = await issueLiveKitToken(user, roomName);
    const session = mapCall(callRow, joinToken);

    for (const participant of membership.participants) {
      if (participant.user_id === user.id) continue;
      emitCallInvited(participant.user_id, {
        thread_id: threadId,
        call: session,
      });
    }

    try {
      await trackAnalyticsEvent({
        event_name: "call.started",
        event_source: "server",
        user_id: user.id,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
        route: `/messages/threads/${threadId}/calls`,
        entity_type: "call_session",
        entity_id: callId,
        metadata: { mode: payload.mode },
      });
    } catch {
      // Analytics must never block call invites.
    }

    return session;
  });
}

export async function joinThreadCall(user: AuthUser, callId: string): Promise<MessageCallSession> {
  return knex.transaction(async (trx) => {
    const callRow = (await trx("call_sessions as cs")
      .leftJoin("users as initiator", "initiator.id", "cs.initiated_by")
      .where("cs.id", callId)
      .first<CallRow>(
        "cs.id",
        "cs.thread_id",
        "cs.room_name",
        "cs.provider",
        "cs.mode",
        "cs.status",
        "cs.initiated_by",
        "cs.started_at",
        "cs.ended_at",
        "cs.created_at",
        "initiator.name as initiated_by_name",
      )) as CallRow | undefined;

    if (!callRow) {
      throw new AppError("Call not found.", 404);
    }

    const membership = await assertDirectThreadMembership(trx, user, callRow.thread_id);
    assertDirectThreadPeerAllowed(user, membership);

    if (callRow.status === "ended") {
      throw new AppError("This call has already ended.", 400);
    }

    if (callRow.status === "ringing" || callRow.status === "scheduled") {
      const now = currentTimestamp();
      await trx("call_sessions")
        .where({ id: callId })
        .update({
          status: "active",
          started_at: callRow.started_at ?? now,
        });
      callRow.status = "active";
      callRow.started_at = callRow.started_at ?? now;
    }

    const joinToken = await issueLiveKitToken(user, callRow.room_name);

    try {
      await trackAnalyticsEvent({
        event_name: "call.joined",
        event_source: "server",
        user_id: user.id,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
        route: `/messages/calls/${callId}/join`,
        entity_type: "call_session",
        entity_id: callId,
      });
    } catch {
      // Analytics must never block call joins.
    }

    return mapCall(callRow, joinToken);
  });
}

export async function endThreadCall(user: AuthUser, callId: string): Promise<MessageCallSession> {
  return knex.transaction(async (trx) => {
    const callRow = (await trx("call_sessions as cs")
      .leftJoin("users as initiator", "initiator.id", "cs.initiated_by")
      .where("cs.id", callId)
      .first<CallRow>(
        "cs.id",
        "cs.thread_id",
        "cs.room_name",
        "cs.provider",
        "cs.mode",
        "cs.status",
        "cs.initiated_by",
        "cs.started_at",
        "cs.ended_at",
        "cs.created_at",
        "initiator.name as initiated_by_name",
      )) as CallRow | undefined;

    if (!callRow) {
      throw new AppError("Call not found.", 404);
    }

    const membership = await assertDirectThreadMembership(trx, user, callRow.thread_id);
    assertDirectThreadPeerAllowed(user, membership);
    const endedAt = currentTimestamp();

    await trx("call_sessions").where({ id: callId }).update({
      status: "ended",
      ended_by: user.id,
      ended_at: endedAt,
    });

    emitCallEnded(callRow.thread_id, {
      thread_id: callRow.thread_id,
      call_id: callId,
      ended_at: endedAt,
      ended_by: user.id,
    });

    try {
      await trackAnalyticsEvent({
        event_name: "call.ended",
        event_source: "server",
        user_id: user.id,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
        route: `/messages/calls/${callId}/end`,
        entity_type: "call_session",
        entity_id: callId,
      });
    } catch {
      // Analytics must never block call termination.
    }

    return {
      ...mapCall(callRow),
      status: "ended",
      ended_at: endedAt,
    };
  });
}
