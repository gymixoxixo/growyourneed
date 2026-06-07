import type { NotificationRealtimePayload } from "./notifications";

export type MessageThreadType = "direct" | "group" | "support";
export type MessageAttachmentCategory = "document" | "avatar" | "general";
export type MessageAttachmentPurpose =
  | "general"
  | "message-attachment"
  | "broadcast-attachment"
  | "profile-avatar";
export type MessageCallMode = "audio" | "video";
export type MessageCallStatus =
  | "scheduled"
  | "ringing"
  | "active"
  | "ended"
  | "missed"
  | "failed";
export type AnalyticsEventName =
  | "page_view"
  | "search.performed"
  | "upload.completed"
  | "message.sent"
  | "message.read"
  | "notification.opened"
  | "broadcast.sent"
  | "billing.event_recorded"
  | "school.created"
  | "school.profile_updated"
  | "school.lifecycle_updated"
  | "school.plan_changed"
  | "school.trial_extended"
  | "school.transport_location_updated"
  | "individual.created"
  | "individual.profile_updated"
  | "individual.lifecycle_updated"
  | "individual.plan_changed"
  | "support.ticket_created"
  | "support.ticket_updated"
  | "marketplace.module_updated"
  | "settings.profile_updated"
  | "settings.theme_updated"
  | "call.started"
  | "call.joined"
  | "call.ended"
  | "quick_action.clicked";
export type AnalyticsEventSource = "web" | "server" | "worker";
export type SessionRegistryStatus = "active" | "expired" | "revoked";

export const messageSubjectMaxLength = 200;
export const safePhoneMaxLength = 40;

export function getSafeInternalOrHttpUrl(
  url: string | null | undefined,
): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}

export function getSafeHttpUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}

export function getSafeTelephoneHref(
  phone: string | null | undefined,
): string | null {
  const trimmed = phone?.trim();
  if (!trimmed || trimmed.length > safePhoneMaxLength) {
    return null;
  }

  if (!/^[+\d][\d\s().-]*$/.test(trimmed)) {
    return null;
  }

  const digitCount = trimmed.replace(/\D/g, "").length;
  if (digitCount < 3) {
    return null;
  }

  const dialable = trimmed.replace(/[^\d+]/g, "");
  return dialable ? `tel:${dialable}` : null;
}

export function getSafeMessageAttachmentUrl(
  url: string | null | undefined,
): string | null {
  return getSafeInternalOrHttpUrl(url);
}

export interface PlatformSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface PlatformDeleteResult {
  id: string;
}

export interface PlatformPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PlatformPaginatedSuccessResponse<T>
  extends PlatformSuccessResponse<T[]> {
  pagination: PlatformPagination;
}

export interface MessageThreadParticipant {
  user_id: string;
  name: string | null;
  email: string;
  role: string;
  joined_at: string;
  last_read_message_id: string | null;
  last_read_at: string | null;
}

export interface MessageAttachment {
  id: string;
  original_name: string;
  mime_type: string;
  size: number;
  category: MessageAttachmentCategory;
  purpose: MessageAttachmentPurpose;
  file_url: string | null;
  storage_key: string | null;
  uploaded_by: string | null;
  thread_id: string | null;
  message_id: string | null;
  owner_type: "school" | "individual" | "provider";
  owner_id: string | null;
  created_at: string;
}

export interface MessageItem {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_name: string | null;
  sender_email: string | null;
  content: string;
  subject: string | null;
  read: number;
  read_at: string | null;
  delivery_status: "sent" | "delivered" | "read";
  created_at: string;
  updated_at: string;
  attachments: MessageAttachment[];
}

export interface LegacyMessageItem {
  id: string;
  thread_id: string | null;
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
  sender_name?: string | null;
  sender_email?: string | null;
  receiver_name?: string | null;
  receiver_email?: string | null;
}

export interface MessageThreadSummary {
  id: string;
  thread_type: MessageThreadType;
  topic: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  participant_count: number;
  participants: MessageThreadParticipant[];
  unread_count: number;
  latest_message: {
    id: string;
    content: string;
    subject: string | null;
    created_at: string;
    sender_id: string;
    sender_name: string | null;
    attachment_count: number;
  } | null;
  active_call: MessageCallSession | null;
}

export interface MessageContact {
  id: string;
  name: string | null;
  email: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
  thread_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_count: number;
}

export interface MessageThreadMessagesResponse {
  thread: MessageThreadSummary;
  messages: MessageItem[];
}

export interface MessageCreateThreadRequest {
  participant_ids: string[];
  topic?: string;
  subject?: string;
  content: string;
  attachment_ids?: string[];
}

export interface LegacyMessageCreateRequest {
  receiver_id: string;
  subject?: string;
  content: string;
}

