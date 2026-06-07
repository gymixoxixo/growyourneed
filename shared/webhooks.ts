export const webhookEvents = [
  "student.created",
  "student.updated",
  "student.deleted",
  "invoice.created",
  "invoice.paid",
  "invoice.overdue",
  "announcement.created",
  "attendance.marked",
  "grade.recorded",
  "enrollment.created",
  "leave.approved",
  "leave.rejected",
  "user.created",
  "assignment.created",
] as const;

export type WebhookEvent = (typeof webhookEvents)[number];

export const webhookSubscriptionEvents = [...webhookEvents, "*"] as const;

export type WebhookSubscriptionEvent =
  (typeof webhookSubscriptionEvents)[number];

export const webhookDeliveryStatuses = [
  "success",
  "failed",
  "pending",
] as const;

export type WebhookDeliveryStatus = (typeof webhookDeliveryStatuses)[number];

export const webhookNameMaxLength = 120;
export const webhookUrlMaxLength = 2000;
export const webhookDeliveryPageSize = 20;

export type WebhookPayloadValue =
  | string
  | number
  | boolean
  | null
  | WebhookPayloadValue[]
  | { [key: string]: WebhookPayloadValue };

export type WebhookPayload = Record<string, WebhookPayloadValue>;

export interface WebhookSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface Webhook {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: WebhookSubscriptionEvent[];
  is_active: boolean;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event: WebhookEvent;
  status: WebhookDeliveryStatus;
  response_status: number | null;
  error_message: string | null;
  attempt: number;
  delivered_at: string | null;
  created_at: string;
}

export interface WebhookPaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface WebhookDeliveriesResponse {
  data: WebhookDelivery[];
  meta: WebhookPaginationMeta;
}

export interface WebhookDeleteResult {
  id: string;
}

export type WebhookListResponse = WebhookSuccessResponse<Webhook[]>;
export type WebhookResponse = WebhookSuccessResponse<Webhook>;
export type WebhookDeleteResponse = WebhookSuccessResponse<WebhookDeleteResult>;
export type WebhookPingResponse = WebhookSuccessResponse<WebhookPingResult>;
export type WebhookDeliveriesApiResponse =
  WebhookSuccessResponse<WebhookDelivery[]> & {
    meta: WebhookPaginationMeta;
  };

export interface CreateWebhookPayload {
  name: string;
  url: string;
  events: WebhookSubscriptionEvent[];
  is_active?: boolean;
}

export interface UpdateWebhookPayload {
  name?: string;
  url?: string;
  events?: WebhookSubscriptionEvent[];
  is_active?: boolean;
}

export interface WebhookPingResult {
  webhook_id: string;
  event: WebhookEvent;
  delivery_id: string;
  status: Exclude<WebhookDeliveryStatus, "pending">;
  response_status: number | null;
  error_message: string | null;
}

export function isWebhookEvent(value: string): value is WebhookEvent {
  return (webhookEvents as readonly string[]).includes(value);
}

export function isWebhookSubscriptionEvent(
  value: string,
): value is WebhookSubscriptionEvent {
  return (webhookSubscriptionEvents as readonly string[]).includes(value);
}

export function resolveWebhookPingEvent(
  events: readonly WebhookSubscriptionEvent[],
): WebhookEvent {
  const firstConcreteEvent = events.find(
    (event): event is WebhookEvent => event !== "*",
  );
  return firstConcreteEvent ?? "student.created";
}
