import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminMedicalRecord,
  AdminMedicalRecordBase,
  AdminMedicalRecordCreatePayload,
  AdminMedicalRecordDeleteResponse,
  AdminMedicalRecordFilters,
  AdminMedicalRecordListResponse,
  AdminMedicalRecordResponse,
  AdminMedicalRecordStudentResponse,
  AdminMedicalRecordUpdatePayload,
} from "../../../shared/admin-student-support";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

export type MedicalRecord = AdminMedicalRecord;
export type MedicalRecordBase = AdminMedicalRecordBase;
export type MedicalRecordPayload = Omit<
  AdminMedicalRecordUpdatePayload,
  "id"
>;
export type CreateMedicalRecordPayload = AdminMedicalRecordCreatePayload;

const MEDICAL_RECORDS_QUERY_KEY = ["medical-records"] as const;
const PARENT_HEALTH_QUERY_KEY = ["parent-health"] as const;
const STUDENT_HEALTH_QUERY_KEY = ["student-health"] as const;
const TEACHER_HEALTH_QUERY_KEY = ["teacher-health"] as const;
const HEALTH_RELATED_QUERY_KEYS = [
  MEDICAL_RECORDS_QUERY_KEY,
  PARENT_HEALTH_QUERY_KEY,
  STUDENT_HEALTH_QUERY_KEY,
  TEACHER_HEALTH_QUERY_KEY,
] as const;

function medicalRecordListKey(filters?: AdminMedicalRecordFilters) {
  return [
    ...MEDICAL_RECORDS_QUERY_KEY,
    {
      search: filters?.search ?? "",
    },
  ] as const;
}

function invalidateHealthQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: MEDICAL_RECORDS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: PARENT_HEALTH_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: STUDENT_HEALTH_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: TEACHER_HEALTH_QUERY_KEY });
}

export function useMedicalRecords(filters?: AdminMedicalRecordFilters) {
  useHealthLiveUpdates(HEALTH_RELATED_QUERY_KEYS);

  return useQuery<AdminMedicalRecord[]>({
    queryKey: medicalRecordListKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminMedicalRecordListResponse>(
        "/admin/medical",
        {
          params: {
            search: filters?.search || undefined,
          },
        },
      );
      return data.data;
    },
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useStudentMedicalRecord(studentId: string) {
  useHealthLiveUpdates(HEALTH_RELATED_QUERY_KEYS);

  return useQuery<AdminMedicalRecordBase | null>({
    queryKey: [...MEDICAL_RECORDS_QUERY_KEY, "student", studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminMedicalRecordStudentResponse>(
        `/admin/medical/student/${studentId}`,
      );
      return data.data;
    },
    enabled: !!studentId,
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateMedicalRecord() {
  const queryClient = useQueryClient();
  return useMutation<AdminMedicalRecord, Error, AdminMedicalRecordCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminMedicalRecordResponse>(
        "/admin/medical",
        payload,
      );
      return data.data;
    },
    onSuccess: (record) => {
      invalidateHealthQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...MEDICAL_RECORDS_QUERY_KEY, "student", record.student_id],
      });
    },
  });
}

export function useUpdateMedicalRecord() {
  const queryClient = useQueryClient();
  return useMutation<AdminMedicalRecord, Error, AdminMedicalRecordUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminMedicalRecordResponse>(
        `/admin/medical/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (record) => {
      invalidateHealthQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...MEDICAL_RECORDS_QUERY_KEY, "student", record.student_id],
      });
    },
  });
}

export function useDeleteMedicalRecord() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminMedicalRecordDeleteResponse>(
        `/admin/medical/${id}`,
      );
      return data.data.student_id;
    },
    onSuccess: (studentId) => {
      invalidateHealthQueries(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...MEDICAL_RECORDS_QUERY_KEY, "student", studentId],
      });
    },
  });
}
