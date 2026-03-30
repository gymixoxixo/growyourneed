import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface EnrollmentLead {
  id: string;
  school_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  grade_level: string | null;
  stage: "inquiry" | "contacted" | "toured" | "applied" | "enrolled" | "lost";
  source: string | null;
  notes: string | null;
  assigned_to: string | null;
  expected_year: string | null;
  created_at: string;
  updated_at: string;
  assigned_name?: string;
}

interface FunnelStats {
  by_stage: Record<string, number>;
  total: number;
  conversion_rate: number;
}

interface CreateLeadPayload {
  name: string;
  email?: string;
  phone?: string;
  grade_level?: string;
  stage?: "inquiry" | "contacted" | "toured" | "applied" | "enrolled" | "lost";
  source?: string;
  notes?: string;
  assigned_to?: string;
  expected_year?: string;
}

interface UpdateLeadPayload extends Partial<CreateLeadPayload> {
  id: string;
}

export function useEnrollmentLeads(filters?: { stage?: string }) {
  const params = new URLSearchParams();
  if (filters?.stage) params.set("stage", filters.stage);
  return useQuery({
    queryKey: ["enrollment-leads", filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: EnrollmentLead[];
      }>(`/admin/enrollment-funnel?${params.toString()}`);
      return data.data ?? [];
    },
  });
}

export function useEnrollmentFunnelStats() {
  return useQuery({
    queryKey: ["enrollment-funnel-stats"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: FunnelStats;
      }>("/admin/enrollment-funnel/stats");
      return data.data;
    },
  });
}

export function useCreateEnrollmentLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLeadPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/enrollment-funnel", payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enrollment-leads"] });
      qc.invalidateQueries({ queryKey: ["enrollment-funnel-stats"] });
    },
  });
}

export function useUpdateEnrollmentLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateLeadPayload) => {
      await apiClient.put(`/admin/enrollment-funnel/${id}`, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enrollment-leads"] });
      qc.invalidateQueries({ queryKey: ["enrollment-funnel-stats"] });
    },
  });
}

export function useDeleteEnrollmentLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/enrollment-funnel/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enrollment-leads"] });
      qc.invalidateQueries({ queryKey: ["enrollment-funnel-stats"] });
    },
  });
}
