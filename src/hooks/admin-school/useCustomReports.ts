import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminCustomReport,
  AdminCustomReportCreatePayload,
  AdminCustomReportDeleteResponse,
  AdminCustomReportListResponse,
  AdminCustomReportResponse,
  AdminCustomReportRunOptions,
  AdminCustomReportRunResponse,
  AdminCustomReportRunResult,
  AdminCustomReportUpdatePayload,
  AdminCustomReportConfig,
  AdminCustomReportDataset,
  AdminCustomReportQueryType,
} from "../../../shared/admin-custom-reports";
import apiClient from "../../lib/api-client";
import {
  downloadBlob,
  getFilenameFromContentDisposition,
  type DownloadFileResult,
} from "../../lib/download-file";

export type ReportDataset = AdminCustomReportDataset;
export type QueryType = AdminCustomReportQueryType;
export type ReportConfig = AdminCustomReportConfig;
export type CustomReport = AdminCustomReport;
export type ReportRunResult = AdminCustomReportRunResult;
export type CreateReportPayload = AdminCustomReportCreatePayload;
export type UpdateReportPayload = AdminCustomReportUpdatePayload;

export const customReportsQueryKeys = {
  root: ["custom-reports"] as const,
  list: () => ["custom-reports", "list"] as const,
  detail: (id: string) => ["custom-reports", "detail", id] as const,
};

export function useCustomReports() {
  return useQuery<AdminCustomReport[]>({
    queryKey: customReportsQueryKeys.list(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminCustomReportListResponse>("/custom-reports");
      return data.data;
    },
  });
}

export function useCustomReport(id: string) {
  return useQuery<AdminCustomReport>({
    queryKey: customReportsQueryKeys.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCustomReportResponse>(
        `/custom-reports/${id}`,
      );
      return data.data;
    },
    enabled: id.length > 0,
  });
}

export function useCreateCustomReport() {
  const queryClient = useQueryClient();
  return useMutation<AdminCustomReport, Error, AdminCustomReportCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminCustomReportResponse>(
        "/custom-reports",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: customReportsQueryKeys.root,
      }),
  });
}

export function useUpdateCustomReport() {
  const queryClient = useQueryClient();
  return useMutation<AdminCustomReport, Error, AdminCustomReportUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminCustomReportResponse>(
        `/custom-reports/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: customReportsQueryKeys.root,
      });
      queryClient.invalidateQueries({
        queryKey: customReportsQueryKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteCustomReport() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminCustomReportDeleteResponse>(
        `/custom-reports/${id}`,
      );
      return data.data.id;
    },
    onSuccess: (_deletedId, reportId) => {
      queryClient.invalidateQueries({
        queryKey: customReportsQueryKeys.root,
      });
      queryClient.removeQueries({
        queryKey: customReportsQueryKeys.detail(reportId),
      });
    },
  });
}

export function useRunReport() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminCustomReportRunResult,
    Error,
    AdminCustomReportRunOptions
  >({
    mutationFn: async ({ id, limit, use_cache }) => {
      const { data } = await apiClient.post<AdminCustomReportRunResponse>(
        `/custom-reports/${id}/run`,
        {},
        {
          params: {
            limit,
            use_cache,
          },
        },
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: customReportsQueryKeys.root,
      });
      queryClient.invalidateQueries({
        queryKey: customReportsQueryKeys.detail(variables.id),
      });
    },
  });
}

export function useExportReport() {
  return useMutation<DownloadFileResult, Error, { id: string; name: string }>({
    mutationFn: async ({ id, name }) => {
      const response = await apiClient.get<Blob>(`/custom-reports/${id}/export`, {
        responseType: "blob",
      });
      const contentDisposition = response.headers["content-disposition"];
      const filename = getFilenameFromContentDisposition(
        typeof contentDisposition === "string" ? contentDisposition : undefined,
        `${name}.csv`,
      );
      return downloadBlob(response.data, filename);
    },
  });
}
