import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminLibraryBook,
  AdminLibraryBookCreatePayload,
  AdminLibraryBookDeleteResponse,
  AdminLibraryBookFilters,
  AdminLibraryBookListResponse,
  AdminLibraryBookResponse,
  AdminLibraryBookStatus,
  AdminLibraryBookUpdatePayload,
  AdminLibraryBorrowerType,
  AdminLibraryIssuePayload,
  AdminLibraryStats,
  AdminLibraryStatsResponse,
  AdminLibraryTransaction,
  AdminLibraryTransactionFilters,
  AdminLibraryTransactionListResponse,
  AdminLibraryTransactionResponse,
  AdminLibraryTransactionStatus,
} from "../../../shared/admin-library";
import apiClient from "../../lib/api-client";

const LIBRARY_BOOKS_QUERY_KEY = ["library-books"] as const;
const LIBRARY_TRANSACTIONS_QUERY_KEY = ["library-transactions"] as const;
const LIBRARY_STATS_QUERY_KEY = ["library-stats"] as const;

export type LibraryBook = AdminLibraryBook;
export type LibraryBookStatus = AdminLibraryBookStatus;
export type LibraryTransaction = AdminLibraryTransaction;
export type LibraryTransactionStatus = AdminLibraryTransactionStatus;
export type LibraryBorrowerType = AdminLibraryBorrowerType;
export type LibraryStats = AdminLibraryStats;
export type CreateBookPayload = AdminLibraryBookCreatePayload;
export type UpdateBookPayload = AdminLibraryBookUpdatePayload;
export type IssueBookPayload = AdminLibraryIssuePayload;

function bookFiltersKey(filters?: AdminLibraryBookFilters) {
  return {
    category: filters?.category ?? null,
    status: filters?.status ?? null,
    search: filters?.search ?? null,
  };
}

function transactionFiltersKey(filters?: AdminLibraryTransactionFilters) {
  return {
    status: filters?.status ?? null,
    borrower_id: filters?.borrower_id ?? null,
    borrower_type: filters?.borrower_type ?? null,
    search: filters?.search ?? null,
  };
}

function invalidateLibraryQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: LIBRARY_BOOKS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: LIBRARY_TRANSACTIONS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: LIBRARY_STATS_QUERY_KEY });
}

export function useLibraryBooks(filters?: AdminLibraryBookFilters) {
  return useQuery<AdminLibraryBook[]>({
    queryKey: [...LIBRARY_BOOKS_QUERY_KEY, bookFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminLibraryBookListResponse>(
        "/library/books",
        {
          params: {
            category: filters?.category || undefined,
            status: filters?.status || undefined,
            search: filters?.search || undefined,
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateBook() {
  const queryClient = useQueryClient();
  return useMutation<AdminLibraryBook, Error, AdminLibraryBookCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminLibraryBookResponse>(
        "/library/books",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useUpdateBook() {
  const queryClient = useQueryClient();
  return useMutation<AdminLibraryBook, Error, AdminLibraryBookUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminLibraryBookResponse>(
        `/library/books/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useDeleteBook() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminLibraryBookDeleteResponse>(
        `/library/books/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useLibraryTransactions(
  filters?: AdminLibraryTransactionFilters,
) {
  return useQuery<AdminLibraryTransaction[]>({
    queryKey: [
      ...LIBRARY_TRANSACTIONS_QUERY_KEY,
      transactionFiltersKey(filters),
    ],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminLibraryTransactionListResponse>(
          "/library/transactions",
          {
            params: {
              status: filters?.status || undefined,
              borrower_id: filters?.borrower_id || undefined,
              borrower_type: filters?.borrower_type || undefined,
              search: filters?.search || undefined,
            },
          },
        );
      return data.data;
    },
  });
}

export function useIssueBook() {
  const queryClient = useQueryClient();
  return useMutation<AdminLibraryTransaction, Error, AdminLibraryIssuePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminLibraryTransactionResponse>(
        "/library/transactions/issue",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useReturnBook() {
  const queryClient = useQueryClient();
  return useMutation<AdminLibraryTransaction, Error, string>({
    mutationFn: async (transactionId) => {
      const { data } = await apiClient.put<AdminLibraryTransactionResponse>(
        `/library/transactions/${transactionId}/return`,
      );
      return data.data;
    },
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useLibraryStats() {
  return useQuery<AdminLibraryStats>({
    queryKey: LIBRARY_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminLibraryStatsResponse>("/library/stats");
      return data.data;
    },
  });
}
