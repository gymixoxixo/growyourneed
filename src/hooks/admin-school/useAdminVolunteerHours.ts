import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface ServiceHour {
  id: string;
  school_id: string;
  user_id: string;
  user_type: "student" | "parent" | "staff";
  activity: string;
  hours: number;
  activity_date: string;
  verified: number;
  verified_by: string | null;
  notes: string | null;
  created_at: string;
  user_name?: string;
}

interface LeaderboardEntry {
  user_id: string;
  user_type: string;
  user_name: string;
  total_hours: number;
  activity_count: number;
}

interface CreateServiceHourPayload {
  user_id: string;
  user_type: "student" | "parent" | "staff";
  activity: string;
  hours: number;
  activity_date: string;
  notes?: string;
}

export function useVolunteerHours(filters?: {
  user_type?: string;
  verified?: boolean;
}) {
  const params = new URLSearchParams();
  if (filters?.user_type) params.set("user_type", filters.user_type);
  if (filters?.verified !== undefined)
    params.set("verified", String(Number(filters.verified)));
  return useQuery({
    queryKey: ["volunteer-hours", filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ServiceHour[];
      }>(`/admin/volunteer-hours?${params.toString()}`);
      return data.data ?? [];
    },
  });
}

export function useVolunteerLeaderboard() {
  return useQuery({
    queryKey: ["volunteer-leaderboard"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: LeaderboardEntry[];
      }>("/admin/volunteer-hours/leaderboard");
      return data.data ?? [];
    },
  });
}

export function useCreateServiceHour() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateServiceHourPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/volunteer-hours", payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["volunteer-hours"] });
      qc.invalidateQueries({ queryKey: ["volunteer-leaderboard"] });
    },
  });
}

export function useVerifyServiceHour() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/admin/volunteer-hours/${id}/verify`, {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["volunteer-hours"] });
      qc.invalidateQueries({ queryKey: ["volunteer-leaderboard"] });
    },
  });
}

export function useDeleteServiceHour() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/volunteer-hours/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["volunteer-hours"] });
      qc.invalidateQueries({ queryKey: ["volunteer-leaderboard"] });
    },
  });
}
