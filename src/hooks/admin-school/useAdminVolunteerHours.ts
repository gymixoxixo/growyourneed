import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminServiceHour,
  AdminServiceHourCreatePayload,
  AdminServiceHourDeleteResponse,
  AdminServiceHourFilters,
  AdminServiceHourLeaderboardEntry,
  AdminServiceHourLeaderboardResponse,
  AdminServiceHourListResponse,
  AdminServiceHourResponse,
  AdminServiceHourUserType,
} from "../../../shared/admin-volunteer-hours";
import apiClient from "../../lib/api-client";

export type ServiceHour = AdminServiceHour;
export type LeaderboardEntry = AdminServiceHourLeaderboardEntry;
export type ServiceHourFilters = AdminServiceHourFilters;
export type ServiceHourUserType = AdminServiceHourUserType;
export type CreateServiceHourPayload = AdminServiceHourCreatePayload;

const VOLUNTEER_HOURS_QUERY_KEY = ["volunteer-hours"] as const;
const VOLUNTEER_LEADERBOARD_QUERY_KEY = ["volunteer-leaderboard"] as const;

function volunteerHoursKey(filters?: AdminServiceHourFilters) {
  return [
    ...VOLUNTEER_HOURS_QUERY_KEY,
    {
      user_type: filters?.user_type ?? "",
      user_id: filters?.user_id ?? "",
      verified:
        filters?.verified === undefined ? "" : filters.verified ? "true" : "false",
    },
  ] as const;
}

function invalidateVolunteerHours(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: VOLUNTEER_HOURS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: VOLUNTEER_LEADERBOARD_QUERY_KEY });
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useVolunteerHours(filters?: AdminServiceHourFilters) {
  return useQuery<AdminServiceHour[], Error>({
    queryKey: volunteerHoursKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminServiceHourListResponse>(
        "/admin/volunteer-hours",
        {
          params: {
            user_type: filters?.user_type,
            user_id: textParam(filters?.user_id),
            verified:
              filters?.verified === undefined ? undefined : String(filters.verified),
          },
        },
      );
      return data.data;
    },
  });
}

export function useVolunteerLeaderboard() {
  return useQuery<AdminServiceHourLeaderboardEntry[], Error>({
    queryKey: VOLUNTEER_LEADERBOARD_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminServiceHourLeaderboardResponse>(
        "/admin/volunteer-hours/leaderboard",
      );
      return data.data;
    },
  });
}

export function useCreateServiceHour() {
  const queryClient = useQueryClient();
  return useMutation<AdminServiceHour, Error, AdminServiceHourCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminServiceHourResponse>(
        "/admin/volunteer-hours",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateVolunteerHours(queryClient),
  });
}

export function useVerifyServiceHour() {
  const queryClient = useQueryClient();
  return useMutation<AdminServiceHour, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.patch<AdminServiceHourResponse>(
        `/admin/volunteer-hours/${id}/verify`,
        {},
      );
      return data.data;
    },
    onSuccess: () => invalidateVolunteerHours(queryClient),
  });
}

export function useDeleteServiceHour() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminServiceHourDeleteResponse>(
        `/admin/volunteer-hours/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => invalidateVolunteerHours(queryClient),
  });
}
