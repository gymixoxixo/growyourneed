import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminAsset,
  AdminAssetAssignPayload,
  AdminAssetCreatePayload,
  AdminAssetDeleteResponse,
  AdminAssetFilters,
  AdminAssetListResponse,
  AdminAssetResponse,
  AdminAssetStats,
  AdminAssetStatsResponse,
  AdminAssetUpdatePayload,
  AdminAssetCategory,
  AdminAssetCondition,
  AdminAssetStatus,
} from "../../../shared/admin-assets";
import apiClient from "../../lib/api-client";

const ASSETS_QUERY_KEY = ["assets"] as const;
const ASSET_STATS_QUERY_KEY = ["asset-stats"] as const;

export type Asset = AdminAsset;
export type AssetCategory = AdminAssetCategory;
export type AssetCondition = AdminAssetCondition;
export type AssetStatus = AdminAssetStatus;
export type CreateAssetPayload = AdminAssetCreatePayload;
export type UpdateAssetPayload = AdminAssetUpdatePayload;
export type AssignAssetPayload = AdminAssetAssignPayload;
export type AssetStats = AdminAssetStats;

function assetFiltersKey(filters?: AdminAssetFilters) {
  return {
    category: filters?.category ?? null,
    status: filters?.status ?? null,
    condition: filters?.condition ?? null,
    search: filters?.search ?? null,
  };
}

function assetParams(filters?: AdminAssetFilters) {
  return {
    category: filters?.category || undefined,
    status: filters?.status || undefined,
    condition: filters?.condition || undefined,
    search: filters?.search || undefined,
  };
}

function invalidateAssetQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ASSETS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: ASSET_STATS_QUERY_KEY });
}

export function useAssets(filters?: AdminAssetFilters) {
  return useQuery<AdminAsset[]>({
    queryKey: [...ASSETS_QUERY_KEY, assetFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAssetListResponse>("/assets", {
        params: assetParams(filters),
      });
      return data.data;
    },
  });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();
  return useMutation<AdminAsset, Error, AdminAssetCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminAssetResponse>(
        "/assets",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateAssetQueries(queryClient),
  });
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();
  return useMutation<AdminAsset, Error, AdminAssetUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminAssetResponse>(
        `/assets/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateAssetQueries(queryClient),
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminAssetDeleteResponse>(
        `/assets/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => invalidateAssetQueries(queryClient),
  });
}

export function useAssignAsset() {
  const queryClient = useQueryClient();
  return useMutation<AdminAsset, Error, AdminAssetAssignPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.post<AdminAssetResponse>(
        `/assets/${id}/assign`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateAssetQueries(queryClient),
  });
}

export function useUnassignAsset() {
  const queryClient = useQueryClient();
  return useMutation<AdminAsset, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.post<AdminAssetResponse>(
        `/assets/${id}/unassign`,
      );
      return data.data;
    },
    onSuccess: () => invalidateAssetQueries(queryClient),
  });
}

export function useAssetStats() {
  return useQuery<AdminAssetStats>({
    queryKey: ASSET_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAssetStatsResponse>("/assets/stats/summary");
      return data.data;
    },
  });
}
