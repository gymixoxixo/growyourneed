import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  AccountProfile,
  AccountProfileResponse,
  AccountProfileStats,
  AccountProfileStatsResponse,
  AccountProfileUpdatePayload,
  AvatarUploadResponse,
} from "../../../shared/account-profile";
import type {
  AppearanceSettings,
  AppearanceSettingsResponse,
  AppearanceSettingsUpdatePayload,
  AppearanceStatusResponse,
  AppearanceThemeExportDownloadResult,
  AppearanceThemeExportResponse,
  AppearanceThemeImportPayload,
  AppearanceThemeImportResponse,
  AppearanceUploadResponse,
} from "../../../shared/appearance";
import type {
  DataManagementDbStatsResponse,
  DbStats,
} from "../../../shared/data-management";
import type {
  PlatformSuccessResponse,
  SessionRegistryEntry,
} from "../../../shared/platform";
import type {
  SchoolGeneralSettings,
  SchoolGeneralSettingsResponse,
  SchoolLocalizationSettings,
  SchoolLocalizationSettingsResponse,
  SchoolLoginHistoryEntry,
  SchoolLoginHistoryResponse,
  SchoolSecuritySettings,
  SchoolSecuritySettingsResponse,
  SchoolSettingsStatusResponse,
  SchoolUserPreferences,
  SchoolUserPreferencesResponse,
} from "../../../shared/school-settings";
import apiClient from "../../lib/api-client";
import { mergeStoredUser } from "../../lib/auth-session";
import {
  downloadBlob,
  getFilenameFromContentDisposition,
} from "../../lib/download-file";
import type { ApiError } from "../../types";

export type { AppearanceSettings } from "../../../shared/appearance";
export type {
  AppearanceSettingsUpdatePayload,
  AppearanceThemeExportDownloadResult,
  AppearanceThemeImportPayload,
} from "../../../shared/appearance";
export type GeneralSettings = SchoolGeneralSettings;
export type LocalizationSettings = SchoolLocalizationSettings;
export type SecuritySettings = SchoolSecuritySettings;
export type UserPreferences = SchoolUserPreferences;
export type LoginHistoryEntry = SchoolLoginHistoryEntry;
export type AdminProfile = AccountProfile;
export type AdminProfileResponse = AccountProfileResponse;
export type AdminProfileStats = AccountProfileStats;
export type AdminProfileUpdatePayload = AccountProfileUpdatePayload;

export const adminProfileQueryKey = ["me"] as const;
export const adminProfileStatsQueryKey = ["me-stats"] as const;

const getApiErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

export function useGeneralSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "general"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<SchoolGeneralSettingsResponse>(
          "/settings/general",
        );
      return data.data;
    },
  });

  const mutation = useMutation({
    mutationFn: async (newSettings: GeneralSettings) => {
      const { data } = await apiClient.post<SchoolSettingsStatusResponse>(
        "/settings/general",
        newSettings,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "general"] });
      toast.success("Settings saved");
    },
    onError: () => toast.error("Failed to save settings"),
  });

  return {
    ...query,
    updateSettings: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}

export function useSecuritySettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "security"],
    queryFn: async () => {
      const { data } = await apiClient.get<SchoolSecuritySettingsResponse>(
        "/settings/security",
      );
      return data.data;
    },
  });

  const mutation = useMutation({
    mutationFn: async (newSettings: Partial<SecuritySettings>) => {
      const { data } = await apiClient.post<SchoolSettingsStatusResponse>(
        "/settings/security",
        newSettings,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "security"] });
      toast.success("Security settings saved");
    },
    onError: () => toast.error("Failed to save security settings"),
  });

  return {
    ...query,
    updateSettings: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}

export function useLocalizationSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "localization"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<SchoolLocalizationSettingsResponse>(
          "/settings/localization",
        );
      return data.data;
    },
  });

  const mutation = useMutation({
    mutationFn: async (newSettings: LocalizationSettings) => {
      const { data } = await apiClient.post<SchoolSettingsStatusResponse>(
        "/settings/localization",
        newSettings,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "localization"] });
      toast.success("Localization settings saved");
    },
    onError: () => toast.error("Failed to save localization settings"),
  });

  return {
    ...query,
    updateSettings: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}

