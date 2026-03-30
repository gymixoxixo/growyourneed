import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface TeacherReview {
  id: string;
  teacher_id: string;
  school_id: string;
  reviewer_id: string;
  review_period: string;
  categories_json: string;
  overall_score: number | null;
  strengths: string | null;
  areas_for_growth: string | null;
  goals_json: string;
  status: "draft" | "submitted" | "acknowledged" | "final";
  created_at: string;
  updated_at: string;
  teacher_name?: string;
  reviewer_name?: string;
}

interface CreateReviewPayload {
  teacher_id: string;
  review_period: string;
  categories?: Record<string, number>;
  overall_score?: number;
  strengths?: string;
  areas_for_growth?: string;
  goals?: unknown[];
  status?: "draft" | "submitted" | "acknowledged" | "final";
}

interface UpdateReviewPayload extends Partial<
  Omit<CreateReviewPayload, "teacher_id">
> {
  id: string;
}

export function useTeacherReviews(teacherId?: string) {
  const params = new URLSearchParams();
  if (teacherId) params.set("teacher_id", teacherId);
  return useQuery({
    queryKey: ["teacher-reviews", teacherId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: TeacherReview[];
      }>(`/admin/reviews?${params.toString()}`);
      return data.data ?? [];
    },
  });
}

export function useCreateTeacherReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateReviewPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/reviews", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-reviews"] }),
  });
}

export function useUpdateTeacherReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateReviewPayload) => {
      await apiClient.put(`/admin/reviews/${id}`, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-reviews"] }),
  });
}

export function useDeleteTeacherReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/reviews/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-reviews"] }),
  });
}
