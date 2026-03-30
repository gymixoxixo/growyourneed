import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface RubricCriterion {
  id: string;
  rubric_id: string;
  name: string;
  description: string;
  max_points: number;
  levels_json: string;
}

interface Rubric {
  id: string;
  teacher_id: string;
  school_id: string;
  name: string;
  description: string | null;
  is_shared: number;
  created_at: string;
  criteria?: RubricCriterion[];
}

interface CreateRubricPayload {
  name: string;
  description?: string;
  is_shared?: boolean;
  criteria: Array<{
    name: string;
    description: string;
    max_points: number;
    levels_json: string;
  }>;
}

interface UpdateRubricPayload extends Partial<CreateRubricPayload> {
  id: string;
}

export function useRubrics() {
  return useQuery({
    queryKey: ["rubrics"],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: Rubric[] }>(
        "/teacher/rubrics",
      );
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
    enabled: !!id,
  });
}

export function useCreateRubric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateRubricPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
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
      await apiClient.put(`/teacher/rubrics/${id}`, payload);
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
