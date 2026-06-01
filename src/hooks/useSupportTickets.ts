import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../lib/api-client";

export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: string;
  message: string;
  status: "open" | "in-progress" | "resolved" | "closed";
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_email?: string;
  user_role?: string;
}

interface TicketPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateTicketPayload {
  subject: string;
  category?: string;
  priority?: string;
  message: string;
}

export function useSupportTickets(filters?: {
  status?: string;
  page?: number;
}) {
  return useQuery({
    queryKey: ["support-tickets", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.page) params.set("page", String(filters.page));
      const q = params.toString();
      const { data } = await apiClient.get(
        `/support/tickets${q ? `?${q}` : ""}`,
      );
      return data as {
        status: string;
        data: SupportTicket[];
        pagination: TicketPagination;
      };
    },
  });
}

export function useCreateSupportTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTicketPayload) => {
      const { data } = await apiClient.post("/support/tickets", payload);
      return data.data as SupportTicket;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["support-tickets"] }),
  });
}

export function useDeleteSupportTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/support/tickets/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["support-tickets"] }),
  });
}

export function useUpdateTicketStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data } = await apiClient.patch(`/support/tickets/${id}`, {
        status,
      });
      return data.data as SupportTicket;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["support-tickets"] }),
  });
}
