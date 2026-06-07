import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentSupportTicket,
  ParentSupportTicketCreatePayload,
  ParentSupportTicketEmptyResponse,
  ParentSupportTicketListFilters,
  ParentSupportTicketListResponse,
  ParentSupportTicketResponse,
  ParentSupportTicketUpdatePayload,
} from "../../../shared/parent-support";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

export type {
  ParentSupportCategory,
  ParentSupportPriority,
  ParentSupportTicket,
  ParentSupportTicketCreatePayload,
  ParentSupportTicketEmptyResponse,
  ParentSupportTicketListFilters,
  ParentSupportTicketListResponse,
  ParentSupportTicketResponse,
  ParentSupportTicketUpdatePayload,
  SupportTicketStatus,
} from "../../../shared/parent-support";

export const PARENT_SUPPORT_QUERY_KEY = ["parent-support"] as const;

function normalizeParentSupportFilters(
  filters?: ParentSupportTicketListFilters,
): ParentSupportTicketListFilters {
  return {
    status: filters?.status,
    page: filters?.page,
    limit: filters?.limit,
  };
}

export function useParentSupportTickets(
  filters?: ParentSupportTicketListFilters,
) {
  const normalizedFilters = normalizeParentSupportFilters(filters);

  return useQuery<ParentSupportTicketListResponse>({
    queryKey: [...PARENT_SUPPORT_QUERY_KEY, "tickets", normalizedFilters],
    queryFn: async () => {
      const { data } = await apiClient.get<ParentSupportTicketListResponse>(
        "/support/tickets",
        { params: normalizedFilters },
      );
      return data;
    },
  });
}

export function useParentSupportTicket(ticketId: string | null) {
  return useQuery<ParentSupportTicket>({
    queryKey: [...PARENT_SUPPORT_QUERY_KEY, "tickets", "detail", ticketId],
    queryFn: async () => {
      if (!ticketId) {
        throw new Error("Support ticket ID is required.");
      }

      const { data } = await apiClient.get<ParentSupportTicketResponse>(
        `/support/tickets/${ticketId}`,
      );
      return data.data;
    },
    enabled: Boolean(ticketId),
  });
}

export function useCreateParentSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentSupportTicket,
    ApiError,
    ParentSupportTicketCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<ParentSupportTicketResponse>(
        "/support/tickets",
        payload,
      );
      return data.data;
    },
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({
        queryKey: [...PARENT_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.setQueryData(
        [...PARENT_SUPPORT_QUERY_KEY, "tickets", "detail", ticket.id],
        ticket,
      );
    },
  });
}

export function useUpdateParentSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentSupportTicket,
    ApiError,
    ParentSupportTicketUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.patch<ParentSupportTicketResponse>(
        `/support/tickets/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({
        queryKey: [...PARENT_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.setQueryData(
        [...PARENT_SUPPORT_QUERY_KEY, "tickets", "detail", ticket.id],
        ticket,
      );
    },
  });
}

export function useDeleteParentSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<ParentSupportTicketEmptyResponse, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<ParentSupportTicketEmptyResponse>(
        `/support/tickets/${id}`,
      );
      return data;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: [...PARENT_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.removeQueries({
        queryKey: [...PARENT_SUPPORT_QUERY_KEY, "tickets", "detail", id],
      });
    },
  });
}
