import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminKpi,
  AdminKpiCreatePayload,
  AdminKpiDeleteResponse,
  AdminKpiFilters,
  AdminKpiListResponse,
  AdminKpiResponse,
  AdminKpiUpdatePayload,
} from "../../../shared/admin-strategic-goals";
import apiClient from "../../lib/api-client";

const KPIS_QUERY_KEY = ["kpis"] as const;

export type KPI = AdminKpi;
export type CreateKPIPayload = AdminKpiCreatePayload;
export type UpdateKPIPayload = AdminKpiUpdatePayload;

function kpisQueryKey(filters?: AdminKpiFilters) {
  return [
    ...KPIS_QUERY_KEY,
    {
      category: filters?.category?.trim() ?? "",
    },
  ] as const;
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useKPIs(filters?: AdminKpiFilters) {
  return useQuery<AdminKpi[]>({
    queryKey: kpisQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminKpiListResponse>("/kpis", {
        params: {
          category: textParam(filters?.category),
        },
      });
      return data.data;
    },
  });
}

export function useCreateKPI() {
  const queryClient = useQueryClient();
  return useMutation<AdminKpi, Error, AdminKpiCreatePayload>({
    mutationFn: async (kpi) => {
      const { data } = await apiClient.post<AdminKpiResponse>("/kpis", kpi);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KPIS_QUERY_KEY });
    },
  });
}

export function useUpdateKPI() {
  const queryClient = useQueryClient();
  return useMutation<AdminKpi, Error, AdminKpiUpdatePayload>({
    mutationFn: async ({ id, ...kpi }) => {
      const { data } = await apiClient.put<AdminKpiResponse>(
        `/kpis/${id}`,
        kpi,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KPIS_QUERY_KEY });
    },
  });
}

export function useDeleteKPI() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminKpiDeleteResponse>(
        `/kpis/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KPIS_QUERY_KEY });
    },
  });
}
