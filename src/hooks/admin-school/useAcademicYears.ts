import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: number;
  status: "planning" | "active" | "completed" | "archived";
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface RolloverLog {
  id: string;
  from_year_id: string;
  to_year_id: string;
  action: string;
  affected_students: number;
  affected_sections: number;
  status: string;
  performed_by: string;
  details: string;
  school_id: string;
  created_at: string;
  // joined
  from_year_name?: string;
  to_year_name?: string;
}

export interface CreateAcademicYearPayload {
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
  status?: AcademicYear["status"];
}

export function useAcademicYears() {
  return useQuery<AcademicYear[]>({
    queryKey: ["academic-years"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AcademicYear[];
      }>("/academic-years");
      return data.data ?? [];
    },
  });
}

export function useCurrentAcademicYear() {
  return useQuery<AcademicYear | null>({
    queryKey: ["academic-years", "current"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AcademicYear | null;
      }>("/academic-years/current");
      return data.data;
    },
  });
}

export function useCreateAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAcademicYearPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: AcademicYear;
      }>("/academic-years", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["academic-years"] }),
  });
}

export function useUpdateAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateAcademicYearPayload>) => {
      const { data } = await apiClient.put<{
        status: string;
        data: AcademicYear;
      }>(`/academic-years/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["academic-years"] }),
  });
}

export function useDeleteAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/academic-years/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["academic-years"] }),
  });
}

export function useRolloverAcademicYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ fromYearId, toYearId }: { fromYearId: string; toYearId: string }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: {
          id: string;
          affected_students: number;
          affected_sections: number;
        };
      }>("/academic-years/rollover", { from_year_id: fromYearId, to_year_id: toYearId });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["academic-years"] });
      qc.invalidateQueries({ queryKey: ["rollover-logs"] });
    },
  });
}

export function useRolloverLogs() {
  return useQuery<RolloverLog[]>({
    queryKey: ["rollover-logs"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: RolloverLog[];
      }>("/academic-years/rollover/logs");
      return data.data ?? [];
    },
  });
}
