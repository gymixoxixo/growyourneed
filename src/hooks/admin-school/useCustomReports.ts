import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

// ── Types ────────────────────────────────────────────────────────────────────

export type ReportDataset =
  | "students"
  | "attendance"
  | "invoices"
  | "grades"
  | "users"
  | "enrollments";

export type QueryType = "tabular" | "chart" | "kpi" | "crosstab";

export interface ReportConfig {
  dataset: ReportDataset;
  columns: string[];
  filters?: Record<string, string | number>;
  group_by?: string;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  limit?: number;
}

export interface CustomReport {
  id: string;
  name: string;
  description: string | null;
  query_type: QueryType;
  config_json: ReportConfig;
  author: string | null;
  school_id: string;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportRunResult {
  rows: Record<string, unknown>[];
  row_count: number;
  from_cache: boolean;
  last_run_at: string;
}

export interface CreateReportPayload {
  name: string;
  description?: string;
  query_type?: QueryType;
  config_json: ReportConfig;
}

// ── Queries ──────────────────────────────────────────────────────────────────

export function useCustomReports() {
  return useQuery<CustomReport[]>({
    queryKey: ["custom-reports"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CustomReport[];
      }>("/custom-reports");
      return data.data;
    },
  });
}

export function useCustomReport(id: string) {
  return useQuery<CustomReport>({
    queryKey: ["custom-reports", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CustomReport;
      }>(`/custom-reports/${id}`);
      return data.data;
    },
    enabled: Boolean(id),
  });
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export function useCreateCustomReport() {
  const queryClient = useQueryClient();
  return useMutation<CustomReport, Error, CreateReportPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: CustomReport;
      }>("/custom-reports", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["custom-reports"] }),
  });
}

export function useUpdateCustomReport() {
  const queryClient = useQueryClient();
  return useMutation<
    CustomReport,
    Error,
    { id: string } & CreateReportPayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<{
        status: string;
        data: CustomReport;
      }>(`/custom-reports/${id}`, payload);
      return data.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["custom-reports"] });
      queryClient.invalidateQueries({ queryKey: ["custom-reports", vars.id] });
    },
  });
}

export function useDeleteCustomReport() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/custom-reports/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["custom-reports"] }),
  });
}

export function useRunReport() {
  const queryClient = useQueryClient();
  return useMutation<ReportRunResult, Error, { id: string; limit?: number }>({
    mutationFn: async ({ id, limit }) => {
      const params = limit ? `?limit=${limit}` : "";
      const { data } = await apiClient.post<{
        status: string;
        data: ReportRunResult;
      }>(`/custom-reports/${id}/run${params}`);
      return data.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["custom-reports"] });
      queryClient.invalidateQueries({ queryKey: ["custom-reports", vars.id] });
    },
  });
}

export function useExportReport() {
  return useMutation<void, Error, { id: string; name: string }>({
    mutationFn: async ({ id, name }) => {
      const response = await apiClient.get(`/custom-reports/${id}/export`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data as BlobPart]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${name}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    },
  });
}