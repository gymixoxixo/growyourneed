export const studentAiTutorMessageRoles = ["user", "assistant"] as const;

export type StudentAiTutorMessageRole =
  (typeof studentAiTutorMessageRoles)[number];

export const studentAiTutorConversationTitleMaxLength = 120;
export const studentAiTutorMessageMaxLength = 5000;
export const studentAiTutorDefaultConversationTitle = "Study Session";

export interface StudentAiTutorConversation {
  id: string;
  title: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentAiTutorMessage {
  id: string;
  conversation_id: string;
  role: StudentAiTutorMessageRole;
  content: string;
  school_id: string;
  created_at: string;
}

export interface StudentAiTutorConversationCreatePayload {
  title?: string;
}

export interface StudentAiTutorConversationUpdatePayload {
  title: string;
}

export interface StudentAiTutorChatPayload {
  message: string;
}

export interface StudentAiTutorChatReply {
  userMessageId: string;
  id: string;
  reply: string;
  userMessage: StudentAiTutorMessage;
  assistantMessage: StudentAiTutorMessage;
  conversation: StudentAiTutorConversation;
}

export interface StudentAiTutorConversationListResponse {
  status: "success";
  data: StudentAiTutorConversation[];
}

export interface StudentAiTutorConversationResponse {
  status: "success";
  data: StudentAiTutorConversation;
}

export interface StudentAiTutorMessageListResponse {
  status: "success";
  data: StudentAiTutorMessage[];
}

export interface StudentAiTutorChatResponse {
  status: "success";
  data: StudentAiTutorChatReply;
}

export interface StudentAiTutorEmptyResponse {
  status: "success";
  data: null;
}
