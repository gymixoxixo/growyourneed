export const parentMessageSubjectMaxLength = 200;

export const parentMessageAllowedRecipientRoles = [
  "admin",
  "teacher",
  "staff",
] as const;

export type ParentMessageAllowedRecipientRole =
  (typeof parentMessageAllowedRecipientRoles)[number];

export function isParentMessageAllowedRecipientRole(
  role: string,
): role is ParentMessageAllowedRecipientRole {
  return parentMessageAllowedRecipientRoles.some((allowed) => allowed === role);
}

export type ParentMessageDeliveryStatus = "sent" | "delivered" | "read";

export interface ParentMessage {
  id: string;
  thread_id: string | null;
  sender_id: string;
  sender_name: string | null;
  sender_role: string | null;
  receiver_id: string;
  receiver_name: string | null;
  receiver_role: string | null;
  subject: string | null;
  content: string;
  is_read: number;
  read_at: string | null;
  delivery_status: ParentMessageDeliveryStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentMessageSendPayload {
  receiver_id: string;
  subject?: string;
  content: string;
}

export interface ParentMessageListResponse {
  status: "success";
  data: ParentMessage[];
}

export interface ParentMessageResponse {
  status: "success";
  data: ParentMessage;
}
