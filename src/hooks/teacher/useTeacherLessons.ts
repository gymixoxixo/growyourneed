import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface LessonPlan {
  id: string;
  title: string;
  subject: string | null;
  class_id: string | null;
  teacher_id: string;
  content: string | null;
  objectives: string | null;
  resources: string | null;
  status: "draft" | "published" | "archived";
  lesson_date: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateLessonPlanPayload {
  title: string;
  subject?: string;
  class_id?: string;
  content?: string;
  objectives?: string;
  resources?: string;
  status?: "draft" | "published" | "archived";
  lesson_date?: string;
}

export interface UpdateLessonPlanPayload extends Partial<CreateLessonPlanPayload> {
  id: string;
}

export function useTeacherLessons(filters?: {
  status?: string;
  subject?: string;
}) {
  return useQuery({
    queryKey: ["teacher-lessons", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.subject) params.set("subject", filters.subject);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/lessons${q ? `?${q}` : ""}`,
      );
      return data.data as LessonPlan[];
    },
  });
}

export function useTeacherLesson(id: string) {
  return useQuery({
    queryKey: ["teacher-lessons", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/lessons/${id}`);
      return data.data as LessonPlan;
    },
    enabled: !!id,
  });
}

export function useCreateTeacherLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLessonPlanPayload) => {
      const { data } = await apiClient.post("/teacher/lessons", payload);
      return data.data as LessonPlan;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-lessons"] }),
  });
}

export function useUpdateTeacherLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateLessonPlanPayload) => {
      const { data } = await apiClient.put(`/teacher/lessons/${id}`, payload);
      return data.data as LessonPlan;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-lessons"] }),
  });
}

export function useDeleteTeacherLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/lessons/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-lessons"] }),
  });
}
