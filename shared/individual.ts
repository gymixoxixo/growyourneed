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

export interface SupportTicketPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IndividualSupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: IndividualSupportPriority;
  message: string;
  status: SupportTicketStatus;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
  user_name?: string | null;
  user_email?: string | null;
  user_role?: string | null;
}

export interface IndividualSupportTicketListFilters {
  status?: SupportTicketStatus;
  page?: number;
  limit?: number;
}

export interface IndividualSupportTicketListResponse {
  status: "success";
  data: IndividualSupportTicket[];
  pagination: SupportTicketPagination;
}

export interface CreateIndividualSupportTicketPayload {
  subject: string;
  category: IndividualSupportCategory;
  priority: IndividualSupportPriority;
  message: string;
}

export interface UpdateIndividualSupportTicketPayload {
  id: string;
  subject?: string;
  category?: IndividualSupportCategory;
  priority?: IndividualSupportPriority;
  message?: string;
  status?: SupportTicketStatus;
}

export type UpdateIndividualSupportTicketStatusPayload =
  UpdateIndividualSupportTicketPayload & {
    status: SupportTicketStatus;
  };

export const individualFinanceImportCsvMaxLength = 90_000;

export const individualFinanceImportSourceNameMaxLength = 240;

export const individualFinanceImportTemplateCsv =
  "name,email,phone,company,address,city,country";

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

export interface IndividualHelpCategorySummary {
  category: string;
  article_count: number;
  updated_at: string | null;
}

export const individualHelpArticleQueryMaxLength = 120;

export const individualHelpArticleCategoryMaxLength = 80;

export const individualSearchQueryMaxLength = 120;

export const individualSearchResultTypes = [
  "document",
  "conversation",
  "knowledge",
  "support-ticket",
  "finance-client",
  "finance-invoice",
  "finance-template",
  "footer-saved-item",
  "help-article",
  "notification",
] as const;

export type IndividualSearchResultType =
  (typeof individualSearchResultTypes)[number];

export interface IndividualSearchResultItem {
  id: string;
  type: IndividualSearchResultType;
  name: string;
  email: string | null;
  path: string;
  description: string | null;
}

export const individualTrainingSourceTypes = [
  "document",
  "url",
  "text",
  "qa_pair",
] as const;

export type IndividualTrainingSourceType =
  (typeof individualTrainingSourceTypes)[number];

export const individualTrainingSourceStatuses = ["active", "archived"] as const;

export type IndividualTrainingSourceStatus =
  (typeof individualTrainingSourceStatuses)[number];

export const individualTrainingJobStatuses = [
  "pending",
  "processing",
  "completed",
  "failed",
] as const;

export type IndividualTrainingJobStatus =
  (typeof individualTrainingJobStatuses)[number];

export interface IndividualTrainingSource {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  source_type: IndividualTrainingSourceType;
  title: string;
  content: string | null;
  url: string | null;
  question: string | null;
  answer: string | null;
  status: IndividualTrainingSourceStatus;
  chunk_count: number;
  embedded: number;
  created_at: string;
  updated_at: string;
}

export interface CreateIndividualTrainingSourcePayload {
  source_type: IndividualTrainingSourceType;
  title: string;
  content?: string;
  url?: string;
  question?: string;
  answer?: string;
}

export interface UpdateIndividualTrainingSourcePayload {
  id: string;
  title?: string;
  content?: string;
  url?: string;
  question?: string;
  answer?: string;
  status?: IndividualTrainingSourceStatus;
}

export interface IndividualTrainingJob {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  started_by: string | null;
  status: IndividualTrainingJobStatus;
  total_docs: number;
  processed_docs: number;
  total_chunks: number;
  embedded_chunks: number;
  error_message: string | null;
  model_name: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface IndividualTrainingJobStartResult {
  jobId: string;
  status: IndividualTrainingJobStatus;
  message: string;
}

export interface IndividualKnowledgeStats {
  totalDocs: number;
  totalChunks: number;
  embeddedChunks: number;
  trainingSources: number;
  embeddingCoverage: number;
  lastTrainingJob: IndividualTrainingJob | null;
  vectorDimensions: number | null;
  model: string;
  totalEntities: number;
  totalSummaries: number;
  avgSearchTimeMs: number;
  totalSearches: number;
}

export interface IndividualKnowledgeVaultOverview {
  documents_total: number;
  knowledge_documents: number;
  chunks_total: number;
  embedded_chunks: number;
  embedding_coverage: number;
  summaries_total: number;
  training_sources_total: number;
  training_sources_embedded: number;
  training_jobs_total: number;
  training_jobs_processing: number;
  entities_total: number;
  relations_total: number;
  searches_total: number;
}

export interface IndividualKnowledgeVaultDocument {
  id: string;
  title: string;
  type: string | null;
  status: string;
  chunk_count: number;
  embedded_chunks: number;
  summary_id: string | null;
  summary: string | null;
  key_topics: string | null;
  summary_created_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IndividualKnowledgeVaultTrainingSource {
  id: string;
  source_type: IndividualTrainingSourceType;
  title: string;
  status: IndividualTrainingSourceStatus;
  chunk_count: number;
  embedded: number;
  created_at: string;
  updated_at: string;
}

export interface IndividualKnowledgeVaultTrainingJob {
  id: string;
  status: IndividualTrainingJobStatus;
  total_docs: number;
  processed_docs: number;
  total_chunks: number;
  embedded_chunks: number;
  error_message: string | null;
  model_name: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface IndividualKnowledgeVaultEntity {
  id: string;
  name: string;
  entity_type: string;
  description: string | null;
  mentions: number;
  created_at: string;
}

export interface IndividualKnowledgeVaultSearch {
  id: string;
  query: string;
  results_count: number;
  top_score: number | null;
  search_method: string | null;
  response_time_ms: number | null;
  created_at: string;
}

export interface IndividualKnowledgeVaultData {
  generated_at: string;
  overview: IndividualKnowledgeVaultOverview;
  documents: IndividualKnowledgeVaultDocument[];
  training_sources: IndividualKnowledgeVaultTrainingSource[];
  training_jobs: IndividualKnowledgeVaultTrainingJob[];
  entities: IndividualKnowledgeVaultEntity[];
  recent_searches: IndividualKnowledgeVaultSearch[];
}
