import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface MedicalRecord {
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
  created_at: string;
  updated_at: string;
  student_name?: string;
  student_number?: string;
  grade?: string;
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
  notes?: string;
}

interface CreateMedicalRecordPayload extends MedicalRecordPayload {
  student_id: string;
}

export function useMedicalRecords() {
  return useQuery({
    queryKey: ["medical-records"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: MedicalRecord[];
      }>("/admin/medical");
      return data.data ?? [];
    },
  });
}

export function useStudentMedicalRecord(studentId: string) {
  return useQuery({
    queryKey: ["medical-records", studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: MedicalRecord | null;
      }>(`/admin/medical/student/${studentId}`);
      return data.data ?? null;
    },
    enabled: !!studentId,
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ["medical-records"] }),
  });
}

export function useUpdateMedicalRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: MedicalRecordPayload & { id: string }) => {
      await apiClient.put(`/admin/medical/${id}`, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["medical-records"] }),
  });
}
