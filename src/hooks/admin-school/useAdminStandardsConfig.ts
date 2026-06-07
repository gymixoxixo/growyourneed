import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminGradingStandardsConfig,
  AdminGradingStandardsConfigCreatePayload,
  AdminGradingStandardsConfigDeleteResponse,
  AdminGradingStandardsConfigListResponse,
  AdminGradingStandardsConfigResponse,
  AdminGradingStandardsConfigUpdatePayload,
} from "../../../shared/admin-standards-config";
import apiClient from "../../lib/api-client";

const GRADING_STANDARDS_CONFIG_QUERY_KEY = [
  "grading-standards-config",
] as const;

export type GradingStandardsConfig = AdminGradingStandardsConfig;
export type CreateStandardsConfigPayload =
  AdminGradingStandardsConfigCreatePayload;
export type UpdateStandardsConfigPayload =
  AdminGradingStandardsConfigUpdatePayload;

export function useGradingStandardsConfigs() {
  return useQuery<AdminGradingStandardsConfig[]>({
    queryKey: GRADING_STANDARDS_CONFIG_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminGradingStandardsConfigListResponse>(
          "/admin/standards-config",
        );
      return data.data;
    },
  });
}

export function useCreateGradingStandardsConfig() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminGradingStandardsConfig,
    Error,
    AdminGradingStandardsConfigCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<AdminGradingStandardsConfigResponse>(
          "/admin/standards-config",
          payload,
        );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: GRADING_STANDARDS_CONFIG_QUERY_KEY,
      }),
  });
}

export function useUpdateGradingStandardsConfig() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminGradingStandardsConfig,
    Error,
    AdminGradingStandardsConfigUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } =
        await apiClient.put<AdminGradingStandardsConfigResponse>(
          `/admin/standards-config/${id}`,
          payload,
        );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: GRADING_STANDARDS_CONFIG_QUERY_KEY,
      }),
  });
}

export function useDeleteGradingStandardsConfig() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminGradingStandardsConfigDeleteResponse>(
          `/admin/standards-config/${id}`,
        );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: GRADING_STANDARDS_CONFIG_QUERY_KEY,
      }),
  });
}