export interface LegacyMessageUpdateRequest {
  id: string;
  subject?: string;
  content?: string;
}

export interface MessageSendRequest {
  content: string;
  subject?: string;
  attachment_ids?: string[];
}

export interface MessageUploadRequestMeta {
  thread_id?: string;
  owner_type?: "school" | "individual" | "provider";
  owner_id?: string;
  purpose?: MessageAttachmentPurpose;
}

export interface MessageCallSession {
  id: string;
  thread_id: string;
  room_name: string;
  provider: "livekit";
  mode: MessageCallMode;
  status: MessageCallStatus;
  initiated_by: string;
  initiated_by_name: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  join_token?: string;
  server_url?: string;
}

export interface StartCallRequest {
  mode: MessageCallMode;
}

export type MessageContactsResponse =
  PlatformSuccessResponse<MessageContact[]>;

export type MessageThreadsResponse =
  PlatformSuccessResponse<MessageThreadSummary[]>;

export type MessageThreadResponse =
  PlatformSuccessResponse<MessageThreadMessagesResponse>;

export type MessageItemResponse = PlatformSuccessResponse<MessageItem>;

export type MessageAttachmentsResponse =
  PlatformSuccessResponse<MessageAttachment[]>;

export type MessageCallResponse = PlatformSuccessResponse<MessageCallSession>;

export type LegacyMessageListResponse =
  PlatformPaginatedSuccessResponse<LegacyMessageItem>;

export type LegacyMessageResponse =
  PlatformSuccessResponse<LegacyMessageItem>;

export type LegacyMessageDeleteResponse =
  PlatformSuccessResponse<PlatformDeleteResult>;

export interface MessageUploadAttachmentResult {
  id: string;
  url: string;
  originalName: string;
  size: number;
  purpose: string;
}

export type MessageUploadAttachmentResponse =
  PlatformSuccessResponse<MessageUploadAttachmentResult>;

export interface AnalyticsEventPayload {
  route?: string;
  entity_type?: string;
  entity_id?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface AnalyticsEventRequest extends AnalyticsEventPayload {
  event_name: AnalyticsEventName;
  event_source?: AnalyticsEventSource;
}

export interface AnalyticsEventRecord extends AnalyticsEventRequest {
  id: string;
  user_id: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  session_id: string | null;
  created_at: string;
}

export interface ProviderEngagementMetrics {
  last_30_days: {
    page_views: number;
    searches: number;
    uploads: number;
    messages_sent: number;
    notifications_opened: number;
    broadcasts_sent: number;
    support_updates: number;
    calls_started: number;
    active_users: number;
    active_sessions: number;
  };
  by_role: Array<{
    role: string;
    users: number;
    page_views: number;
    messages_sent: number;
    uploads: number;
  }>;
}

export interface SessionRegistryEntry {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string;
  user_role: string;
  school_id: string | null;
  individual_account_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  status: SessionRegistryStatus;
  is_current_session: boolean;
}

export interface SocketNotificationCreatedEvent
  extends NotificationRealtimePayload {}

export interface SocketMessageCreatedEvent {
  thread_id: string;
  message: MessageItem;
}

export interface SocketMessageReadEvent {
  thread_id: string;
  message_id: string;
  user_id: string;
  read_at: string;
}

export interface SocketThreadTypingEvent {
  thread_id: string;
  user_id: string;
  user_name: string | null;
  is_typing: boolean;
}

export interface SocketCallInvitedEvent {
  thread_id: string;
  call: MessageCallSession;
}

export interface SocketCallEndedEvent {
  thread_id: string;
  call_id: string;
  ended_at: string;
  ended_by: string;
}

export interface SocketProviderActivityUpdatedEvent {
  entity_type: string;
  entity_id: string;
  action: string;
  created_at: string;
}

export interface SocketAnnouncementUpdatedEvent {
  school_id: string;
  announcement_id: string;
  action: "created" | "updated" | "published" | "archived" | "deleted";
  target_audience: "all" | "teachers" | "parents" | "students" | "staff" | null;
  status: "draft" | "published" | "archived";
  updated_at: string;
}

export interface SocketMedicalRecordUpdatedEvent {
  school_id: string;
  record_id: string;
  student_id: string;
  action: "created" | "updated" | "deleted";
  last_clinic_visit: string | null;
  updated_at: string;
}

export interface SocketTransportLocationUpdatedEvent {
  school_id: string;
  route_id: string;
  route_name: string;
  current_latitude: number;
  current_longitude: number;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string;
  updated_at: string;
}

export interface SocketBroadcastProgressEvent {
  broadcast_id: string;
  delivered_count: number;
  failed_count: number;
  target_count: number;
}
