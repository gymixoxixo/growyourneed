import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminVisitor,
  AdminVisitorCreatePayload,
  AdminVisitorDeleteResponse,
  AdminVisitorDeleteResult,
  AdminVisitorFilters,
  AdminVisitorListResponse,
  AdminVisitorResponse,
  AdminVisitorStats,
  AdminVisitorStatsResponse,
  AdminVisitorStatus,
  AdminVisitorUpdatePayload,
} from "../../../shared/admin-visitors";
import apiClient from "../../lib/api-client";

export type Visitor = AdminVisitor;
export type VisitorStatus = AdminVisitorStatus;
export type VisitorStats = AdminVisitorStats;
export type CreateVisitorPayload = AdminVisitorCreatePayload;
export type UpdateVisitorPayload = AdminVisitorUpdatePayload;
export type DeleteVisitorResult = AdminVisitorDeleteResult;

const VISITORS_QUERY_KEY = ["visitors"] as const;
const VISITOR_STATS_QUERY_KEY = ["visitor-stats"] as const;

function visitorsKey(filters?: AdminVisitorFilters) {
  return [
    ...VISITORS_QUERY_KEY,
    {
      status: filters?.status ?? "",
      date: filters?.date ?? "",
      purpose: filters?.purpose ?? "",
    },
  ] as const;
}

function invalidateVisitors(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: VISITORS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: VISITOR_STATS_QUERY_KEY });
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useVisitors(filters?: AdminVisitorFilters) {
  return useQuery<AdminVisitor[], Error>({
    queryKey: visitorsKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminVisitorListResponse>(
        "/visitors",
        {
          params: {
            status: filters?.status,
            date: textParam(filters?.date),
            purpose: filters?.purpose,
          },
        },
      );
      return data.data;
    },
  });
}

export function useCheckInVisitor() {
  const queryClient = useQueryClient();
  return useMutation<AdminVisitor, Error, AdminVisitorCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminVisitorResponse>(
        "/visitors",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateVisitors(queryClient),
  });
}

export function useCheckOutVisitor() {
  const queryClient = useQueryClient();
  return useMutation<AdminVisitor, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.put<AdminVisitorResponse>(
        `/visitors/${id}/checkout`,
        {},
      );
      return data.data;
    },
    onSuccess: () => invalidateVisitors(queryClient),
  });
}

export function useUpdateVisitor() {
  const queryClient = useQueryClient();
  return useMutation<AdminVisitor, Error, AdminVisitorUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminVisitorResponse>(
        `/visitors/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateVisitors(queryClient),
  });
}

export function useDeleteVisitor() {
  const queryClient = useQueryClient();
  return useMutation<AdminVisitorDeleteResult, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminVisitorDeleteResponse>(
        `/visitors/${id}`,
      );
      return data.data;
    },
    onSuccess: () => invalidateVisitors(queryClient),
  });
}

export function useVisitorStats() {
  return useQuery<AdminVisitorStats, Error>({
    queryKey: VISITOR_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminVisitorStatsResponse>("/visitors/stats/today");
      return data.data;
    },
  });
}
