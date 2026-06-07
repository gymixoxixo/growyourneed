import type {
  IndividualSearchResultType,
  IndividualTrainingSourceStatus,
  IndividualTrainingSourceType,
} from "../../shared/individual";
import type { BackupStatus } from "../../shared/data-management";

/** Reusable interfaces for common SQLite aggregate query results */

/** SELECT COUNT(*) as count FROM ... */
export interface CountRow {
  count: number;
}

/** SELECT COUNT(*) as c FROM ... */
export interface CountCRow {
  c: number;
}

/** SELECT COUNT(*) as cnt FROM ... */
export interface CountCntRow {
  cnt: number;
}

/** SELECT COUNT(*) as total FROM ... / SELECT ... as total FROM ... */
export interface TotalRow {
  total: number;
}

/** SELECT COALESCE(SUM(amount), 0) as t FROM ... */
export interface SumTRow {
  t: number;
}

/** SELECT AVG(...) as avg FROM ... */
export interface AvgRow {
  avg: number | null;
}

/** SELECT page_count * page_size as size FROM ... */
export interface DbSizeRow {
  size: number;
}

/** SELECT ... journal_mode FROM PRAGMA */
export interface JournalModeRow {
  journal_mode: string;
}

/** Generic row used when specific column projections vary (e.g., exports, search) */
export interface GenericRow {
  [key: string]: string | number | boolean | null;
}

/** Search result row from cross-table UNION search queries */
export interface SearchResultRow {
  id: string;
  name: string;
  email: string | null;
  type: string;
  description?: string | null;
}

export type ProviderSearchResultType = "school" | "individual" | "user";

export interface ProviderSearchResultRow extends SearchResultRow {
  type: ProviderSearchResultType;
}

export interface IndividualSearchResultRow extends SearchResultRow {
  type: IndividualSearchResultType;
}

export interface IndividualFooterSavedSearchResultRow extends SearchResultRow {
  type: "footer-saved-item";
  app_id: string;
  tab_id: string;
}

export interface IndividualHelpArticleSearchResultRow extends SearchResultRow {
  type: "help-article";
  slug: string;
}

export type SchoolSearchResultType =
  | "student"
  | "user"
  | "course"
  | "document"
  | "event";

export interface SchoolSearchResultRow extends SearchResultRow {
  type: SchoolSearchResultType;
}

/** Conversation row from the conversations table */
export interface ConversationRow {
  id: string;
  title: string;
  user_id: string;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Training source row */
export interface TrainingSourceRow {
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

/** Certificate row with joined student name */
export interface CertificateRow {
  id: string;
  student_id: string;
  student_name: string;
  title: string;
  type: string;
  status: string;
  issue_date: string;
  expiry_date: string | null;
  school_id: string;
}

/** Leave request row */
export interface LeaveRequestRow {
  id: string;
  user_id: string;
  type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

/** Library book row */
export interface LibraryBookRow {
  id: string;
  title: string;
  author: string;
  isbn: string | null;
  category: string;
  publisher: string | null;
  year_published: number | null;
  total_copies: number;
  available_copies: number;
  location: string | null;
  status: string;
  school_id: string;
}

/** Invoice count row for number generation */
export interface InvoiceCountRow {
  count: number;
}

/** Alumni row */
export interface AlumniRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  graduation_year: number;
  degree: string | null;
  department: string | null;
  current_company: string | null;
  current_position: string | null;
  location: string | null;
  linkedin_url: string | null;
  engagement_level: string;
  total_donations: number;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

/** Custom form row */
export interface CustomFormRow {
  id: string;
  title: string;
  description: string | null;
  form_type: string;
  fields: string;
  target_audience: string;
  starts_at: string | null;
  ends_at: string | null;
  created_by: string;
  school_id: string;
  created_at: string;
}

/** Training job row */
export interface TrainingJobRow {
  id: string;
  school_id: string | null;
  individual_account_id: string | null;
  started_by: string | null;
  status: string;
  error_message: string | null;
  total_docs: number;
  processed_docs: number;
  total_chunks: number;
  embedded_chunks: number;
  model_name: string | null;
  created_at: string;
  completed_at: string | null;
}

/** Document chunk row for keyword search */
export interface DocumentChunkRow {
  id: string;
  document_id: string;
  content: string;
  metadata: string | null;
}

/** Backup row from the backups table */
export interface BackupRow {
  id: string;
  name: string;
  type: "full" | "incremental";
  file_path: string;
  size_bytes: number;
  status: BackupStatus;
  school_id: string;
  created_at: string;
}

/** Library transaction row */
export interface LibraryTransactionRow {
  id: string;
  book_id: string;
  borrower_id: string;
  borrower_type: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
  status: string;
  school_id: string;
}

/** Application row from the applications table */
export interface ApplicationRow {
  id: string;
  student_name: string;
  parent_name: string;
  email: string;
  phone: string | null;
  grade_applying_for: string | null;
  status: string;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

/** Chunk metadata after JSON parse */
export interface ChunkMetadata {
  title?: string;
  docType?: string;
  [key: string]: string | number | boolean | undefined;
}

/** User row from the users table (excludes password for API responses) */
export interface UserRow {
  id: string;
  email: string;
  role:
    | "provider"
    | "admin"
    | "teacher"
    | "parent"
    | "student"
    | "staff"
    | "individual";
  name: string | null;
  phone: string | null;
  school_id: string | null;
  individual_account_id?: string | null;
  email_verified: number;
  created_at: string;
  updated_at: string;
}

/** User row with password for auth operations */
export interface UserRowWithPassword extends UserRow {
  password: string;
  password_reset_token: string | null;
  password_reset_expires: string | null;
  refresh_token: string | null;
}

/** ID-only existence check row */
export interface IdRow {
  id: string;
}

/** Email existence check row */
export interface EmailRow {
  email: string;
}
