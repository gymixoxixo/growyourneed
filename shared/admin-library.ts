export interface AdminLibrarySuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminLibraryDeleteResult {
  id: string;
}

export const adminLibraryBookStatuses = [
  "available",
  "low-stock",
  "unavailable",
] as const;

export type AdminLibraryBookStatus =
  (typeof adminLibraryBookStatuses)[number];

export const adminLibraryBorrowerTypes = [
  "student",
  "teacher",
  "staff",
] as const;

export type AdminLibraryBorrowerType =
  (typeof adminLibraryBorrowerTypes)[number];

export const adminLibraryTransactionStatuses = [
  "issued",
  "returned",
  "overdue",
  "lost",
] as const;

export type AdminLibraryTransactionStatus =
  (typeof adminLibraryTransactionStatuses)[number];

export const adminLibrarySearchMaxLength = 120;
export const adminLibraryTextMaxLength = 255;

export interface AdminLibraryBook {
  id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  category: string | null;
  publisher: string | null;
  year_published: number | null;
  total_copies: number;
  available_copies: number;
  location: string | null;
  status: AdminLibraryBookStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminLibraryTransaction {
  id: string;
  book_id: string;
  borrower_id: string;
  borrower_type: AdminLibraryBorrowerType;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
  status: AdminLibraryTransactionStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  book_title: string | null;
  book_author: string | null;
  book_isbn: string | null;
  borrower_name: string | null;
}

export interface AdminLibraryStats {
  total_books: number;
  issued_books: number;
  overdue_books: number;
  total_members: number;
}

export interface AdminLibraryBookFilters {
  category?: string;
  status?: AdminLibraryBookStatus;
  search?: string;
}

export interface AdminLibraryTransactionFilters {
  status?: AdminLibraryTransactionStatus;
  borrower_id?: string;
  borrower_type?: AdminLibraryBorrowerType;
  search?: string;
}

export interface AdminLibraryBookCreatePayload {
  title: string;
  author: string;
  isbn?: string;
  category?: string;
  publisher?: string;
  year_published?: number;
  total_copies?: number;
  available_copies?: number;
  location?: string;
  status?: AdminLibraryBookStatus;
}

export interface AdminLibraryBookUpdatePayload
  extends Partial<AdminLibraryBookCreatePayload> {
  id: string;
}

export interface AdminLibraryIssuePayload {
  book_id: string;
  borrower_id: string;
  borrower_type?: AdminLibraryBorrowerType;
  due_date?: string;
}

export type AdminLibraryBookListResponse =
  AdminLibrarySuccessResponse<AdminLibraryBook[]>;
export type AdminLibraryBookResponse =
  AdminLibrarySuccessResponse<AdminLibraryBook>;
export type AdminLibraryBookDeleteResponse =
  AdminLibrarySuccessResponse<AdminLibraryDeleteResult>;
export type AdminLibraryTransactionListResponse =
  AdminLibrarySuccessResponse<AdminLibraryTransaction[]>;
export type AdminLibraryTransactionResponse =
  AdminLibrarySuccessResponse<AdminLibraryTransaction>;
export type AdminLibraryStatsResponse =
  AdminLibrarySuccessResponse<AdminLibraryStats>;
