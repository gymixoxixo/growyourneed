import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface CurriculumBlueprint {
  id: string;
  teacher_id: string;
  school_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  academic_year: string | null;
  units_json: string;
  lessons_json: string;
  is_shared: number;
  status: "draft" | "shared" | "archived";
  created_at: string;
  updated_at: string;
}

interface CreateBlueprintPayload {
  title: string;
  subject?: string;
  grade_level?: string;
  academic_year?: string;
  units_json: string;
  is_shared?: boolean;
}

interface UpdateBlueprintPayload extends Partial<CreateBlueprintPayload> {
  id: string;
}

export function useBlueprints() {
  return useQuery({
    queryKey: ["blueprints"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CurriculumBlueprint[];
      }>("/teacher/blueprints");
      return data.data ?? [];
    },
  });
}

export function useBlueprint(id: string) {
  return useQuery({
    queryKey: ["blueprints", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CurriculumBlueprint;
      }>(`/teacher/blueprints/${id}`);
      return data.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateBlueprint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBlueprintPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/teacher/blueprints", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["blueprints"] }),
  });
}

export function useUpdateBlueprint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateBlueprintPayload) => {
      await apiClient.put(`/teacher/blueprints/${id}`, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["blueprints"] }),
  });
}

export function useDeleteBlueprint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/blueprints/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["blueprints"] }),
  });
}
