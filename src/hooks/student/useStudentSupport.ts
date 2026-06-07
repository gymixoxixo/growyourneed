import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { supportTicketStatuses } from "../../../shared/student-support";
import type {
  StudentSupportTicket,
  StudentSupportTicketCreatePayload,
  StudentSupportTicketEmptyResponse,
  StudentSupportTicketListFilters,
  StudentSupportTicketListResponse,
  StudentSupportTicketResponse,
  StudentSupportTicketUpdatePayload,
  SupportTicketStatus,
} from "../../../shared/student-support";
import apiClient from "../../lib/api-client";

export type {
  StudentSupportCategory,
  StudentSupportPriority,
  StudentSupportTicket,
  StudentSupportTicketCreatePayload,
  StudentSupportTicketEmptyResponse,
  StudentSupportTicketListFilters,
  StudentSupportTicketListResponse,
  StudentSupportTicketResponse,
  StudentSupportTicketUpdatePayload,
  SupportTicketStatus,
} from "../../../shared/student-support";

export const STUDENT_SUPPORT_QUERY_KEY = ["student-support"] as const;

type StudentSupportTicketListCacheUpdater = (
  current: StudentSupportTicketListResponse,
  filters: StudentSupportTicketListFilters,
) => StudentSupportTicketListResponse;

const studentSupportStatusSet: ReadonlySet<string> = new Set(
  supportTicketStatuses,
);

function isSupportTicketStatus(value: unknown): value is SupportTicketStatus {
  return typeof value === "string" && studentSupportStatusSet.has(value);
}

function isStudentSupportFilterRecord(
  value: unknown,
): value is Partial<Record<keyof StudentSupportTicketListFilters, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStudentSupportTicketListFilters(
  value: unknown,
): value is StudentSupportTicketListFilters {
  if (!isStudentSupportFilterRecord(value)) {
    return false;
  }

  const { status, page, limit } = value;
  return (
    (status === undefined || isSupportTicketStatus(status)) &&
    (page === undefined || typeof page === "number") &&
    (limit === undefined || typeof limit === "number")
  );
}

function normalizeStudentSupportFilters(
  filters?: StudentSupportTicketListFilters,
): StudentSupportTicketListFilters {
  return {
    status: filters?.status,
    page: filters?.page,
    limit: filters?.limit,
  };
}

function studentSupportTicketsQueryKey(
  filters: StudentSupportTicketListFilters,
) {
  return [...STUDENT_SUPPORT_QUERY_KEY, "tickets", filters] as const;
}

function studentSupportTicketDetailQueryKey(ticketId: string | null) {
  return [...STUDENT_SUPPORT_QUERY_KEY, "tickets", "detail", ticketId] as const;
}

function isStudentSupportTicketsQueryKey(
  queryKey: QueryKey,
): queryKey is ReturnType<typeof studentSupportTicketsQueryKey> {
  return (
    queryKey.length === 3 &&
    queryKey[0] === STUDENT_SUPPORT_QUERY_KEY[0] &&
    queryKey[1] === "tickets" &&
    isStudentSupportTicketListFilters(queryKey[2])
  );
}

function compareStudentSupportTickets(
  left: StudentSupportTicket,
  right: StudentSupportTicket,
) {
  const createdAtComparison = right.created_at.localeCompare(left.created_at);
  return createdAtComparison === 0
    ? right.id.localeCompare(left.id)
    : createdAtComparison;
}

function getStudentSupportTotalPages(total: number, limit: number) {
  if (total <= 0) {
    return 0;
  }
  return Math.ceil(total / Math.max(1, limit));
}

function studentSupportPaginationWithTotal(
  current: StudentSupportTicketListResponse,
  total: number,
) {
  const nextTotal = Math.max(0, total);
  return {
    ...current.pagination,
    total: nextTotal,
    totalPages: getStudentSupportTotalPages(
      nextTotal,
      current.pagination.limit,
    ),
  };
}

function limitStudentSupportTicketsToPage(
  tickets: StudentSupportTicket[],
  limit: number,
) {
  return [...tickets]
    .sort(compareStudentSupportTickets)
    .slice(0, Math.max(0, limit));
}

export function studentSupportTicketMatchesFilters(
  ticket: StudentSupportTicket,
  filters: StudentSupportTicketListFilters,
) {
  return filters.status === undefined || ticket.status === filters.status;
}

export function addStudentSupportTicketToResponse(
  current: StudentSupportTicketListResponse,
  ticket: StudentSupportTicket,
  filters: StudentSupportTicketListFilters,
): StudentSupportTicketListResponse {
  if (!studentSupportTicketMatchesFilters(ticket, filters)) {
    return current;
  }

  const isAlreadyCached = current.data.some(
    (currentTicket) => currentTicket.id === ticket.id,
  );
  const nextTotal = isAlreadyCached
    ? current.pagination.total
    : current.pagination.total + 1;
  const shouldShowOnCurrentPage = isAlreadyCached || current.pagination.page <= 1;
  const nextData = shouldShowOnCurrentPage
    ? limitStudentSupportTicketsToPage(
        [
          ticket,
          ...current.data.filter(
            (currentTicket) => currentTicket.id !== ticket.id,
          ),
        ],
        current.pagination.limit,
      )
    : current.data;

  return {
    ...current,
    data: nextData,
    pagination: studentSupportPaginationWithTotal(current, nextTotal),
  };
}

