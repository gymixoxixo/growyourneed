import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface AtRiskFlag {
  id: string;
  student_id: string;
  school_id: string;
  risk_level: "low" | "medium" | "high" | "critical";
  factors_json: string;
  triggered_at: string;
  resolved_at: string | null;
  status: "open" | "resolved" | "dismissed";
  notes: string | null;
  student_name?: string;
  student_number?: string;
}

interface AtRiskStudentContext {
  flags: AtRiskFlag[];
  attendance_stats: Array<{ status: string; count: number }>;
  grade_average: number | null;
}

interface AtRiskStats {
  total: number;
  open: number;
  resolved: number;
  dismissed: number;
  by_level: Record<string, number>;
}

interface CreateAtRiskFlagPayload {
  student_id: string;
  risk_level: "low" | "medium" | "high" | "critical";
  factors: string[];
  notes?: string;
}

export function useAtRiskFlags() {
  return useQuery({
    queryKey: ["at-risk-flags"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AtRiskFlag[];
      }>("/admin/at-risk");
      return data.data ?? [];
    },
  });
}

export function useAtRiskStats() {
  return useQuery({
    queryKey: ["at-risk-stats"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AtRiskStats;
      }>("/admin/at-risk/stats");
      return data.data;
    },
  });
}

export function useStudentAtRiskContext(studentId: string) {
  return useQuery({
    queryKey: ["at-risk-student", studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AtRiskStudentContext;
      }>(`/admin/at-risk/student/${studentId}`);
      return data.data;
    },
    enabled: !!studentId,
  });
}

export function useCreateAtRiskFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAtRiskFlagPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/at-risk", payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["at-risk-flags"] });
      qc.invalidateQueries({ queryKey: ["at-risk-stats"] });
    },
  });
}

export function useUpdateAtRiskFlagStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      notes,
    }: {
      id: string;
      status: "open" | "resolved" | "dismissed";
      notes?: string;
    }) => {
      await apiClient.patch(`/admin/at-risk/${id}`, { status, notes });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["at-risk-flags"] });
      qc.invalidateQueries({ queryKey: ["at-risk-stats"] });
    },
  });
}
