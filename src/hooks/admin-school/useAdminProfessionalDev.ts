import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface ProfessionalDev {
  id: string;
  teacher_id: string;
  school_id: string;
  title: string;
  provider: string | null;
  pd_type:
    | "workshop"
    | "course"
    | "conference"
    | "coaching"
    | "certification"
    | "other";
  hours: number;
  completed_date: string | null;
  certificate_url: string | null;
  status: "planned" | "in-progress" | "completed";
  notes: string | null;
  created_at: string;
  updated_at: string;
  teacher_name?: string;
}

interface PdSummaryEntry {
  teacher_id: string;
  teacher_name: string;
  completed_hours: number;
  total_activities: number;
}

interface CreatePdPayload {
  teacher_id: string;
  title: string;
  pd_type:
    | "workshop"
    | "course"
    | "conference"
    | "coaching"
    | "certification"
    | "other";
  provider?: string;
  hours: number;
  completed_date?: string;
  certificate_url?: string;
  status?: "planned" | "in-progress" | "completed";
  notes?: string;
}

interface UpdatePdPayload extends Partial<Omit<CreatePdPayload, "teacher_id">> {
  id: string;
}

export function useProfessionalDevRecords(teacherId?: string) {
  const params = new URLSearchParams();
  if (teacherId) params.set("teacher_id", teacherId);
  return useQuery({
    queryKey: ["professional-dev", teacherId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ProfessionalDev[];
      }>(`/admin/professional-dev?${params.toString()}`);
      return data.data ?? [];
    },
  });
}

export function usePdSummary() {
  return useQuery({
    queryKey: ["professional-dev-summary"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PdSummaryEntry[];
      }>("/admin/professional-dev/summary");
      return data.data ?? [];
    },
  });
}

export function useCreatePdRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePdPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/professional-dev", payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional-dev"] });
      qc.invalidateQueries({ queryKey: ["professional-dev-summary"] });
    },
  });
}

export function useUpdatePdRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdatePdPayload) => {
      await apiClient.put(`/admin/professional-dev/${id}`, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["professional-dev"] }),
  });
}

export function useDeletePdRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/professional-dev/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional-dev"] });
      qc.invalidateQueries({ queryKey: ["professional-dev-summary"] });
    },
  });
}
