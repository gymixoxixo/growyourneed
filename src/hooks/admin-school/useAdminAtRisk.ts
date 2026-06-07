import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminAtRiskFlag,
  AdminAtRiskFlagCreatePayload,
  AdminAtRiskFlagFilters,
  AdminAtRiskFlagListResponse,
  AdminAtRiskFlagResponse,
  AdminAtRiskFlagUpdatePayload,
  AdminAtRiskStats,
  AdminAtRiskStatsResponse,
  AdminAtRiskStudentContext,
  AdminAtRiskStudentContextResponse,
} from "../../../shared/admin-student-support";
import apiClient from "../../lib/api-client";

export type AtRiskFlag = AdminAtRiskFlag;
export type AtRiskStats = AdminAtRiskStats;
export type AtRiskStudentContext = AdminAtRiskStudentContext;
export type CreateAtRiskFlagPayload = AdminAtRiskFlagCreatePayload;
export type UpdateAtRiskFlagPayload = AdminAtRiskFlagUpdatePayload;

const AT_RISK_FLAGS_QUERY_KEY = ["at-risk-flags"] as const;
const AT_RISK_STATS_QUERY_KEY = ["at-risk-stats"] as const;
const AT_RISK_STUDENT_QUERY_KEY = ["at-risk-student"] as const;

function atRiskFlagListKey(filters?: AdminAtRiskFlagFilters) {
  return [
    ...AT_RISK_FLAGS_QUERY_KEY,
    {
      status: filters?.status ?? "",
      risk_level: filters?.risk_level ?? "",
    },
  ] as const;
}

function invalidateAtRiskQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: AT_RISK_FLAGS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: AT_RISK_STATS_QUERY_KEY });
}

export function useAtRiskFlags(filters?: AdminAtRiskFlagFilters) {
  return useQuery<AdminAtRiskFlag[]>({
    queryKey: atRiskFlagListKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAtRiskFlagListResponse>(
        "/admin/at-risk",
        {
          params: {
            status: filters?.status,
            risk_level: filters?.risk_level,
          },
        },
      );
      return data.data;
    },
  });
}

export function useAtRiskStats() {
  return useQuery<AdminAtRiskStats>({
    queryKey: AT_RISK_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAtRiskStatsResponse>(
        "/admin/at-risk/stats",
      );
      return data.data;
    },
  });
}

export function useStudentAtRiskContext(studentId: string) {
  return useQuery<AdminAtRiskStudentContext>({
    queryKey: [...AT_RISK_STUDENT_QUERY_KEY, studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAtRiskStudentContextResponse>(
        `/admin/at-risk/student/${studentId}`,
      );
      return data.data;
    },
    enabled: !!studentId,
  });
}

export function useCreateAtRiskFlag() {
  const queryClient = useQueryClient();
  return useMutation<AdminAtRiskFlag, Error, AdminAtRiskFlagCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminAtRiskFlagResponse>(
        "/admin/at-risk",
        payload,
      );
      return data.data;
    },
    onSuccess: (flag) => {
      invalidateAtRiskQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...AT_RISK_STUDENT_QUERY_KEY, flag.student_id],
      });
    },
  });
}

export function useUpdateAtRiskFlagStatus() {
  const queryClient = useQueryClient();
  return useMutation<AdminAtRiskFlag, Error, AdminAtRiskFlagUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.patch<AdminAtRiskFlagResponse>(
        `/admin/at-risk/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (flag) => {
      invalidateAtRiskQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...AT_RISK_STUDENT_QUERY_KEY, flag.student_id],
      });
    },
  });
}
