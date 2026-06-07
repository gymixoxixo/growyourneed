import { useQuery } from "@tanstack/react-query";
import type {
  StudentLibraryBook,
  StudentLibraryBookFilters,
  StudentLibraryBookListResponse,
  StudentLibraryBookStatus,
  StudentLibraryTransaction,
  StudentLibraryTransactionListResponse,
  StudentLibraryTransactionStatus,
} from "../../../shared/student-library";
import apiClient from "../../lib/api-client";

export type {
  StudentLibraryBook,
  StudentLibraryBookFilters,
  StudentLibraryBookListResponse,
  StudentLibraryBookStatus,
  StudentLibraryTransaction,
  StudentLibraryTransactionListResponse,
  StudentLibraryTransactionStatus,
};

export type LibraryBook = StudentLibraryBook;
export type LibraryBookFilters = StudentLibraryBookFilters;
export type LibraryBookStatus = StudentLibraryBookStatus;
export type LibraryTransaction = StudentLibraryTransaction;
export type LibraryTransactionStatus = StudentLibraryTransactionStatus;

export const STUDENT_LIBRARY_QUERY_KEY = ["student-library"] as const;

function normalizeBookFilters(
  filters?: string | LibraryBookFilters,
): LibraryBookFilters {
  if (typeof filters === "string") {
    const search = filters.trim();
    return search ? { search } : {};
  }

  return {
    search: filters?.search?.trim() || undefined,
    category: filters?.category?.trim() || undefined,
    status: filters?.status,
  };
}

export function useLibraryBooks(filters?: string | LibraryBookFilters) {
  const normalizedFilters = normalizeBookFilters(filters);

  return useQuery<LibraryBook[]>({
    queryKey: [...STUDENT_LIBRARY_QUERY_KEY, "books", normalizedFilters],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentLibraryBookListResponse>(
        "/student/library/books",
        {
          params:
            Object.keys(normalizedFilters).length > 0
              ? normalizedFilters
              : undefined,
        },
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useLibraryTransactions() {
  return useQuery<LibraryTransaction[]>({
    queryKey: [...STUDENT_LIBRARY_QUERY_KEY, "transactions"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentLibraryTransactionListResponse>(
          "/student/library/transactions",
        );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