export function updateStudentSupportTicketInResponse(
  current: StudentSupportTicketListResponse,
  ticket: StudentSupportTicket,
  filters: StudentSupportTicketListFilters,
): StudentSupportTicketListResponse {
  const cachedIndex = current.data.findIndex(
    (currentTicket) => currentTicket.id === ticket.id,
  );

  if (cachedIndex === -1) {
    return current;
  }

  if (!studentSupportTicketMatchesFilters(ticket, filters)) {
    const nextData = current.data.filter(
      (currentTicket) => currentTicket.id !== ticket.id,
    );
    return {
      ...current,
      data: nextData,
      pagination: studentSupportPaginationWithTotal(
        current,
        current.pagination.total - 1,
      ),
    };
  }

  return {
    ...current,
    data: limitStudentSupportTicketsToPage(
      [
        ticket,
        ...current.data.filter(
          (currentTicket) => currentTicket.id !== ticket.id,
        ),
      ],
      current.pagination.limit,
    ),
  };
}

export function removeStudentSupportTicketFromResponse(
  current: StudentSupportTicketListResponse,
  ticketId: string,
): StudentSupportTicketListResponse {
  const nextData = current.data.filter((ticket) => ticket.id !== ticketId);

  if (nextData.length === current.data.length) {
    return current;
  }

  return {
    ...current,
    data: nextData,
    pagination: studentSupportPaginationWithTotal(
      current,
      current.pagination.total - 1,
    ),
  };
}

export function updateStudentSupportTicketListCaches(
  queryClient: QueryClient,
  updater: StudentSupportTicketListCacheUpdater,
) {
  queryClient
    .getQueriesData<StudentSupportTicketListResponse>({
      queryKey: [...STUDENT_SUPPORT_QUERY_KEY, "tickets"],
    })
    .forEach(([queryKey]) => {
      if (!isStudentSupportTicketsQueryKey(queryKey)) {
        return;
      }

      const filters = queryKey[2];
      queryClient.setQueryData<StudentSupportTicketListResponse>(
        queryKey,
        (current) => (current ? updater(current, filters) : current),
      );
    });
}

export function useStudentSupportTickets(
  filters?: StudentSupportTicketListFilters,
) {
  const normalizedFilters = normalizeStudentSupportFilters(filters);

  return useQuery<StudentSupportTicketListResponse>({
    queryKey: studentSupportTicketsQueryKey(normalizedFilters),
    queryFn: async () => {
      const { data } = await apiClient.get<StudentSupportTicketListResponse>(
        "/student/support/tickets",
        { params: normalizedFilters },
      );
      return data;
    },
  });
}

export function useStudentSupportTicket(ticketId: string | null) {
  return useQuery<StudentSupportTicket>({
    queryKey: studentSupportTicketDetailQueryKey(ticketId),
    queryFn: async () => {
      if (!ticketId) {
        throw new Error("Support ticket ID is required.");
      }

      const { data } = await apiClient.get<StudentSupportTicketResponse>(
        `/student/support/tickets/${ticketId}`,
      );
      return data.data;
    },
    enabled: Boolean(ticketId),
  });
}

export function useCreateStudentSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    StudentSupportTicket,
    Error,
    StudentSupportTicketCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<StudentSupportTicketResponse>(
        "/student/support/tickets",
        payload,
      );
      return data.data;
    },
    onSuccess: (ticket) => {
      updateStudentSupportTicketListCaches(queryClient, (current, filters) =>
        addStudentSupportTicketToResponse(current, ticket, filters),
      );
      queryClient.invalidateQueries({
        queryKey: [...STUDENT_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.setQueryData(
        studentSupportTicketDetailQueryKey(ticket.id),
        ticket,
      );
    },
  });
}

export function useUpdateStudentSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<
    StudentSupportTicket,
    Error,
    StudentSupportTicketUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.patch<StudentSupportTicketResponse>(
        `/student/support/tickets/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (ticket) => {
      updateStudentSupportTicketListCaches(queryClient, (current, filters) =>
        updateStudentSupportTicketInResponse(current, ticket, filters),
      );
      queryClient.invalidateQueries({
        queryKey: [...STUDENT_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.setQueryData(
        studentSupportTicketDetailQueryKey(ticket.id),
        ticket,
      );
    },
  });
}

export function useDeleteStudentSupportTicket() {
  const queryClient = useQueryClient();

  return useMutation<StudentSupportTicketEmptyResponse, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<StudentSupportTicketEmptyResponse>(
        `/student/support/tickets/${id}`,
      );
      return data;
    },
    onSuccess: (_data, id) => {
      updateStudentSupportTicketListCaches(queryClient, (current) =>
        removeStudentSupportTicketFromResponse(current, id),
      );
      queryClient.invalidateQueries({
        queryKey: [...STUDENT_SUPPORT_QUERY_KEY, "tickets"],
      });
      queryClient.removeQueries({
        queryKey: studentSupportTicketDetailQueryKey(id),
      });
    },
  });
}
