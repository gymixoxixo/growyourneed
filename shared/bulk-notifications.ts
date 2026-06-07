export const bulkNotificationChannels = ["email", "sms", "both"] as const;
export type BulkNotificationChannel =
  (typeof bulkNotificationChannels)[number];

export const bulkNotificationTitleMaxLength = 200;
export const bulkNotificationMessageMaxLength = 5000;

export const bulkNotificationAudiences = [
  "all",
  "students",
  "teachers",
  "parents",
  "staff",
] as const;
export type BulkNotificationAudience =
  (typeof bulkNotificationAudiences)[number];

export const bulkNotificationStatuses = [
  "draft",
  "sending",
  "sent",
  "failed",
  "cancelled",
] as const;
export type BulkNotificationStatus =
  (typeof bulkNotificationStatuses)[number];
export type BulkNotificationEditableStatus = Extract<
  BulkNotificationStatus,
  "draft" | "cancelled"
>;

export interface BulkNotificationSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface BulkNotificationMutationResult {
  id: string;
}

export interface BulkNotification {
  id: string;
  title: string;
  message: string;
  channel: BulkNotificationChannel;
  target_audience: BulkNotificationAudience;
  recipient_count: number;
  delivered_count: number;
  failed_count: number;
  status: BulkNotificationStatus;
  scheduled_at: string | null;
  sent_at: string | null;
  created_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateBulkNotificationPayload {
  title: string;
  message: string;
  channel?: BulkNotificationChannel;
  target_audience?: BulkNotificationAudience;
  scheduled_at?: string;
}

export interface UpdateBulkNotificationPayload
  extends Partial<CreateBulkNotificationPayload> {
  status?: BulkNotificationEditableStatus;
}

export interface BulkNotificationFilters {
  status?: BulkNotificationStatus;
  channel?: BulkNotificationChannel;
}

export interface BulkNotificationSendResult {
  id: string;
  recipient_count: number;
  delivered_count: number;
  failed_count: number;
  email_recipient_count: number;
  sms_recipient_count: number;
}

export type BulkNotificationListResponse =
  BulkNotificationSuccessResponse<BulkNotification[]>;

export type BulkNotificationResponse =
  BulkNotificationSuccessResponse<BulkNotification>;

export type BulkNotificationMutationResponse =
  BulkNotificationSuccessResponse<BulkNotificationMutationResult>;

export type BulkNotificationDeleteResponse =
  BulkNotificationSuccessResponse<BulkNotificationMutationResult>;

export type BulkNotificationSendResponse =
  BulkNotificationSuccessResponse<BulkNotificationSendResult>;

export function isBulkNotificationChannel(
  value: string,
): value is BulkNotificationChannel {
  return bulkNotificationChannels.some((channel) => channel === value);
}

export function isBulkNotificationAudience(
  value: string,
): value is BulkNotificationAudience {
  return bulkNotificationAudiences.some((audience) => audience === value);
}
