import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminEventBaseFilters,
  AdminEventCreatePayload,
  AdminEventDeleteResult,
  AdminEventDeleteResponse,
  AdminEventFilters,
  AdminEventListResponse,
  AdminEventResponse,
  AdminEventUpdatePayload,
  AdminSchoolEvent,
} from "../../../shared/admin-events";
import apiClient from "../../lib/api-client";

export type SchoolEvent = AdminSchoolEvent;
export type CreateEventPayload = AdminEventCreatePayload;
export type UpdateEventPayload = AdminEventUpdatePayload & { id: string };

export const ADMIN_EVENTS_QUERY_KEY = ["admin-events"] as const;
export const ADMIN_UPCOMING_EVENTS_QUERY_KEY = [
  "admin-events",
  "upcoming",
] as const;

function eventFiltersKey(filters?: AdminEventFilters) {
  return {
    event_type: filters?.event_type ?? null,
    month: filters?.month ?? null,
    year: filters?.year ?? null,
    is_holiday: filters?.is_holiday ?? null,
  };
}

function buildEventParams(
  filters?: AdminEventFilters,
): AdminEventFilters | undefined {
  const baseParams: AdminEventBaseFilters = {};

  if (filters?.event_type) {
    baseParams.event_type = filters.event_type;
  }
  if (filters?.is_holiday !== undefined) {
    baseParams.is_holiday = filters.is_holiday;
  }

  if (filters?.month !== undefined) {
    return {
      ...baseParams,
      month: filters.month,
      year: filters.year,
    };
  }

  if (filters?.year !== undefined) {
    return {
      ...baseParams,
      year: filters.year,
    };
  }

  return Object.keys(baseParams).length > 0 ? baseParams : undefined;
}

export function useEvents(
  filters?: AdminEventFilters,
): UseQueryResult<SchoolEvent[], Error> {
  return useQuery<SchoolEvent[], Error>({
    queryKey: [...ADMIN_EVENTS_QUERY_KEY, eventFiltersKey(filters)],
    queryFn: async () => {
      const params = buildEventParams(filters);
      const { data } = await apiClient.get<AdminEventListResponse>("/events", {
        params,
      });
      return data.data;
    },
  });
}

export function useUpcomingEvents(): UseQueryResult<SchoolEvent[], Error> {
  return useQuery<SchoolEvent[], Error>({
    queryKey: ADMIN_UPCOMING_EVENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminEventListResponse>("/events/upcoming/list");
      return data.data;
    },
  });
}

export function useCreateEvent(): UseMutationResult<
  SchoolEvent,
  Error,
  CreateEventPayload
> {
  const qc = useQueryClient();
  return useMutation<SchoolEvent, Error, CreateEventPayload>({
    mutationFn: async (payload: CreateEventPayload) => {
      const { data } = await apiClient.post<AdminEventResponse>(
        "/events",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ADMIN_EVENTS_QUERY_KEY });
    },
  });
}

export function useUpdateEvent(): UseMutationResult<
  SchoolEvent,
  Error,
  UpdateEventPayload
> {
  const qc = useQueryClient();
  return useMutation<SchoolEvent, Error, UpdateEventPayload>({
    mutationFn: async ({ id, ...payload }: UpdateEventPayload) => {
      const { data } = await apiClient.put<AdminEventResponse>(
        `/events/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ADMIN_EVENTS_QUERY_KEY });
    },
  });
}

export function useDeleteEvent(): UseMutationResult<
  AdminEventDeleteResult,
  Error,
  string
> {
  const qc = useQueryClient();
  return useMutation<AdminEventDeleteResult, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminEventDeleteResponse>(
        `/events/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ADMIN_EVENTS_QUERY_KEY });
    },
  });
}
