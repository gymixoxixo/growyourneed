import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminBadge,
  AdminBadgeAward,
  AdminBadgeAwardListResponse,
  AdminBadgeAwardPayload,
  AdminBadgeAwardResponse,
  AdminBadgeCreatePayload,
  AdminBadgeDeleteResponse,
  AdminBadgeFilters,
  AdminBadgeLeaderboardEntry,
  AdminBadgeLeaderboardResponse,
  AdminBadgeListResponse,
  AdminBadgeResponse,
  AdminBadgeUpdatePayload,
} from "../../../shared/admin-credentials";
import apiClient from "../../lib/api-client";

export type Badge = AdminBadge;
export type CreateBadgePayload = AdminBadgeCreatePayload;
export type UpdateBadgePayload = AdminBadgeUpdatePayload;
export type AwardBadgePayload = AdminBadgeAwardPayload;
export type BadgeAward = AdminBadgeAward;
export type LeaderboardEntry = AdminBadgeLeaderboardEntry;

function badgeFiltersKey(filters?: AdminBadgeFilters) {
  return {
    search: filters?.search ?? "",
  };
}

function badgeParams(filters?: AdminBadgeFilters) {
  const params: AdminBadgeFilters = {};
  if (filters?.search) params.search = filters.search;
  return params;
}

export function useBadges(filters?: AdminBadgeFilters) {
  return useQuery<AdminBadge[]>({
    queryKey: ["badges", badgeFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminBadgeListResponse>("/badges", {
        params: badgeParams(filters),
      });
      return data.data;
    },
  });
}

export function useBadgeLeaderboard() {
  return useQuery<AdminBadgeLeaderboardEntry[]>({
    queryKey: ["badge-leaderboard"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminBadgeLeaderboardResponse>(
          "/badges/leaderboard",
        );
      return data.data;
    },
  });
}

export function useBadgeAwards(badgeId?: string) {
  return useQuery<AdminBadgeAward[]>({
    queryKey: ["badge-awards", badgeId ?? ""],
    enabled: Boolean(badgeId),
    queryFn: async () => {
      if (!badgeId) return [];
      const { data } = await apiClient.get<AdminBadgeAwardListResponse>(
        `/badges/${badgeId}/awards`,
      );
      return data.data;
    },
  });
}

export function useAwardBadge() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, AdminBadgeAwardPayload>({
    mutationFn: async ({ badgeId, student_id, note }) => {
      const { data } = await apiClient.post<AdminBadgeAwardResponse>(
        `/badges/${badgeId}/award`,
        { student_id, note },
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["badge-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["badges"] });
      queryClient.invalidateQueries({ queryKey: ["badge-awards"] });
    },
  });
}

export function useDeleteBadgeAward() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (awardId) => {
      const { data } = await apiClient.delete<AdminBadgeDeleteResponse>(
        `/badges/awards/${awardId}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["badge-awards"] });
      queryClient.invalidateQueries({ queryKey: ["badge-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["badges"] });
    },
  });
}

export function useCreateBadge() {
  const queryClient = useQueryClient();
  return useMutation<AdminBadge, Error, AdminBadgeCreatePayload>({
    mutationFn: async (badge) => {
      const { data } = await apiClient.post<AdminBadgeResponse>(
        "/badges",
        badge,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["badges"] }),
  });
}

export function useUpdateBadge() {
  const queryClient = useQueryClient();
  return useMutation<AdminBadge, Error, AdminBadgeUpdatePayload>({
    mutationFn: async ({ id, ...badge }) => {
      const { data } = await apiClient.put<AdminBadgeResponse>(
        `/badges/${id}`,
        badge,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["badges"] }),
  });
}

export function useDeleteBadge() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminBadgeDeleteResponse>(
        `/badges/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["badges"] }),
  });
}
