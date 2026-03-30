import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface ComplianceReport {
  id: string;
  school_id: string;
  report_type: string;
  report_year: string;
  generated_by: string;
  generated_at: string;
  file_url: string | null;
  status: "pending" | "generated" | "submitted" | "error";
  submitted_at: string | null;
  notes: string | null;
  generated_by_name?: string;
}

interface GenerateReportPayload {
  report_type: string;
  report_year: string;
  notes?: string;
}

export function useComplianceReports() {
  return useQuery({
    queryKey: ["compliance-reports"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ComplianceReport[];
      }>("/admin/compliance");
      return data.data ?? [];
    },
  });
}

export function useComplianceReportTypes() {
  return useQuery({
    queryKey: ["compliance-report-types"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: string[];
      }>("/admin/compliance/report-types");
      return data.data ?? [];
    },
    staleTime: Infinity,
  });
}

export function useGenerateComplianceReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GenerateReportPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/compliance/generate", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["compliance-reports"] }),
  });
}

export function useSubmitComplianceReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/admin/compliance/${id}/submit`, {});
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["compliance-reports"] }),
  });
}
