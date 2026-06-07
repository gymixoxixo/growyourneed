import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminDisciplineCreatePayload,
  AdminDisciplineDeleteResponse,
  AdminDisciplineDeleteResult,
  AdminDisciplineFilters,
  AdminDisciplineListResponse,
  AdminDisciplineRecord,
  AdminDisciplineResponse,
  AdminDisciplineStats,
  AdminDisciplineStatsResponse,
  AdminDisciplineUpdatePayload,
} from "../../../shared/admin-discipline";
import apiClient from "../../lib/api-client";

export type DisciplineRecord = AdminDisciplineRecord;
export type DisciplineStats = AdminDisciplineStats;
export type CreateDisciplinePayload = AdminDisciplineCreatePayload;
export type UpdateDisciplinePayload = AdminDisciplineUpdatePayload;
export type DeleteDisciplineResult = AdminDisciplineDeleteResult;

const DISCIPLINE_QUERY_KEY = ["discipline"] as const;
const DISCIPLINE_STATS_QUERY_KEY = ["discipline-stats"] as const;

function disciplineKey(filters?: AdminDisciplineFilters) {
  return [
    ...DISCIPLINE_QUERY_KEY,
    {
      student_id: filters?.student_id ?? "",
      category: filters?.category ?? "",
      status: filters?.status ?? "",
      incident_type: filters?.incident_type ?? "",
    },
  ] as const;
}

function invalidateDiscipline(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: DISCIPLINE_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: DISCIPLINE_STATS_QUERY_KEY });
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useDisciplineRecords(filters?: AdminDisciplineFilters) {
  return useQuery<AdminDisciplineRecord[], Error>({
    queryKey: disciplineKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminDisciplineListResponse>(
        "/discipline",
        {
          params: {
            student_id: textParam(filters?.student_id),
            category: filters?.category,
            status: filters?.status,
            incident_type: filters?.incident_type,
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateDiscipline() {
  const queryClient = useQueryClient();
  return useMutation<AdminDisciplineRecord, Error, AdminDisciplineCreatePayload>(
    {
      mutationFn: async (payload) => {
        const { data } = await apiClient.post<AdminDisciplineResponse>(
          "/discipline",
          payload,
        );
        return data.data;
      },
      onSuccess: () => invalidateDiscipline(queryClient),
    },
  );
}

export function useUpdateDiscipline() {
  const queryClient = useQueryClient();
  return useMutation<AdminDisciplineRecord, Error, AdminDisciplineUpdatePayload>(
    {
      mutationFn: async ({ id, ...payload }) => {
        const { data } = await apiClient.put<AdminDisciplineResponse>(
          `/discipline/${id}`,
          payload,
        );
        return data.data;
      },
      onSuccess: () => invalidateDiscipline(queryClient),
    },
  );
}

export function useDeleteDiscipline() {
  const queryClient = useQueryClient();
  return useMutation<AdminDisciplineDeleteResult, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminDisciplineDeleteResponse>(
        `/discipline/${id}`,
      );
      return data.data;
    },
    onSuccess: () => invalidateDiscipline(queryClient),
  });
}

export function useDisciplineStats() {
  return useQuery<AdminDisciplineStats, Error>({
    queryKey: DISCIPLINE_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminDisciplineStatsResponse>(
        "/discipline/stats/summary",
      );
      return data.data;
    },
  });
}
