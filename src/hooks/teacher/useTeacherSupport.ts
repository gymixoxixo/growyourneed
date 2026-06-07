import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherSupportTicket,
  TeacherSupportTicketCreatePayload,
  TeacherSupportTicketEmptyResponse,
  TeacherSupportTicketListFilters,
  TeacherSupportTicketListResponse,
  TeacherSupportTicketResponse,
  TeacherSupportTicketUpdatePayload,
} from "../../../shared/teacher-support";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

export type {
  TeacherSupportCategory,
  TeacherSupportPriority,
  TeacherSupportTicket,
  TeacherSupportTicketCreatePayload,
  TeacherSupportTicketEmptyResponse,
  TeacherSupportTicketListFilters,
  TeacherSupportTicketListResponse,
  TeacherSupportTicketResponse,
  TeacherSupportTicketUpdatePayload,
  SupportTicketStatus,
} from "../../../shared/teacher-support";

export const TEACHER_SUPPORT_QUERY_KEY = ["teacher-support"] as const;

function normalizeTeacherSupportFilters(
  filters?: TeacherSupportTicketListFilters,
): TeacherSupportTicketListFilters {
  return {
    status: filters?.status,
    page: filters?.page,
    limit: filters?.limit,
  };
}

export function useTeacherSupportTickets(
  filters?: TeacherSupportTicketListFilters,
) {
  const normalizedFilters = normalizeTeacherSupportFilters(filters);

  return useQuery<TeacherSupportTicketListResponse>({
    queryKey: [...TEACHER_SUPPORT_QUERY_KEY, "tickets", normalizedFilters],
    queryFn: async () => {
      const { data } = await apiClient.get<TeacherSupportTicketListResponse>(
        "/support/tickets",
        { params: normalizedFilters },
      );
      return data;
    },
  });
}

export function useTeacherSupportTicket(ticketId: string | null) {
  return useQuery<TeacherSupportTicket>({
    queryKey: [...TEACHER_SUPPORT_QUERY_KEY, "tickets", "detail", ticketId],
    queryFn: async () => {
      if (!ticketId) {
        throw new Error("Support ticket ID is required.");
      }

      const { data } = await apiClient.get<TeacherSupportTicketResponse>(
        `/support/tickets/${ticketId}`,
      );
      return data.data;
    },
    enabled: Boolean(ticketId),
  });
}

export function useCreateTeacherSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherSupportTicket,
    ApiError,
    TeacherSupportTicketCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<TeacherSupportTicketResponse>(
        "/support/tickets",
        payload,
      );
      return data.data;
    },
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({
        queryKey: [...TEACHER_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.setQueryData(
        [...TEACHER_SUPPORT_QUERY_KEY, "tickets", "detail", ticket.id],
        ticket,
      );
    },
  });
}

export function useUpdateTeacherSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherSupportTicket,
    ApiError,
    TeacherSupportTicketUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.patch<TeacherSupportTicketResponse>(
        `/support/tickets/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({
        queryKey: [...TEACHER_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.setQueryData(
        [...TEACHER_SUPPORT_QUERY_KEY, "tickets", "detail", ticket.id],
        ticket,
      );
    },
  });
}

export function useDeleteTeacherSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<TeacherSupportTicketEmptyResponse, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<TeacherSupportTicketEmptyResponse>(
        `/support/tickets/${id}`,
      );
      return data;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: [...TEACHER_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.removeQueries({
        queryKey: [...TEACHER_SUPPORT_QUERY_KEY, "tickets", "detail", id],
      });
    },
  });
}
