import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface AiLessonPlan {
  id: string;
  teacher_id: string;
  school_id: string;
  title: string;
  subject: string | null;
  grade_level: string | null;
  objectives: string | null;
  content: string;
  materials: string | null;
  duration_minutes: number | null;
  status: "draft" | "active" | "archived";
  created_at: string;
  updated_at: string;
}

export interface GeneratedAiLessonPlan {
  title: string;
  subject: string;
  grade_level: string;
  objectives: string;
  content: string;
  materials: string | null;
  duration_minutes: number | null;
  status: "draft";
}

interface GeneratePlanPayload {
  subject: string;
  grade_level: string;
  objectives: string;
  duration_minutes?: number;
}

interface SavePlanPayload {
  title: string;
  subject: string;
  grade_level: string;
  objectives: string;
  content: string;
  materials?: string;
  duration_minutes?: number;
}

interface UpdatePlanPayload extends Partial<SavePlanPayload> {
  id: string;
}

export function useAiLessonPlans() {
  return useQuery({
    queryKey: ["ai-lesson-plans"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AiLessonPlan[];
      }>("/teacher/ai-lesson-plans");
      return data.data ?? [];
    },
  });
}

export function useGenerateAiLessonPlan() {
  return useMutation({
    mutationFn: async (payload: GeneratePlanPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: GeneratedAiLessonPlan;
      }>("/teacher/ai-lesson-plans/generate", payload);
      return data.data;
    },
  });
}

export function useSaveAiLessonPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SavePlanPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: AiLessonPlan;
      }>("/teacher/ai-lesson-plans", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-lesson-plans"] }),
  });
}

export function useUpdateAiLessonPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdatePlanPayload) => {
      const { data } = await apiClient.put<{ status: string; data: AiLessonPlan }>(
        `/teacher/ai-lesson-plans/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-lesson-plans"] }),
  });
}

export function useDeleteAiLessonPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/ai-lesson-plans/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-lesson-plans"] }),
  });
}
