import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type { SessionRegistryEntry } from "../../types/platform";

export interface GeneralSettings {
  school_name: string;
  contact_email: string;
  phone_number: string;
  address: string;
  academic_year: string;
}

export interface SecuritySettings {
  session_timeout_minutes: number;
  min_password_length: number;
  require_uppercase: boolean;
  require_numbers: boolean;
}

export interface LocalizationSettings {
  timezone: string;
  date_format: string;
  currency: string;
  language: string;
}

export interface UserPreferences {
  notifications: boolean;
  compact_mode: boolean;
  theme: string;
}

export interface AppearanceSettings {
  // Theme
  theme: string;
  primary_color: string;
  page_bg: string;
  border_radius: string;
  // Layout areas
  header_bg: string;
  header_text: string;
  subnav_bg: string;
  subnav_text: string;
  sidebar_bg: string;
  sidebar_text: string;
  sidebar_accent_bg: string;
  left_panel_bg: string;
  left_panel_text: string;
  footer_bg: string;
  footer_text: string;
  // Typography
  font_family: string;
  font_size_base: string;
  font_size_heading: string;
  font_size_small: string;
  font_weight_heading: string;
  line_height: string;
  // Content cards
  card_bg: string;
  card_text: string;
  card_border: string;
  card_radius: string;
  card_shadow: string;
  card_padding: string;
  // Content text colors
  content_heading_color: string;
  content_text_color: string;
  content_muted_color: string;
  content_link_color: string;
  // Layout
  content_density: string;
  content_max_width: string;
  sidebar_width: string;
  // Branding
  logo_url: string;
  favicon_url: string;
  // Status colors
  status_success: string;
  status_warning: string;
  status_danger: string;
  status_info: string;
  // Buttons
  button_primary_bg: string;
  button_primary_text: string;
  button_secondary_bg: string;
  button_secondary_text: string;
  button_danger_bg: string;
  button_danger_text: string;
  button_radius: string;
  // Inputs
  input_bg: string;
  input_border: string;
  input_focus_ring: string;
  input_radius: string;
  input_placeholder: string;
  // Tables
  table_header_bg: string;
  table_header_text: string;
  table_row_alt_bg: string;
  table_row_hover_bg: string;
  table_border: string;
  // Animation
  animations_enabled: string;
  animation_speed: string;
  // Login page
  login_bg_color: string;
  login_card_bg: string;
  login_card_shadow: string;
  // Custom CSS
  custom_css: string;
}

export function useGeneralSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "general"],
    queryFn: async () => {
      const response = await apiClient.get("/settings/general");
      return response.data as GeneralSettings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (newSettings: GeneralSettings) => {
      const response = await apiClient.post("/settings/general", newSettings);
      return response.data;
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
      const response = await apiClient.get("/settings/security");
      return response.data as SecuritySettings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (newSettings: Partial<SecuritySettings>) => {
      const response = await apiClient.post("/settings/security", newSettings);
      return response.data;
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
      const response = await apiClient.get("/settings/localization");
      return response.data as LocalizationSettings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (newSettings: LocalizationSettings) => {
      const response = await apiClient.post(
        "/settings/localization",
        newSettings,
      );
      return response.data;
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

// ── User Preferences ────────────────────────────────

export function usePreferences() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "preferences"],
    queryFn: async () => {
      const { data } = await apiClient.get("/settings/general/preferences");
      return data.data as UserPreferences;
    },
  });

  const mutation = useMutation({
    mutationFn: async (prefs: Partial<UserPreferences>) => {
      const { data } = await apiClient.post(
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

// ── Profile ─────────────────────────────────────────

export function useProfile() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data } = await apiClient.get("/auth/me");
      return data.data as {
        id: string;
        email: string;
        name: string;
        role: string;
        phone: string;
        avatar_url: string | null;
      };
    },
  });
}

// ── Change Password ─────────────────────────────────

export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const { data } = await apiClient.post("/auth/change-password", payload);
      return data;
    },
    onSuccess: () => toast.success("Password changed successfully"),
    onError: (err: ApiError) =>
      toast.error(err?.response?.data?.message || "Failed to change password"),
  });
}

// ── Login History ───────────────────────────────────

export function useLoginHistory() {
  return useQuery({
    queryKey: ["security", "login-history"],
    queryFn: async () => {
      const { data } = await apiClient.get("/settings/security/login-history");
      return data.data as Array<{
        id: string;
        user_id: string;
        action: string;
        details: string;
        ip_address: string;
        created_at: string;
      }>;
    },
  });
}

// ── Active Sessions ─────────────────────────────────

export function useActiveSessions() {
  return useQuery({
    queryKey: ["security", "sessions"],
    queryFn: async () => {
      const { data } = await apiClient.get("/settings/security/sessions");
      return data.data as SessionRegistryEntry[];
    },
  });
}

export function useRevokeActiveSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      await apiClient.delete(`/settings/security/sessions/${sessionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["security", "sessions"] });
      toast.success("Session revoked");
    },
    onError: () => toast.error("Failed to revoke session"),
  });
}

// ── DB Stats ────────────────────────────────────────

export function useDbStats() {
  return useQuery({
    queryKey: ["data", "stats"],
    queryFn: async () => {
      const { data } = await apiClient.get("/data/stats");
      return data.data as {
        engine: string;
        journal_mode: string;
        table_count: number;
        settings_count: number;
        db_size_bytes: number;
        multi_tenant: boolean;
      };
    },
  });
}

// ── Appearance Settings ─────────────────────────────

export function useAppearanceSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["settings", "appearance"],
    queryFn: async () => {
      const { data } = await apiClient.get("/settings/appearance");
      return data.data as AppearanceSettings;
    },
  });

  const mutation = useMutation({
    mutationFn: async (settings: Partial<AppearanceSettings>) => {
      const { data } = await apiClient.post("/settings/appearance", settings);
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

export function useUploadLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post(
        "/settings/appearance/logo",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data.data as { url: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Logo uploaded");
    },
    onError: () => toast.error("Failed to upload logo"),
  });
}

export function useDeleteLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete("/settings/appearance/logo");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Logo removed");
    },
    onError: () => toast.error("Failed to remove logo"),
  });
}

export function useUploadFavicon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post(
        "/settings/appearance/favicon",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data.data as { url: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Favicon uploaded");
    },
    onError: () => toast.error("Failed to upload favicon"),
  });
}

export function useResetAppearance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post("/settings/appearance/reset");
      return data.data as AppearanceSettings;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Appearance reset to defaults");
    },
    onError: () => toast.error("Failed to reset appearance"),
  });
}

export function useExportTheme() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.get("/settings/appearance/export");
      return data.data as Record<string, string>;
    },
    onError: () => toast.error("Failed to export theme"),
  });
}

export function useImportTheme() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (theme: Record<string, string>) => {
      const { data } = await apiClient.post(
        "/settings/appearance/import",
        theme,
      );
      return data.data as AppearanceSettings;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "appearance"] });
      toast.success("Theme imported successfully");
    },
    onError: () => toast.error("Invalid theme file"),
  });
}