// User preferences
export function usePreferences() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "preferences"],
    queryFn: async () => {
      const { data } = await apiClient.get<SchoolUserPreferencesResponse>(
        "/settings/general/preferences",
      );
      return data.data;
    },
  });

  const mutation = useMutation({
    mutationFn: async (prefs: Partial<UserPreferences>) => {
      const { data } = await apiClient.post<SchoolSettingsStatusResponse>(
        "/settings/general/preferences",
        prefs,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "preferences"] });
    },
    onError: () => toast.error("Failed to save preferences"),
  });

  return {
    ...query,
    updatePreferences: mutation.mutate,
    isSaving: mutation.isPending,
  };
}

// Profile
export function useProfile() {
  return useQuery<AdminProfile>({
    queryKey: adminProfileQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminProfileResponse>("/auth/me");
      return data.data;
    },
  });
}

export function useProfileStats() {
  return useQuery<AdminProfileStats>({
    queryKey: adminProfileStatsQueryKey,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AccountProfileStatsResponse>("/auth/me/stats");
      return data.data;
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation<AdminProfile, ApiError, AdminProfileUpdatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.patch<AdminProfileResponse>(
        "/auth/me",
        payload,
      );
      return data.data;
    },
    onSuccess: (profile) => {
      mergeStoredUser(profile);
      queryClient.invalidateQueries({ queryKey: adminProfileQueryKey });
      queryClient.invalidateQueries({ queryKey: adminProfileStatsQueryKey });
    },
  });
}

export function useUploadProfileAvatar() {
  const queryClient = useQueryClient();

  return useMutation<AdminProfile, ApiError, File>({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      const uploadResponse = await apiClient.post<AvatarUploadResponse>(
        "/uploads/avatars",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      const profileResponse = await apiClient.patch<AdminProfileResponse>(
        "/auth/me",
        {
          avatar_url: uploadResponse.data.data.url,
        },
      );

      return profileResponse.data.data;
    },
    onSuccess: (profile) => {
      mergeStoredUser(profile);
      queryClient.invalidateQueries({ queryKey: adminProfileQueryKey });
      queryClient.invalidateQueries({ queryKey: adminProfileStatsQueryKey });
    },
  });
}

export { getApiErrorMessage as getAdminSettingsApiErrorMessage };

// Change password
export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const { data } = await apiClient.post<SchoolSettingsStatusResponse>(
        "/auth/change-password",
        payload,
      );
      return data;
    },
    onSuccess: () => toast.success("Password changed successfully"),
    onError: (err: ApiError) =>
      toast.error(err?.response?.data?.message || "Failed to change password"),
  });
}

// Login history
export function useLoginHistory() {
  return useQuery({
    queryKey: ["security", "login-history"],
    queryFn: async () => {
      const { data } = await apiClient.get<SchoolLoginHistoryResponse>(
        "/settings/security/login-history",
      );
      return data.data;
    },
  });
}

// Active sessions
export function useActiveSessions() {
  return useQuery({
    queryKey: ["security", "sessions"],
    queryFn: async () => {
      const { data } = await apiClient.get<
        PlatformSuccessResponse<SessionRegistryEntry[]>
      >("/settings/security/sessions");
      return data.data;
    },
  });
}

export function useRevokeActiveSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.delete<SchoolSettingsStatusResponse>(
        `/settings/security/sessions/${sessionId}`,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["security", "sessions"] });
      toast.success("Session revoked");
    },
    onError: () => toast.error("Failed to revoke session"),
  });
}

// DB stats
export function useDbStats() {
  return useQuery<DbStats>({
    queryKey: ["data", "stats"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<DataManagementDbStatsResponse>("/data/stats");
      return data.data;
    },
  });
}

