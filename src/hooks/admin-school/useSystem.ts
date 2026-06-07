import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  BackupCreateResponse,
  BackupDeleteResponse,
  BackupListResponse,
  BackupRecord,
  DataManagementDeleteResult,
  IntegrationStatusListResponse,
  IntegrationStatus,
} from "../../../shared/data-management";
import type {
  SchoolSystemSettingInput,
  SchoolSystemSettingsMap,
  SchoolSystemSettingsResponse,
} from "../../../shared/school-settings";
import apiClient from "../../lib/api-client";
import {
  downloadBlob,
  getFilenameFromContentDisposition,
  type DownloadFileResult,
} from "../../lib/download-file";

export type SystemSettingsMap = SchoolSystemSettingsMap;

export interface BackupDownloadRequest {
  id: string;
  filename?: string;
}

export type DataDownloadResult = DownloadFileResult;

export const systemSettingsQueryKey = ["system-settings"] as const;
export const backupsQueryKey = ["backups"] as const;
export const integrationsQueryKey = ["integrations"] as const;

export function useSystemSettings() {
  return useQuery<SystemSettingsMap>({
    queryKey: systemSettingsQueryKey,
    queryFn: async () => {
      const { data } =
        await apiClient.get<SchoolSystemSettingsResponse>("/system");
      return data.data.reduce<SystemSettingsMap>((acc, setting) => {
        acc[setting.key] = setting.value;
        return acc;
      }, {});
    },
  });
}

export function useUpdateSystemSettings() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, SchoolSystemSettingInput[]>({
    mutationFn: async (settings) => {
      await apiClient.post("/system", { settings });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: systemSettingsQueryKey });
      toast.success("System settings saved");
    },
  });
}

export function useBackups() {
  return useQuery<BackupRecord[]>({
    queryKey: backupsQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.get<BackupListResponse>("/data/backups");
      return data.data;
    },
  });
}

export function useCreateBackup() {
  const queryClient = useQueryClient();
  return useMutation<BackupRecord, Error, void>({
    mutationFn: async () => {
      const { data } = await apiClient.post<BackupCreateResponse>(
        "/data/backups",
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: backupsQueryKey });
    },
  });
}

export function useDeleteBackup() {
  const queryClient = useQueryClient();
  return useMutation<DataManagementDeleteResult, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<BackupDeleteResponse>(
        `/data/backups/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: backupsQueryKey });
      toast.success("Backup deleted");
    },
    onError: () => toast.error("Failed to delete backup"),
  });
}

export function useExportSchoolData() {
  return useMutation<DataDownloadResult, Error, void>({
    mutationFn: async () => {
      const response = await apiClient.get<Blob>("/data/export-all", {
        responseType: "blob",
      });
      const contentDisposition = response.headers["content-disposition"];
      const filename = getFilenameFromContentDisposition(
        typeof contentDisposition === "string" ? contentDisposition : undefined,
        "school-data-export.json",
      );
      return downloadBlob(response.data, filename);
    },
  });
}

export function useDownloadBackup() {
  return useMutation<DataDownloadResult, Error, BackupDownloadRequest>({
    mutationFn: async ({ id, filename }) => {
      const response = await apiClient.get<Blob>(
        `/data/backups/${id}/download`,
        {
          responseType: "blob",
        },
      );
      const contentDisposition = response.headers["content-disposition"];
      const resolvedFilename = getFilenameFromContentDisposition(
        typeof contentDisposition === "string" ? contentDisposition : undefined,
        filename || `backup-${id}.json`,
      );
      return downloadBlob(response.data, resolvedFilename);
    },
  });
}

export function useIntegrations() {
  return useQuery<IntegrationStatus[]>({
    queryKey: integrationsQueryKey,
    queryFn: async () => {
      const { data } =
        await apiClient.get<IntegrationStatusListResponse>(
          "/data/integrations",
        );
      return data.data;
    },
  });
}
