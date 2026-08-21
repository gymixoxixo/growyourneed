import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export type PollStatus = "active" | "closed" | "draft";
export type PollType = "exit-ticket" | "poll" | "quiz";
export type PollQuestionType = "multiple_choice" | "open_text" | "rating" | "yes_no";

export interface Poll {
  id: string;
  teacher_id: string;
  class_id: string;
  class_name: string | null;
  title: string;
  question: string;
  type: PollType;
  questions_json: string;
  response_count: number | string;
  status: PollStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface PollResponse {
  id: string;
  poll_id: string;
  student_id: string;
  answers_json: string;
  submitted_at: string;
  school_id: string;
  student_name: string;
}

export interface PollResult {
  option: string;
  count: number;
  percentage: number;
}

export interface PollResultsResponse {
  poll: Poll;
  responses: PollResponse[];
  results: PollResult[];
  total_responses: number;
}

export interface CreatePollPayload {
  class_id: string;
  options: string[];
  poll_type: PollQuestionType;
  question: string;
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
        data: PollResultsResponse;
      }>(`/teacher/polls/${id}/results`);
      return data.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreatePoll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePollPayload) => {
      const options = payload.options.map((option) => option.trim()).filter(Boolean);
      const { data } = await apiClient.post<{
        status: string;
        data: Poll;
      }>("/teacher/polls", {
        class_id: payload.class_id,
        questions: [
          {
            options,
            poll_type: payload.poll_type,
            question: payload.question,
          },
        ],
        title: payload.question,
        type: "poll",
      });
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["polls"] }),
  });
}

export function useUpdatePollStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: PollStatus }) => {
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
