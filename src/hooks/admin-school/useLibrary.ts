import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface LibraryBook {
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
  created_at: string;
  updated_at: string;
}

export interface LibraryTransaction {
  id: string;
  book_id: string;
  borrower_id: string;
  borrower_type: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  fine_amount: number;
  status: string;
  book_title?: string;
  book_author?: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface LibraryStats {
  total_books: number;
  issued_books: number;
  overdue_books: number;
  total_members: number;
}

export interface CreateBookPayload {
  title: string;
  author: string;
  isbn?: string;
  category?: string;
  publisher?: string;
  year_published?: number;
  total_copies?: number;
  location?: string;
}

export interface IssueBookPayload {
  book_id: string;
  borrower_id: string;
  borrower_type?: string;
  due_date?: string;
}

export function useLibraryBooks(filters?: { category?: string; status?: string; search?: string }) {
  return useQuery({
    queryKey: ['library-books', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.category) params.set('category', filters.category);
      if (filters?.status) params.set('status', filters.status);
      if (filters?.search) params.set('search', filters.search);
      const q = params.toString();
      const { data } = await apiClient.get(`/library/books${q ? `?${q}` : ''}`);
      return data.data as LibraryBook[];
    },
  });
}

export function useCreateBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBookPayload) => {
      const { data } = await apiClient.post('/library/books', payload);
      return data.data as LibraryBook;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['library-books'] }),
  });
}

export function useUpdateBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateBookPayload & { available_copies: number; status: string }>) => {
      const { data } = await apiClient.put(`/library/books/${id}`, payload);
      return data.data as LibraryBook;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['library-books'] }),
  });
}

export function useDeleteBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/library/books/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['library-books'] }),
  });
}

export function useLibraryTransactions(filters?: { status?: string; borrower_id?: string }) {
  return useQuery({
    queryKey: ['library-transactions', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.borrower_id) params.set('borrower_id', filters.borrower_id);
      const q = params.toString();
      const { data } = await apiClient.get(`/library/transactions${q ? `?${q}` : ''}`);
      return data.data as LibraryTransaction[];
    },
  });
}

export function useIssueBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: IssueBookPayload) => {
      const { data } = await apiClient.post('/library/transactions/issue', payload);
      return data.data as LibraryTransaction;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['library-transactions'] });
      qc.invalidateQueries({ queryKey: ['library-books'] });
      qc.invalidateQueries({ queryKey: ['library-stats'] });
    },
  });
}

export function useReturnBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (transactionId: string) => {
      const { data } = await apiClient.put(`/library/transactions/${transactionId}/return`);
      return data.data as LibraryTransaction;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['library-transactions'] });
      qc.invalidateQueries({ queryKey: ['library-books'] });
      qc.invalidateQueries({ queryKey: ['library-stats'] });
    },
  });
}

export function useLibraryStats() {
  return useQuery({
    queryKey: ['library-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/library/stats');
      return data.data as LibraryStats;
    },
  });
}
