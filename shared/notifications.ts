export const notificationTypes = [
  "info",
  "warning",
  "success",
  "error",
] as const;

export type NotificationType = (typeof notificationTypes)[number];

export const notificationTitleMaxLength = 200;
export const notificationMessageMaxLength = 2000;
export const notificationLinkMaxLength = 500;

export interface NotificationSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface NotificationMutationResult {
  id: string;
}

export interface NotificationReadAllResult {
  updated: true;
}

export interface NotificationItem {
  id: string;
  user_id: string | null;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
}

export interface NotificationCreatePayload {
  title: string;
  message: string;
  type?: NotificationType;
  user_id?: string;
  link?: string;
}

export type NotificationRealtimePayload = Pick<
  NotificationItem,
  "id" | "title" | "message" | "type" | "read" | "link" | "created_at"
>;

export type NotificationListResponse =
  NotificationSuccessResponse<NotificationItem[]>;

export type NotificationItemResponse =
  NotificationSuccessResponse<NotificationItem>;

export type NotificationActionResponse =
  NotificationSuccessResponse<NotificationMutationResult>;

export type NotificationReadAllResponse =
  NotificationSuccessResponse<NotificationReadAllResult>;
