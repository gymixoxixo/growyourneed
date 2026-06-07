import { useMutation, useQuery } from "@tanstack/react-query";
import type {
  AdminActivityLog,
  AdminActivityLogFilters,
  AdminActivityLogListResponse,
  AdminActivityLogRecentFilters,
  AdminActivityLogRecentResponse,
} from "../../../shared/admin-activity-logs";
import type {
  AdminExportDownloadRequest,
  AdminExportDownloadResult,
  AdminExportHistoryItem,
} from "../../../shared/admin-exports";
import apiClient from "../../lib/api-client";
import {
  downloadBlob,
  getFilenameFromContentDisposition,
} from "../../lib/download-file";

interface ApiSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AuditLog = AdminActivityLog;
export type ActivityLogFilters = AdminActivityLogFilters;
export type RecentActivityLogFilters = AdminActivityLogRecentFilters;

export const adminActivityLogQueryKeys = {
  all: ["admin-activity-logs"] as const,
  list: (filters?: AdminActivityLogFilters) =>
    [
      "admin-activity-logs",
      "list",
      {
        page: filters?.page ?? 1,
        limit: filters?.limit ?? 50,
        action: filters?.action ?? "",
        entity_type: filters?.entity_type ?? "",
        entity_id: filters?.entity_id ?? "",
        user_id: filters?.user_id ?? "",
        search: filters?.search ?? "",
      },
    ] as const,
  recent: (filters?: AdminActivityLogRecentFilters) =>
    [
      "admin-activity-logs",
      "recent",
      {
        limit: filters?.limit ?? 10,
      },
    ] as const,
  exports: ["admin-activity-logs", "exports"] as const,
};

function activityLogParams(filters?: AdminActivityLogFilters) {
  const params: AdminActivityLogFilters = {};
  if (filters?.page) params.page = filters.page;
  if (filters?.limit) params.limit = filters.limit;
  if (filters?.action) params.action = filters.action;
  if (filters?.entity_type) params.entity_type = filters.entity_type;
  if (filters?.entity_id) params.entity_id = filters.entity_id;
  if (filters?.user_id) params.user_id = filters.user_id;
  if (filters?.search) params.search = filters.search;
  return params;
}

function recentActivityLogParams(filters?: AdminActivityLogRecentFilters) {
  const params: AdminActivityLogRecentFilters = {};
  if (filters?.limit) params.limit = filters.limit;
  return params;
}

export function useActivityLogList(filters?: AdminActivityLogFilters) {
  return useQuery<AdminActivityLogListResponse>({
    queryKey: adminActivityLogQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminActivityLogListResponse>(
        "/all-logs",
        { params: activityLogParams(filters) },
      );
      return data;
    },
  });
}

export function useActivityLogs(filters?: AdminActivityLogFilters) {
  return useQuery<AdminActivityLog[]>({
    queryKey: adminActivityLogQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminActivityLogListResponse>(
        "/all-logs",
        { params: activityLogParams(filters) },
      );
      return data.data;
    },
  });
}

export function useRecentLogs(filters?: AdminActivityLogRecentFilters) {
  return useQuery<AdminActivityLog[]>({
    queryKey: adminActivityLogQueryKeys.recent(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminActivityLogRecentResponse>(
        "/recent",
        { params: recentActivityLogParams(filters) },
      );
      return data.data;
    },
  });
}

export function useExportLogs() {
  return useQuery<AdminExportHistoryItem[]>({
    queryKey: adminActivityLogQueryKeys.exports,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiSuccessResponse<AdminExportHistoryItem[]>>(
          "/exports/history",
        );
      return data.data;
    },
  });
}

export function useDownloadAdminExport() {
  return useMutation<AdminExportDownloadResult, Error, AdminExportDownloadRequest>({
    mutationFn: async ({ type }) => {
      const response = await apiClient.get<Blob>(`/exports/${type}`, {
        responseType: "blob",
      });
      const contentDisposition = response.headers["content-disposition"];
      const filename = getFilenameFromContentDisposition(
        typeof contentDisposition === "string" ? contentDisposition : undefined,
        `${type}-export.csv`,
      );
      return downloadBlob(response.data, filename);
    },
  });
}
