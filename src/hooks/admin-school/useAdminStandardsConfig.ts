import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface GradingLevel {
  label: string;
  min_score: number;
  max_score: number;
  color: string;
}

interface GradingStandardsConfig {
  id: string;
  school_id: string;
  name: string;
  levels_json: string;
  description: string | null;
  is_default: number;
  created_at: string;
  updated_at: string;
}

interface CreateStandardsConfigPayload {
  name: string;
  levels: GradingLevel[];
  description?: string;
  is_default?: boolean;
}

interface UpdateStandardsConfigPayload {
  id: string;
  name?: string;
  levels?: GradingLevel[];
  description?: string;
  is_default?: boolean;
}

export function useGradingStandardsConfigs() {
  return useQuery({
    queryKey: ["grading-standards-config"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: GradingStandardsConfig[];
      }>("/admin/standards-config");
      return data.data ?? [];
    },
  });
}

export function useCreateGradingStandardsConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateStandardsConfigPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/standards-config", payload);
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["grading-standards-config"] }),
  });
}

export function useUpdateGradingStandardsConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateStandardsConfigPayload) => {
      await apiClient.put(`/admin/standards-config/${id}`, payload);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["grading-standards-config"] }),
  });
}

export function useDeleteGradingStandardsConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/standards-config/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["grading-standards-config"] }),
  });
}
