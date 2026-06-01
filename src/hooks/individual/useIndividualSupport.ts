import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualSupportCategory,
  IndividualSupportPriority,
  IndividualSupportTicket,
  SupportTicketStatus,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface TicketPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateIndividualSupportTicketPayload {
  subject: string;
  category: IndividualSupportCategory;
  priority: IndividualSupportPriority;
  message: string;
}

export function useIndividualSupportTickets(filters?: {
  status?: SupportTicketStatus;
  page?: number;
}) {
  return useQuery({
    queryKey: individualQueryKeys.supportTickets(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.page) params.set("page", String(filters.page));
      const query = params.toString();
      const { data } = await apiClient.get(
        `/support/tickets${query ? `?${query}` : ""}`,
      );
      return data as {
        status: string;
        data: IndividualSupportTicket[];
        pagination: TicketPagination;
      };
    },
  });
}

export function useCreateIndividualSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateIndividualSupportTicketPayload) => {
      const { data } = await apiClient.post("/support/tickets", payload);
      return data.data as IndividualSupportTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["individual", "support", "tickets"],
      });
    },
  });
}

export function useUpdateIndividualSupportTicketStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: SupportTicketStatus;
    }) => {
      const { data } = await apiClient.patch(`/support/tickets/${id}`, {
        status,
      });
      return data.data as IndividualSupportTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["individual", "support", "tickets"],
      });
    },
  });
}

export function useDeleteIndividualSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/support/tickets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["individual", "support", "tickets"],
      });
    },
  });
}
