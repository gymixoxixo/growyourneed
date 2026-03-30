import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";

export interface ModuleConfig {
  key: string;
  label: string;
  description: string;
  category: string;
  is_enabled: boolean;
  config_json: Record<string, unknown>;
  updated_at: string | null;
}

export interface UpdateModulePayload {
  is_enabled: boolean;
  config_json?: Record<string, unknown>;
}

export function useModuleConfig() {
  return useQuery<ModuleConfig[]>({
    queryKey: ["module-config"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ModuleConfig[];
      }>("/settings/modules");
      return data.data;
    },
  });
}

export function useUpdateModuleConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      key,
      payload,
    }: {
      key: string;
      payload: UpdateModulePayload;
    }) => {
      const { data } = await apiClient.put<{
        status: string;
        data: ModuleConfig;
      }>(`/settings/modules/${key}`, payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["module-config"] });
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      toast.error(
        err.response?.data?.message ?? "Failed to update module setting",
      );
    },
  });
}
