import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminAcademicYear,
  AdminAcademicYearCreatePayload,
  AdminAcademicYearDeleteResponse,
  AdminAcademicYearListResponse,
  AdminAcademicYearResponse,
  AdminAcademicYearRolloverAction,
  AdminAcademicYearRolloverLog,
  AdminAcademicYearRolloverLogListResponse,
  AdminAcademicYearRolloverResponse,
  AdminAcademicYearUpdatePayload,
  AdminCurrentAcademicYearResponse,
} from "../../../shared/admin-academic-years";
import apiClient from "../../lib/api-client";

export type AcademicYear = AdminAcademicYear;
export type RolloverLog = AdminAcademicYearRolloverLog;
export type CreateAcademicYearPayload = AdminAcademicYearCreatePayload;
export type UpdateAcademicYearPayload = AdminAcademicYearUpdatePayload;

export const adminAcademicYearQueryKeys = {
  root: ["academic-years"] as const,
  list: ["academic-years", "list"] as const,
  current: ["academic-years", "current"] as const,
  rolloverLogs: ["academic-years", "rollover-logs"] as const,
};

function invalidateAcademicYearQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: adminAcademicYearQueryKeys.root });
  queryClient.invalidateQueries({ queryKey: adminAcademicYearQueryKeys.current });
  queryClient.invalidateQueries({
    queryKey: adminAcademicYearQueryKeys.rolloverLogs,
  });
}

export function useAcademicYears() {
  return useQuery({
    queryKey: adminAcademicYearQueryKeys.list,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAcademicYearListResponse>("/academic-years");
      return data.data;
    },
  });
}

export function useCurrentAcademicYear() {
  return useQuery({
    queryKey: adminAcademicYearQueryKeys.current,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminCurrentAcademicYearResponse>(
          "/academic-years/current",
        );
      return data.data;
    },
  });
}

export function useCreateAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AdminAcademicYearCreatePayload) => {
      const { data } = await apiClient.post<AdminAcademicYearResponse>(
        "/academic-years",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateAcademicYearQueries(qc),
  });
}

export function useUpdateAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: { id: string } & AdminAcademicYearUpdatePayload) => {
      const { data } = await apiClient.put<AdminAcademicYearResponse>(
        `/academic-years/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateAcademicYearQueries(qc),
  });
}

export function useDeleteAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminAcademicYearDeleteResponse>(
        `/academic-years/${id}`,
      );
      return data.data;
    },
    onSuccess: () => invalidateAcademicYearQueries(qc),
  });
}

export function useRolloverAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      fromYearId,
      toYearId,
      action,
    }: {
      fromYearId: string;
      toYearId: string;
      action?: AdminAcademicYearRolloverAction;
    }) => {
      const { data } = await apiClient.post<AdminAcademicYearRolloverResponse>(
        "/academic-years/rollover",
        {
          from_year_id: fromYearId,
          to_year_id: toYearId,
          action,
        },
      );
      return data.data;
    },
    onSuccess: () => invalidateAcademicYearQueries(qc),
  });
}

export function useRolloverLogs() {
  return useQuery({
    queryKey: adminAcademicYearQueryKeys.rolloverLogs,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAcademicYearRolloverLogListResponse>(
          "/academic-years/rollover/logs",
        );
      return data.data;
    },
  });
}
