import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface LibraryBook {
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
  status: string;
  school_id: string;
  created_at: string;
}

export interface LibraryTransaction {
  id: string;
  book_id: string;
  borrower_id: string;
  borrower_type: string;
  issue_date: string | null;
  due_date: string | null;
  return_date: string | null;
  fine_amount: number | null;
  status: string;
  school_id: string;
  created_at: string;
}

export function useLibraryBooks(search?: string) {
  return useQuery<LibraryBook[]>({
    queryKey: ["library-books", search],
    queryFn: async () => {
      const params = search ? `?search=${encodeURIComponent(search)}` : "";
      const { data } = await apiClient.get(`/library/books${params}`);
      return data.data as LibraryBook[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useLibraryTransactions() {
  return useQuery<LibraryTransaction[]>({
    queryKey: ["library-transactions"],
    queryFn: async () => {
      const { data } = await apiClient.get("/library/transactions");
      return data.data as LibraryTransaction[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
