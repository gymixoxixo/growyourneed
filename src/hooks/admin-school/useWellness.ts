import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminStudentGrowthDeleteResult,
  AdminWellnessCreatePayload,
  AdminWellnessDeleteResponse,
  AdminWellnessFilters,
  AdminWellnessListResponse,
  AdminWellnessRecord,
  AdminWellnessResponse,
  AdminWellnessUpdatePayload,
} from "../../../shared/admin-student-growth";
import apiClient from "../../lib/api-client";

export type WellnessRecord = AdminWellnessRecord;
export type CreateWellnessPayload = AdminWellnessCreatePayload;
export type UpdateWellnessPayload = AdminWellnessUpdatePayload;

export const ADMIN_WELLNESS_QUERY_KEY = ["admin-wellness"] as const;

function buildWellnessParams(
  filters?: AdminWellnessFilters,
): AdminWellnessFilters | undefined {
  const params: AdminWellnessFilters = {};

  if (filters?.student_id) {
    params.student_id = filters.student_id;
  }
  if (filters?.category) {
    params.category = filters.category;
  }
  if (filters?.severity) {
    params.severity = filters.severity;
  }
  if (filters?.resolved !== undefined) {
    params.resolved = filters.resolved;
  }

  return Object.keys(params).length > 0 ? params : undefined;
}

function wellnessFiltersKey(filters?: AdminWellnessFilters) {
  return {
    student_id: filters?.student_id ?? null,
    category: filters?.category ?? null,
    severity: filters?.severity ?? null,
    resolved: filters?.resolved ?? null,
  };
}

export function useWellnessRecords(
  filters?: AdminWellnessFilters,
): UseQueryResult<WellnessRecord[], Error> {
  return useQuery<WellnessRecord[], Error>({
    queryKey: [...ADMIN_WELLNESS_QUERY_KEY, wellnessFiltersKey(filters)],
    queryFn: async () => {
      const params = buildWellnessParams(filters);
      const { data } = await apiClient.get<AdminWellnessListResponse>(
        "/wellness",
        { params },
      );
      return data.data;
    },
  });
}

export function useWellnessRecord(
  id: string,
): UseQueryResult<WellnessRecord, Error> {
  return useQuery<WellnessRecord, Error>({
    queryKey: [...ADMIN_WELLNESS_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminWellnessResponse>(
        `/wellness/${id}`,
      );
      return data.data;
    },
    enabled: id.trim().length > 0,
  });
}

export function useCreateWellnessRecord(): UseMutationResult<
  WellnessRecord,
  Error,
  CreateWellnessPayload
> {
  const queryClient = useQueryClient();
  return useMutation<WellnessRecord, Error, CreateWellnessPayload>({
    mutationFn: async (record: CreateWellnessPayload) => {
      const { data } = await apiClient.post<AdminWellnessResponse>(
        "/wellness",
        record,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_WELLNESS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateWellnessRecord(): UseMutationResult<
  WellnessRecord,
  Error,
  UpdateWellnessPayload
> {
  const queryClient = useQueryClient();
  return useMutation<WellnessRecord, Error, UpdateWellnessPayload>({
    mutationFn: async ({ id, ...record }: UpdateWellnessPayload) => {
      const { data } = await apiClient.put<AdminWellnessResponse>(
        `/wellness/${id}`,
        record,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_WELLNESS_QUERY_KEY,
      });
    },
  });
}

export function useResolveWellnessRecord(): UseMutationResult<
  WellnessRecord,
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation<WellnessRecord, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<AdminWellnessResponse>(
        `/wellness/${id}/resolve`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_WELLNESS_QUERY_KEY,
      });
    },
  });
}

export function useDeleteWellnessRecord(): UseMutationResult<
  AdminStudentGrowthDeleteResult,
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation<AdminStudentGrowthDeleteResult, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminWellnessDeleteResponse>(
        `/wellness/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_WELLNESS_QUERY_KEY,
      });
    },
  });
}
