import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  CreateIndividualSupportTicketPayload,
  IndividualSupportTicket,
  IndividualSupportTicketListFilters,
  IndividualSupportTicketListResponse,
  SupportTicketStatus,
  UpdateIndividualSupportTicketPayload,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualSupportCaches } from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

interface IndividualDeleteResponse {
  status: "success";
  data: null;
}

function buildSupportTicketQuery(filters?: IndividualSupportTicketListFilters) {
  const params = new URLSearchParams();

  if (filters?.status) {
    params.set("status", filters.status);
  }

  if (filters?.page) {
    params.set("page", String(filters.page));
  }

  if (filters?.limit) {
    params.set("limit", String(filters.limit));
  }

  const query = params.toString();
  return `/support/tickets${query ? `?${query}` : ""}`;
}

export function useIndividualSupportTickets(
  filters?: IndividualSupportTicketListFilters,
) {
  return useQuery<IndividualSupportTicketListResponse>({
    queryKey: individualQueryKeys.supportTickets(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualSupportTicketListResponse>(
        buildSupportTicketQuery(filters),
      );
      if (!Array.isArray(data.data) || !data.pagination) {
        throw new Error("Support ticket list response was incomplete.");
      }
      return data;
    },
  });
}

export function useIndividualSupportTicket(ticketId: string | null) {
  return useQuery<IndividualSupportTicket>({
    queryKey: individualQueryKeys.supportTicket(ticketId),
    queryFn: async () => {
      if (!ticketId) {
        throw new Error("Support ticket id is required.");
      }

      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualSupportTicket>
      >(`/support/tickets/${ticketId}`);
      return data.data;
    },
    enabled: Boolean(ticketId),
  });
}

export function useCreateIndividualSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    IndividualSupportTicket,
    ApiError,
    CreateIndividualSupportTicketPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualSupportTicket>
      >("/support/tickets", payload);
      return data.data;
    },
    onSuccess: (ticket) => {
      invalidateIndividualSupportCaches(queryClient, ticket.id);
      toast.success("Support ticket submitted");
    },
    onError: (error: ApiError) => {
      toast.error(
        error.response?.data?.message ?? "Failed to submit support ticket",
      );
    },
  });
}

export function useUpdateIndividualSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    IndividualSupportTicket,
    ApiError,
    UpdateIndividualSupportTicketPayload
  >({
    mutationFn: async ({ id, ...patch }) => {
      const { data } = await apiClient.patch<
        IndividualApiResponse<IndividualSupportTicket>
      >(`/support/tickets/${id}`, patch);
      return data.data;
    },
    onSuccess: (ticket) => {
      invalidateIndividualSupportCaches(queryClient, ticket.id);
      toast.success("Ticket updated");
    },
    onError: (error: ApiError) => {
      toast.error(
        error.response?.data?.message ?? "Failed to update ticket",
      );
    },
  });
}

export function useUpdateIndividualSupportTicketStatus() {
  return useUpdateIndividualSupportTicket();
}

export function useDeleteIndividualSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<IndividualDeleteResponse, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<IndividualDeleteResponse>(
        `/support/tickets/${id}`,
      );
      return data;
    },
    onSuccess: (_data, id) => {
      invalidateIndividualSupportCaches(queryClient, id);
      queryClient.removeQueries({
        queryKey: individualQueryKeys.supportTicket(id),
      });
      toast.success("Ticket deleted");
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message ?? "Failed to delete ticket");
    },
  });
}

export type { SupportTicketStatus };
