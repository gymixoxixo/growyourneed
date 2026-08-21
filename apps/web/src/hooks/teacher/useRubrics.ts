import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface RubricCriterion {
  id: string;
  rubric_id: string;
  criterion: string;
  name: string;
  description: string;
  weight: number;
  max_points: number;
  levels_json: string;
  school_id: string;
}

export interface Rubric {
  id: string;
  teacher_id: string;
  school_id: string;
  title: string;
  name: string;
  description: string | null;
  is_shared: number;
  created_at: string;
  updated_at: string;
  criteria?: RubricCriterion[];
}

export interface CreateRubricPayload {
  name: string;
  description?: string;
  is_shared?: boolean;
  criteria: Array<{
    criterion?: string;
    name: string;
    description: string;
    weight?: number;
    max_points: number;
    levels_json: string;
  }>;
}

export interface UpdateRubricPayload extends Partial<CreateRubricPayload> {
  id: string;
}

export function useRubrics() {
  return useQuery({
    queryKey: ["rubrics"],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: Rubric[] }>("/teacher/rubrics");
      return data.data ?? [];
    },
  });
}

export function useRubric(id: string) {
  return useQuery({
    queryKey: ["rubrics", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: Rubric }>(
        `/teacher/rubrics/${id}`,
      );
      return data.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateRubric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateRubricPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: Rubric;
      }>("/teacher/rubrics", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rubrics"] }),
  });
}

export function useUpdateRubric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateRubricPayload) => {
      const { data } = await apiClient.put<{ status: string; data: Rubric }>(
        `/teacher/rubrics/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rubrics"] }),
  });
}

export function useDeleteRubric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/rubrics/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rubrics"] }),
  });
}
