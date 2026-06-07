import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  PluginListItem,
  PluginListResponse,
  PluginToggleApiResponse,
  PluginToggleRequest,
  PluginToggleResponse,
  ToggleAdminPluginPayload,
} from "../../../shared/plugins";
import apiClient from "../../lib/api-client";

export const adminPluginsQueryKey = ["settings", "plugins"] as const;

export type { ToggleAdminPluginPayload };

export function useAdminPlugins() {
  return useQuery<PluginListItem[]>({
    queryKey: adminPluginsQueryKey,
    queryFn: async () => {
      const { data } =
        await apiClient.get<PluginListResponse>("/settings/plugins");
      return data.data;
    },
  });
}

export function useToggleAdminPlugin() {
  const queryClient = useQueryClient();

  return useMutation<PluginToggleResponse, Error, ToggleAdminPluginPayload>({
    mutationFn: async ({ id, active }) => {
      const payload: PluginToggleRequest = { active };
      const { data } = await apiClient.post<PluginToggleApiResponse>(
        `/settings/plugins/${id}/toggle`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminPluginsQueryKey }),
  });
}
