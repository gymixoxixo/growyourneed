export const studentLibraryBookStatuses = [
  "available",
  "low-stock",
  "unavailable",
] as const;

export type StudentLibraryBookStatus =
  (typeof studentLibraryBookStatuses)[number];

export const studentLibraryTransactionStatuses = [
  "issued",
  "returned",
  "overdue",
  "lost",
] as const;

export type StudentLibraryTransactionStatus =
  (typeof studentLibraryTransactionStatuses)[number];

export interface StudentLibraryBookFilters {
  search?: string;
  category?: string;
  status?: StudentLibraryBookStatus;
}

export interface StudentLibraryBook {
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
  status: StudentLibraryBookStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentLibraryTransaction {
  id: string;
  book_id: string;
  borrower_id: string;
  borrower_type: "student";
  issue_date: string | null;
  due_date: string | null;
  return_date: string | null;
  fine_amount: number | null;
  status: StudentLibraryTransactionStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  book_title: string;
  book_author: string | null;
  book_isbn: string | null;
}

export interface StudentLibraryBookListResponse {
  status: "success";
  data: StudentLibraryBook[];
}

export interface StudentLibraryTransactionListResponse {
  status: "success";
  data: StudentLibraryTransaction[];
}
