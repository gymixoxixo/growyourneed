import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminIepRecord,
  AdminIepRecordCreatePayload,
  AdminIepRecordDeleteResponse,
  AdminIepRecordFilters,
  AdminIepRecordListResponse,
  AdminIepRecordResponse,
  AdminIepRecordStudentResponse,
  AdminIepRecordUpdatePayload,
} from "../../../shared/admin-student-support";
import apiClient from "../../lib/api-client";

export type IepRecord = AdminIepRecord;
export type CreateIepPayload = AdminIepRecordCreatePayload;
export type UpdateIepPayload = AdminIepRecordUpdatePayload;

const IEP_RECORDS_QUERY_KEY = ["iep-records"] as const;

function iepRecordListKey(filters?: AdminIepRecordFilters) {
  return [
    ...IEP_RECORDS_QUERY_KEY,
    {
      status: filters?.status ?? "",
      program_type: filters?.program_type ?? "",
    },
  ] as const;
}

function invalidateIepQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: IEP_RECORDS_QUERY_KEY });
}

export function useIepRecords(filters?: AdminIepRecordFilters) {
  return useQuery<AdminIepRecord[]>({
    queryKey: iepRecordListKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminIepRecordListResponse>(
        "/admin/iep",
        {
          params: {
            status: filters?.status,
            program_type: filters?.program_type,
          },
        },
      );
      return data.data;
    },
  });
}

export function useStudentIepRecords(studentId: string) {
  return useQuery({
    queryKey: [...IEP_RECORDS_QUERY_KEY, "student", studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminIepRecordStudentResponse>(
        `/admin/iep/student/${studentId}`,
      );
      return data.data;
    },
    enabled: !!studentId,
  });
}

export function useCreateIepRecord() {
  const queryClient = useQueryClient();
  return useMutation<AdminIepRecord, Error, AdminIepRecordCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminIepRecordResponse>(
        "/admin/iep",
        payload,
      );
      return data.data;
    },
    onSuccess: (record) => {
      invalidateIepQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...IEP_RECORDS_QUERY_KEY, "student", record.student_id],
      });
    },
  });
}

export function useUpdateIepRecord() {
  const queryClient = useQueryClient();
  return useMutation<AdminIepRecord, Error, AdminIepRecordUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminIepRecordResponse>(
        `/admin/iep/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (record) => {
      invalidateIepQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...IEP_RECORDS_QUERY_KEY, "student", record.student_id],
      });
    },
  });
}

export function useDeleteIepRecord() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminIepRecordDeleteResponse>(
        `/admin/iep/${id}`,
      );
      return data.data.student_id;
    },
    onSuccess: (studentId) => {
      invalidateIepQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...IEP_RECORDS_QUERY_KEY, "student", studentId],
      });
    },
  });
}
