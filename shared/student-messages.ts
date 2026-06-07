export const studentMessageSubjectMaxLength = 200;

export const studentMessageAllowedRecipientRoles = [
  "admin",
  "teacher",
  "staff",
  "parent",
] as const;

export type StudentMessageAllowedRecipientRole =
  (typeof studentMessageAllowedRecipientRoles)[number];

export function isStudentMessageAllowedRecipientRole(
  role: string,
): role is StudentMessageAllowedRecipientRole {
  return studentMessageAllowedRecipientRoles.some((allowed) => allowed === role);
}

export type StudentMessageDeliveryStatus = "sent" | "delivered" | "read";

export interface StudentMessage {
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
  delivery_status: StudentMessageDeliveryStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentMessageSendPayload {
  receiver_id: string;
  subject?: string;
  content: string;
}

export interface StudentMessageListResponse {
  status: "success";
  data: StudentMessage[];
}

export interface StudentMessageResponse {
  status: "success";
  data: StudentMessage;
}
