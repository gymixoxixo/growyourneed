import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  Badge,
  CreateBadgePayload,
  UpdateBadgePayload,
} from "../../types";

export interface LeaderboardEntry {
  student_id: string;
  student_name: string;
  badge_count: number;
}

export interface AwardBadgePayload {
  badgeId: string;
  student_id: string;
  note?: string;
}

export function useBadges() {
  return useQuery<Badge[]>({
    queryKey: ["badges"],
    queryFn: async () => {
      const { data } = await apiClient.get("/badges");
      return data.data;
    },
  });
}

export function useBadgeLeaderboard() {
  return useQuery<LeaderboardEntry[]>({
    queryKey: ["badge-leaderboard"],
    queryFn: async () => {
      const { data } = await apiClient.get("/badges/leaderboard");
      return data.data as LeaderboardEntry[];
    },
  });
}

export function useAwardBadge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ badgeId, student_id, note }: AwardBadgePayload) => {
      const { data } = await apiClient.post(`/badges/${badgeId}/award`, {
        student_id,
        note,
      });
      return data.data as { id: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["badge-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["badges"] });
    },
  });
}

export function useCreateBadge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (badge: CreateBadgePayload) => {
      const { data } = await apiClient.post("/badges", badge);
      return data.data as Badge;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["badges"] }),
  });
}

export function useUpdateBadge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...badge }: UpdateBadgePayload) => {
      const { data } = await apiClient.put(`/badges/${id}`, badge);
      return data.data as Badge;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["badges"] }),
  });
}

export function useDeleteBadge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/badges/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["badges"] }),
  });
}
