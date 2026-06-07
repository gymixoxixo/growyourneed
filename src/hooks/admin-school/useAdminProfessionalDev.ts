import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminProfessionalDevCreatePayload,
  AdminProfessionalDevDeleteResponse,
  AdminProfessionalDevFilters,
  AdminProfessionalDevListResponse,
  AdminProfessionalDevRecord,
  AdminProfessionalDevResponse,
  AdminProfessionalDevSummaryEntry,
  AdminProfessionalDevSummaryResponse,
  AdminProfessionalDevUpdatePayload,
} from "../../../shared/admin-hr-performance";
import apiClient from "../../lib/api-client";

export type ProfessionalDev = AdminProfessionalDevRecord;
export type PdSummaryEntry = AdminProfessionalDevSummaryEntry;
export type CreatePdPayload = AdminProfessionalDevCreatePayload;
export type UpdatePdPayload = AdminProfessionalDevUpdatePayload;

const PROFESSIONAL_DEV_QUERY_KEY = ["professional-dev"] as const;
const PROFESSIONAL_DEV_SUMMARY_QUERY_KEY = ["professional-dev-summary"] as const;

function professionalDevKey(filters?: AdminProfessionalDevFilters) {
  return [
    ...PROFESSIONAL_DEV_QUERY_KEY,
    {
      teacher_id: filters?.teacher_id ?? "",
      status: filters?.status ?? "",
      pd_type: filters?.pd_type ?? "",
    },
  ] as const;
}

function invalidateProfessionalDev(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: PROFESSIONAL_DEV_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: PROFESSIONAL_DEV_SUMMARY_QUERY_KEY });
}

export function useProfessionalDevRecords(
  filtersOrTeacherId?: AdminProfessionalDevFilters | string,
) {
  const filters =
    typeof filtersOrTeacherId === "string"
      ? { teacher_id: filtersOrTeacherId }
      : filtersOrTeacherId;

  return useQuery<AdminProfessionalDevRecord[]>({
    queryKey: professionalDevKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminProfessionalDevListResponse>(
        "/admin/professional-dev",
        {
          params: {
            teacher_id: filters?.teacher_id || undefined,
            status: filters?.status || undefined,
            pd_type: filters?.pd_type || undefined,
          },
        },
      );
      return data.data;
    },
  });
}

export function usePdSummary() {
  return useQuery<AdminProfessionalDevSummaryEntry[]>({
    queryKey: PROFESSIONAL_DEV_SUMMARY_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminProfessionalDevSummaryResponse>(
        "/admin/professional-dev/summary",
      );
      return data.data;
    },
  });
}

export function useCreatePdRecord() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminProfessionalDevRecord,
    Error,
    AdminProfessionalDevCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminProfessionalDevResponse>(
        "/admin/professional-dev",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateProfessionalDev(queryClient),
  });
}

export function useUpdatePdRecord() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminProfessionalDevRecord,
    Error,
    AdminProfessionalDevUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminProfessionalDevResponse>(
        `/admin/professional-dev/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateProfessionalDev(queryClient),
  });
}

export function useDeletePdRecord() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminProfessionalDevDeleteResponse>(
        `/admin/professional-dev/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => invalidateProfessionalDev(queryClient),
  });
}
