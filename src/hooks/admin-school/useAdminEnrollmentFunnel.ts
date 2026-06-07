import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminEnrollmentFunnelStats,
  AdminEnrollmentFunnelStatsResponse,
  AdminEnrollmentLead,
  AdminEnrollmentLeadCreatePayload,
  AdminEnrollmentLeadDeleteResponse,
  AdminEnrollmentLeadFilters,
  AdminEnrollmentLeadListResponse,
  AdminEnrollmentLeadResponse,
  AdminEnrollmentLeadUpdatePayload,
} from "../../../shared/admin-enrollment-funnel";
import apiClient from "../../lib/api-client";

const ENROLLMENT_LEADS_QUERY_KEY = ["enrollment-leads"] as const;
const ENROLLMENT_FUNNEL_STATS_QUERY_KEY = [
  "enrollment-funnel-stats",
] as const;

export type EnrollmentLead = AdminEnrollmentLead;
export type CreateLeadPayload = AdminEnrollmentLeadCreatePayload;
export type UpdateLeadPayload = AdminEnrollmentLeadUpdatePayload;
export type FunnelStats = AdminEnrollmentFunnelStats;

function leadFiltersKey(filters?: AdminEnrollmentLeadFilters) {
  return {
    stage: filters?.stage ?? "",
    source: filters?.source ?? "",
  };
}

function cleanLeadParams(filters?: AdminEnrollmentLeadFilters) {
  return {
    stage: filters?.stage || undefined,
    source: filters?.source || undefined,
  };
}

function invalidateEnrollmentFunnel(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  queryClient.invalidateQueries({ queryKey: ENROLLMENT_LEADS_QUERY_KEY });
  queryClient.invalidateQueries({
    queryKey: ENROLLMENT_FUNNEL_STATS_QUERY_KEY,
  });
}

export function useEnrollmentLeads(filters?: AdminEnrollmentLeadFilters) {
  return useQuery<AdminEnrollmentLead[]>({
    queryKey: [...ENROLLMENT_LEADS_QUERY_KEY, leadFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminEnrollmentLeadListResponse>(
        "/admin/enrollment-funnel",
        { params: cleanLeadParams(filters) },
      );
      return data.data;
    },
  });
}

export function useEnrollmentFunnelStats() {
  return useQuery<AdminEnrollmentFunnelStats>({
    queryKey: ENROLLMENT_FUNNEL_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminEnrollmentFunnelStatsResponse>(
        "/admin/enrollment-funnel/stats",
      );
      return data.data;
    },
  });
}

export function useCreateEnrollmentLead() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminEnrollmentLead,
    Error,
    AdminEnrollmentLeadCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminEnrollmentLeadResponse>(
        "/admin/enrollment-funnel",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateEnrollmentFunnel(queryClient),
  });
}

export function useUpdateEnrollmentLead() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminEnrollmentLead,
    Error,
    AdminEnrollmentLeadUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminEnrollmentLeadResponse>(
        `/admin/enrollment-funnel/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateEnrollmentFunnel(queryClient),
  });
}

export function useDeleteEnrollmentLead() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminEnrollmentLeadDeleteResponse>(
        `/admin/enrollment-funnel/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => invalidateEnrollmentFunnel(queryClient),
  });
}
