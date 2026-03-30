import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface IepRecord {
  id: string;
  student_id: string;
  school_id: string;
  program_type: "IEP" | "504" | "ELL" | "Gifted" | "RTI" | "Other";
  start_date: string;
  review_date: string | null;
  case_manager: string | null;
  goals_json: string | null;
  accommodations_json: string | null;
  status: "active" | "completed" | "expired";
  compliance_flag: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  student_name?: string;
  student_number?: string;
}

interface CreateIepPayload {
  student_id: string;
  program_type: "IEP" | "504" | "ELL" | "Gifted" | "RTI" | "Other";
  start_date: string;
  review_date?: string;
  case_manager?: string;
  goals_json?: string;
  accommodations_json?: string;
  status?: "active" | "completed" | "expired";
  notes?: string;
}

interface UpdateIepPayload extends Partial<
  Omit<CreateIepPayload, "student_id">
> {
  id: string;
}

export function useIepRecords() {
  return useQuery({
    queryKey: ["iep-records"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: IepRecord[];
      }>("/admin/iep");
      return data.data ?? [];
    },
  });
}

export function useStudentIepRecords(studentId: string) {
  return useQuery({
    queryKey: ["iep-records", "student", studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: IepRecord[];
      }>(`/admin/iep/student/${studentId}`);
      return data.data ?? [];
    },
    enabled: !!studentId,
  });
}

export function useCreateIepRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateIepPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/iep", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["iep-records"] }),
  });
}

export function useUpdateIepRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateIepPayload) => {
      await apiClient.put(`/admin/iep/${id}`, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["iep-records"] }),
  });
}

export function useDeleteIepRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/iep/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["iep-records"] }),
  });
}
