import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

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

export interface MedicalRecordBase {
  id: string;
  student_id: string;
  school_id: string;
  blood_type: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string;
  emergency_contact: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  notes: string | null;
  last_clinic_visit: string | null;
  created_at: string;
  updated_at: string;
}

export interface MedicalRecord extends MedicalRecordBase {
  student_name: string | null;
  student_number: string;
  grade: string | null;
}

interface MedicalRecordPayload {
  blood_type?: string;
  allergies?: string;
  medications?: string;
  conditions?: string;
  immunizations_json?: string;
  emergency_contact?: string;
  insurance_provider?: string;
  insurance_number?: string;
  last_clinic_visit?: string;
  notes?: string;
}

interface CreateMedicalRecordPayload extends MedicalRecordPayload {
  student_id: string;
}

export function useMedicalRecords() {
  useHealthLiveUpdates(HEALTH_RELATED_QUERY_KEYS);

  return useQuery({
    queryKey: MEDICAL_RECORDS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: MedicalRecord[];
      }>("/admin/medical");
      return data.data ?? [];
    },
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useStudentMedicalRecord(studentId: string) {
  useHealthLiveUpdates(HEALTH_RELATED_QUERY_KEYS);

  return useQuery({
    queryKey: [...MEDICAL_RECORDS_QUERY_KEY, studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: MedicalRecordBase | null;
      }>(`/admin/medical/student/${studentId}`);
      return data.data ?? null;
    },
    enabled: !!studentId,
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateMedicalRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateMedicalRecordPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: MedicalRecord;
      }>("/admin/medical", payload);
      return data.data;
    },
    onSuccess: (record) => {
      qc.invalidateQueries({ queryKey: MEDICAL_RECORDS_QUERY_KEY });
      qc.invalidateQueries({ queryKey: [...MEDICAL_RECORDS_QUERY_KEY, record.student_id] });
      qc.invalidateQueries({ queryKey: PARENT_HEALTH_QUERY_KEY });
      qc.invalidateQueries({ queryKey: STUDENT_HEALTH_QUERY_KEY });
      qc.invalidateQueries({ queryKey: TEACHER_HEALTH_QUERY_KEY });
    },
  });
}

export function useUpdateMedicalRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: MedicalRecordPayload & { id: string }) => {
      const { data } = await apiClient.put<{
        status: string;
        data: MedicalRecord;
      }>(`/admin/medical/${id}`, payload);
      return data.data;
    },
    onSuccess: (record) => {
      qc.invalidateQueries({ queryKey: MEDICAL_RECORDS_QUERY_KEY });
      qc.invalidateQueries({ queryKey: [...MEDICAL_RECORDS_QUERY_KEY, record.student_id] });
      qc.invalidateQueries({ queryKey: PARENT_HEALTH_QUERY_KEY });
      qc.invalidateQueries({ queryKey: STUDENT_HEALTH_QUERY_KEY });
      qc.invalidateQueries({ queryKey: TEACHER_HEALTH_QUERY_KEY });
    },
  });
}

export function useDeleteMedicalRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/medical/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEDICAL_RECORDS_QUERY_KEY });
      qc.invalidateQueries({ queryKey: PARENT_HEALTH_QUERY_KEY });
      qc.invalidateQueries({ queryKey: STUDENT_HEALTH_QUERY_KEY });
      qc.invalidateQueries({ queryKey: TEACHER_HEALTH_QUERY_KEY });
    },
  });
}
