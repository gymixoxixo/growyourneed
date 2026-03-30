import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface Poll {
  id: string;
  teacher_id: string;
  school_id: string;
  question: string;
  options_json: string;
  status: "draft" | "active" | "closed";
  class_id: string | null;
  course_id: string | null;
  created_at: string;
}

interface PollResult {
  option: string;
  count: number;
  percentage: number;
}

interface CreatePollPayload {
  question: string;
  options: string[];
  class_id?: string;
  course_id?: string;
}

export function usePolls(filters?: { status?: string }) {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  return useQuery({
    queryKey: ["polls", filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: Poll[] }>(
        `/teacher/polls?${params.toString()}`,
      );
      return data.data ?? [];
    },
  });
}

export function usePollResults(id: string) {
  return useQuery({
    queryKey: ["poll-results", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: { poll: Poll; results: PollResult[]; total_responses: number };
      }>(`/teacher/polls/${id}/results`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreatePoll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePollPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/teacher/polls", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["polls"] }),
  });
}

export function useUpdatePollStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "draft" | "active" | "closed";
    }) => {
      await apiClient.patch(`/teacher/polls/${id}/status`, { status });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["polls"] }),
  });
}

export function useDeletePoll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/polls/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["polls"] }),
  });
}
