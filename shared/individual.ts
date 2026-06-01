export const individualSupportCategories = [
  "general",
  "billing",
  "documents",
  "ai",
  "account",
] as const;

export type IndividualSupportCategory =
  (typeof individualSupportCategories)[number];

export const individualSupportPriorities = [
  "low",
  "normal",
  "high",
  "urgent",
] as const;

export type IndividualSupportPriority =
  (typeof individualSupportPriorities)[number];

export const supportTicketStatuses = [
  "open",
  "in-progress",
  "resolved",
  "closed",
] as const;

export type SupportTicketStatus = (typeof supportTicketStatuses)[number];

export const assistantFeedbackRatings = ["up", "down"] as const;

export type AssistantFeedbackRating =
  (typeof assistantFeedbackRatings)[number];

export interface IndividualAssistantCitation {
  index: number;
  documentId: string;
  title: string;
  snippet: string;
  relevance: number;
  docType: string;
}

export interface IndividualAssistantConfidence {
  level: "high" | "medium" | "low" | "none";
  score: number;
  reason: string;
  sourcesUsed: number;
  averageRelevance: number;
}

export interface IndividualAssistantAttachment {
  name: string;
  type: string;
  size: number;
  url: string;
  extractedPreview?: string;
}

export interface IndividualConversation {
  id: string;
  user_id: string;
  title: string;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface IndividualChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  confidence_json?: string | null;
  citations_json?: string | null;
  search_method?: string | null;
  attachment_json?: string | null;
  created_at: string;
}

export interface IndividualConversationExport {
  conversation: IndividualConversation;
  messages: Array<{
    role: "user" | "assistant";
    content: string;
    created_at: string;
  }>;
}

export interface IndividualAssistantFeedbackSummary {
  total: number;
  thumbsUp: number;
  thumbsDown: number;
  satisfaction: number;
}

export interface IndividualKnowledgeEntity {
  id: string;
  name: string;
  entity_type: string;
  description: string | null;
  mentions: number;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
}

export interface IndividualKnowledgeRelation {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  relation_type: string;
  weight: number;
  school_id: string | null;
  individual_account_id: string | null;
  source_name: string;
  target_name: string;
}

export interface IndividualKnowledgeGraph {
  entities: IndividualKnowledgeEntity[];
  relations: IndividualKnowledgeRelation[];
}

export interface IndividualSearchAnalyticsRecord {
  id: string;
  query: string;
  response_time_ms: number;
  top_score: number;
  result_count: number;
  search_method: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
}

export interface IndividualSearchAnalyticsSummary {
  avgResponseTimeMs: number;
  avgTopScore: number;
  totalSearches: number;
}
