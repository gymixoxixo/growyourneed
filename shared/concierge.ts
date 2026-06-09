export interface ConciergeSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface ConciergeCitation {
  index: number;
  documentId: string;
  title: string;
  snippet: string;
  relevance: number;
  docType: string;
}

export interface ConciergeConfidence {
  level: "high" | "medium" | "low" | "none";
  score: number;
  reason: string;
  sourcesUsed: number;
  averageRelevance: number;
}

export interface ConciergeAttachment {
  name: string;
  type: string;
  size: number;
  url: string;
  extractedPreview?: string;
}

export interface ConciergeStreamMeta {
  conversationId?: string;
  confidence?: ConciergeConfidence;
  citations?: ConciergeCitation[];
  searchMethod?: string;
  messageId?: string;
  userMessageId?: string;
  contextGeneratedAt?: string;
  attachment?: ConciergeAttachment;
}

export interface ConciergeStreamEventPayload extends ConciergeStreamMeta {
  type: "meta" | "delta" | "chunk" | "done" | "error";
  text?: string;
  error?: string;
}

export interface ConciergeConversation {
  id: string;
  user_id: string;
  title: string;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConciergeChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  confidence_json?: string | null;
  citations_json?: string | null;
  search_method?: string | null;
  attachment_json?: string | null;
  created_at: string;
}

export interface ConciergeChatRequest {
  message: string;
  conversationId?: string | null;
}

export type ProviderJarvisConversation = ConciergeConversation;
export type ProviderJarvisChatMessage = ConciergeChatMessage;

export interface ProviderJarvisChatResponse {
  reply: string;
  conversationId: string;
  messageId: string;
  userMessageId: string;
  contextGeneratedAt: string;
}

export interface ConciergeProviderInfo {
  provider: "ollama" | "gemini";
  model: string;
  providerStatus: "connected" | "starting" | "offline" | "missing_model" | "missing_key";
  ready: boolean;
  statusMessage: string;
  autoStartSupported: boolean;
  manualCommand?: string;
  capabilities: {
    chat: boolean;
    training: boolean;
  };
}

export interface ConciergeDocument {
  id: string;
  title: string;
  type: string;
  created_at: string;
}

export interface ConciergeIngestDocumentRequest {
  title: string;
  content: string;
  type?: string;
}

export interface ConciergeIngestDocumentResponse {
  id: string;
  title: string;
  chunkCount: number;
  embeddedCount: number;
}

export interface ConciergeIngestFileResponse extends ConciergeIngestDocumentResponse {
  wordCount: number;
  pageCount?: number | null;
}

export type ConciergeFeedbackRating = "up" | "down";

export interface ConciergeFeedbackRequest {
  messageId: string;
  conversationId?: string | null;
  rating: ConciergeFeedbackRating;
  comment?: string;
}

export interface ConciergeFeedbackResponse {
  id: string;
}

export interface ConciergeKnowledgeStats {
  totalDocs: number;
  totalChunks: number;
  embeddedChunks: number;
  trainingSources: number;
  embeddingCoverage: number;
  lastTrainingJob: ConciergeTrainingJob | null;
  vectorDimensions: number | null;
  model: string;
  totalEntities: number;
  totalSummaries: number;
  avgSearchTimeMs: number;
  totalSearches: number;
}

export interface ConciergeTrainingSource {
  id: string;
  school_id: string | null;
  individual_account_id?: string | null;
  source_type: "document" | "url" | "text" | "qa_pair";
  title: string;
  content?: string | null;
  url?: string | null;
  question?: string | null;
  answer?: string | null;
  status: "active" | "archived";
  chunk_count: number;
  embedded: number;
  created_at: string;
  updated_at: string;
}

export interface ConciergeTrainingSourceCreateRequest {
  source_type: "document" | "url" | "text" | "qa_pair";
  title: string;
  content?: string;
  url?: string;
  question?: string;
  answer?: string;
}

export interface ConciergeTrainingJob {
  id: string;
  school_id: string | null;
  individual_account_id?: string | null;
  status: "pending" | "processing" | "completed" | "failed";
  total_docs: number;
  processed_docs: number;
  total_chunks: number;
  embedded_chunks: number;
  error_message?: string | null;
  model_name?: string | null;
  started_by: string;
  created_at: string;
  completed_at?: string | null;
}

export interface ConciergeTrainingJobStartResponse {
  jobId: string;
  status: string;
}
