import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  ModuleConfig,
  ModuleConfigListResponse,
  ModuleConfigResponse,
  UpdateModuleConfigRequest,
  UpdateModuleConfigPayload,
} from "../../../shared/modules";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

export type { ModuleConfig, UpdateModuleConfigPayload };

export const moduleConfigQueryKey = ["settings", "modules"] as const;

export function useModuleConfig() {
  return useQuery<ModuleConfig[]>({
    queryKey: moduleConfigQueryKey,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ModuleConfigListResponse>("/settings/modules");
      return data.data;
    },
  });
}

export function useUpdateModuleConfig() {
  const queryClient = useQueryClient();

  return useMutation<ModuleConfig, ApiError, UpdateModuleConfigRequest>({
    mutationFn: async ({ key, payload }) => {
      const { data } = await apiClient.put<ModuleConfigResponse>(
        `/settings/modules/${key}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: moduleConfigQueryKey });
      toast.success("Module setting saved");
    },
    onError: (error: ApiError) => {
      toast.error(
        error.response?.data?.message ?? "Failed to update module setting",
      );
    },
  });
}
