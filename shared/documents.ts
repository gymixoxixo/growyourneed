export const documentStatuses = ["active", "archived"] as const;

export type DocumentStatus = (typeof documentStatuses)[number];

export const documentTitleMaxLength = 500;
export const documentContentMaxLength = 1_000_000;
export const documentTypeMaxLength = 120;
export const documentFileUrlMaxLength = 1000;
export const documentSearchMaxLength = 120;

export interface DocumentsSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface DocumentRecord {
  id: string;
  title: string;
  content: string | null;
  type: string | null;
  status: DocumentStatus;
  file_url: string | null;
  uploaded_by: string | null;
  chunk_count: number;
  embedded: number;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentListFilters {
  type?: string;
  status?: DocumentStatus;
  search?: string;
}

export interface DocumentCreatePayload {
  title: string;
  content?: string;
  type?: string;
  status?: DocumentStatus;
  file_url?: string | null;
}

export interface DocumentUpdatePayload
  extends Partial<DocumentCreatePayload> {
  id: string;
}

export interface DocumentDeleteResult {
  id: string;
}

export interface DocumentIngestResult {
  id: string;
  title: string;
  chunkCount: number;
  embeddedCount: number;
  document: DocumentRecord;
}

export type DocumentListResponse =
  DocumentsSuccessResponse<DocumentRecord[]>;
export type DocumentResponse = DocumentsSuccessResponse<DocumentRecord>;
export type DocumentDeleteResponse =
  DocumentsSuccessResponse<DocumentDeleteResult>;
export type DocumentIngestResponse =
  DocumentsSuccessResponse<DocumentIngestResult>;
