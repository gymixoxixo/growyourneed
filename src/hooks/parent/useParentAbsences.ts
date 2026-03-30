import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface AbsenceReport {
  id: string;
  student_id: string;
  student_name: string | null;
  parent_id: string;
  absence_date: string;
  reason: "sick" | "family" | "appointment" | "emergency" | "travel" | "other";
  notes: string | null;
  status: "pending" | "confirmed" | "rejected";
  confirmed_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CreateAbsencePayload {
  student_id: string;
  absence_date: string;
  reason: AbsenceReport["reason"];
  notes?: string;
}

export function useParentAbsences() {
  return useQuery({
    queryKey: ["parent-absences"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AbsenceReport[];
      }>("/parent/absences");
      return data.data ?? [];
    },
  });
}

export function useReportAbsence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAbsencePayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/parent/absences", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["parent-absences"] }),
  });
}

export function useCancelAbsence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/parent/absences/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["parent-absences"] }),
  });
}