// Appearance settings
export function useAppearanceSettings(): UseQueryResult<
  AppearanceSettings,
  Error
> & {
  updateAppearance: (settings: AppearanceSettingsUpdatePayload) => void;
  isUpdating: boolean;
} {
  const queryClient = useQueryClient();

  const query = useQuery<AppearanceSettings>({
    queryKey: ["settings", "appearance"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AppearanceSettingsResponse>("/settings/appearance");
      return data.data;
    },
  });

  const mutation = useMutation({
    mutationFn: async (settings: AppearanceSettingsUpdatePayload) => {
      const { data } = await apiClient.post<AppearanceStatusResponse>(
        "/settings/appearance",
        settings,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Appearance saved");
    },
    onError: () => toast.error("Failed to save appearance"),
  });

  return {
    ...query,
    updateAppearance: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}

export function useUploadLogo(): UseMutationResult<
  AppearanceUploadResponse["data"],
  Error,
  File
> {
  const queryClient = useQueryClient();
  return useMutation<AppearanceUploadResponse["data"], Error, File>({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post<AppearanceUploadResponse>(
        "/settings/appearance/logo",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Logo uploaded");
    },
    onError: () => toast.error("Failed to upload logo"),
  });
}

export function useDeleteLogo(): UseMutationResult<
  AppearanceStatusResponse,
  Error,
  void
> {
  const queryClient = useQueryClient();
  return useMutation<AppearanceStatusResponse, Error, void>({
    mutationFn: async () => {
      const { data } = await apiClient.delete<AppearanceStatusResponse>(
        "/settings/appearance/logo",
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Logo removed");
    },
    onError: () => toast.error("Failed to remove logo"),
  });
}

export function useUploadFavicon(): UseMutationResult<
  AppearanceUploadResponse["data"],
  Error,
  File
> {
  const queryClient = useQueryClient();
  return useMutation<AppearanceUploadResponse["data"], Error, File>({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post<AppearanceUploadResponse>(
        "/settings/appearance/favicon",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Favicon uploaded");
    },
    onError: () => toast.error("Failed to upload favicon"),
  });
}

export function useResetAppearance(): UseMutationResult<
  AppearanceSettings,
  Error,
  void
> {
  const queryClient = useQueryClient();
  return useMutation<AppearanceSettings, Error, void>({
    mutationFn: async () => {
      const { data } = await apiClient.post<AppearanceSettingsResponse>(
        "/settings/appearance/reset",
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Appearance reset to defaults");
    },
    onError: () => toast.error("Failed to reset appearance"),
  });
}

export function useExportTheme(): UseMutationResult<
  AppearanceThemeExportDownloadResult,
  Error,
  void
> {
  return useMutation<AppearanceThemeExportDownloadResult, Error, void>({
    mutationFn: async () => {
      const response = await apiClient.get<AppearanceThemeExportResponse>(
        "/settings/appearance/export",
      );
      const contentDisposition = response.headers["content-disposition"];
      const filename = getFilenameFromContentDisposition(
        typeof contentDisposition === "string" ? contentDisposition : undefined,
        `theme-${new Date().toISOString().slice(0, 10)}.json`,
      );
      const blob = new Blob([JSON.stringify(response.data.data, null, 2)], {
        type: "application/json",
      });
      return downloadBlob(blob, filename);
    },
    onSuccess: () => toast.success("Theme exported"),
    onError: () => toast.error("Failed to export theme"),
  });
}

export function useImportTheme(): UseMutationResult<
  AppearanceSettings,
  Error,
  AppearanceThemeImportPayload
> {
  const queryClient = useQueryClient();
  return useMutation<AppearanceSettings, Error, AppearanceThemeImportPayload>({
    mutationFn: async (theme) => {
      const { data } = await apiClient.post<AppearanceThemeImportResponse>(
        "/settings/appearance/import",
        theme,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Theme imported successfully");
    },
    onError: () => toast.error("Invalid theme file"),
  });
}
