import {
  CaseSensitive,
  CircleDot,
  Code2,
  Columns3,
  Download,
  FormInput,
  Image,
  LayoutGrid,
  Loader2,
  LogIn,
  Monitor,
  Moon,
  Paintbrush,
  Palette,
  PanelBottom,
  PanelLeft,
  PanelTop,
  RotateCcw,
  Save,
  Settings2,
  Sidebar,
  SquareAsterisk,
  Sun,
  Table2,
  Trash2,
  Type,
  Upload,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  AppearanceSettings,
  useAppearanceSettings,
  useDeleteLogo,
  useExportTheme,
  useImportTheme,
  useResetAppearance,
  useUploadFavicon,
  useUploadLogo,
} from "../../../../hooks/admin-school/useSettings";
import {
  appearanceThemeImportKeys,
  type AppearanceThemeImportPayload,
} from "../../../../../shared/appearance";

/* ─── Font Options ────────────────────────────────────── */
const FONTS = [
  { value: "Inter", label: "Inter" },
  { value: "system-ui", label: "System Default" },
  { value: "Georgia", label: "Georgia (Serif)" },
  { value: "Menlo", label: "Menlo (Mono)" },
  { value: "Roboto", label: "Roboto" },
  { value: "Poppins", label: "Poppins" },
  { value: "Nunito", label: "Nunito" },
  { value: "Cairo", label: "Cairo (Arabic)" },
];

/* ─── Radius Options ─────────────────────────────────── */
const RADIUS_OPTIONS = [
  { value: "0", label: "Sharp" },
  { value: "8", label: "Subtle" },
  { value: "16", label: "Rounded" },
  { value: "24", label: "Pill" },
];

/* ─── Shadow Options ─────────────────────────────────── */
const SHADOW_OPTIONS = [
  { value: "none", label: "None", css: "none" },
  { value: "sm", label: "Small", css: "0 1px 2px rgba(0,0,0,0.05)" },
  { value: "md", label: "Medium", css: "0 4px 6px -1px rgba(0,0,0,0.1)" },
  { value: "lg", label: "Large", css: "0 10px 15px -3px rgba(0,0,0,0.1)" },
];

/* ─── Density Options ────────────────────────────────── */
const DENSITY_OPTIONS = [
  { value: "compact", label: "Compact", spacing: "12" },
  { value: "comfortable", label: "Comfortable", spacing: "24" },
  { value: "spacious", label: "Spacious", spacing: "32" },
];

/* ─── Theme Presets ──────────────────────────────────── */
const PRESET_THEMES: { name: string; colors: Partial<AppearanceSettings> }[] = [
  {
    name: "Default Indigo",
    colors: {
      primary_color: "#4F46E5",
      page_bg: "#F4F5F7",
      header_bg: "#FFFFFF",
      header_text: "#1F2937",
      subnav_bg: "#1e3a5f",
      subnav_text: "#FFFFFF",
      sidebar_bg: "#FFFFFF",
      sidebar_text: "#6B7280",
      sidebar_accent_bg: "#162d4a",
      left_panel_bg: "#1e3a5f",
      left_panel_text: "#FFFFFF",
      footer_bg: "#FFFFFF",
      footer_text: "#6B7280",
      card_bg: "#FFFFFF",
      card_text: "#1F2937",
      card_border: "#E5E7EB",
      content_heading_color: "#111827",
      content_text_color: "#374151",
      content_muted_color: "#9CA3AF",
      content_link_color: "#4F46E5",
    },
  },
  {
    name: "Ocean Blue",
    colors: {
      primary_color: "#0369A1",
      page_bg: "#F0F9FF",
      header_bg: "#FFFFFF",
      header_text: "#0C4A6E",
      subnav_bg: "#075985",
      subnav_text: "#FFFFFF",
      sidebar_bg: "#FFFFFF",
      sidebar_text: "#64748B",
      sidebar_accent_bg: "#0C4A6E",
      left_panel_bg: "#0369A1",
      left_panel_text: "#FFFFFF",
      footer_bg: "#FFFFFF",
      footer_text: "#64748B",
      card_bg: "#FFFFFF",
      card_text: "#0C4A6E",
      card_border: "#BAE6FD",
      content_heading_color: "#0C4A6E",
      content_text_color: "#1E3A5F",
      content_muted_color: "#94A3B8",
      content_link_color: "#0369A1",
    },
  },
  {
    name: "Forest Green",
    colors: {
      primary_color: "#15803D",
      page_bg: "#F0FDF4",
      header_bg: "#FFFFFF",
      header_text: "#14532D",
      subnav_bg: "#166534",
      subnav_text: "#FFFFFF",
      sidebar_bg: "#FFFFFF",
      sidebar_text: "#6B7280",
      sidebar_accent_bg: "#14532D",
      left_panel_bg: "#15803D",
      left_panel_text: "#FFFFFF",
      footer_bg: "#FFFFFF",
      footer_text: "#6B7280",
      card_bg: "#FFFFFF",
      card_text: "#14532D",
      card_border: "#BBF7D0",
      content_heading_color: "#14532D",
      content_text_color: "#1F4D2E",
      content_muted_color: "#9CA3AF",
      content_link_color: "#15803D",
    },
  },
  {
    name: "Midnight Dark",
    colors: {
      primary_color: "#818CF8",
      page_bg: "#0F172A",
      header_bg: "#1E293B",
      header_text: "#E2E8F0",
      subnav_bg: "#334155",
      subnav_text: "#E2E8F0",
      sidebar_bg: "#1E293B",
      sidebar_text: "#94A3B8",
      sidebar_accent_bg: "#1E293B",
      left_panel_bg: "#334155",
      left_panel_text: "#E2E8F0",
      footer_bg: "#1E293B",
      footer_text: "#94A3B8",
      card_bg: "#1E293B",
      card_text: "#E2E8F0",
      card_border: "#334155",
      content_heading_color: "#F1F5F9",
      content_text_color: "#CBD5E1",
      content_muted_color: "#64748B",
      content_link_color: "#818CF8",
    },
  },
  {
    name: "Warm Sunset",
    colors: {
      primary_color: "#EA580C",
      page_bg: "#FFF7ED",
      header_bg: "#FFFFFF",
      header_text: "#7C2D12",
      subnav_bg: "#C2410C",
      subnav_text: "#FFFFFF",
      sidebar_bg: "#FFFFFF",
      sidebar_text: "#78716C",
      sidebar_accent_bg: "#9A3412",
      left_panel_bg: "#EA580C",
      left_panel_text: "#FFFFFF",
      footer_bg: "#FFFFFF",
      footer_text: "#78716C",
      card_bg: "#FFFFFF",
      card_text: "#7C2D12",
      card_border: "#FED7AA",
      content_heading_color: "#7C2D12",
      content_text_color: "#92400E",
      content_muted_color: "#A8A29E",
      content_link_color: "#EA580C",
    },
  },
  {
    name: "Rose Gold",
    colors: {
      primary_color: "#BE185D",
      page_bg: "#FFF1F2",
      header_bg: "#FFFFFF",
      header_text: "#881337",
      subnav_bg: "#9F1239",
      subnav_text: "#FFFFFF",
      sidebar_bg: "#FFFFFF",
      sidebar_text: "#6B7280",
      sidebar_accent_bg: "#881337",
      left_panel_bg: "#BE185D",
      left_panel_text: "#FFFFFF",
      footer_bg: "#FFFFFF",
      footer_text: "#6B7280",
      card_bg: "#FFFFFF",
      card_text: "#881337",
      card_border: "#FECDD3",
      content_heading_color: "#881337",
      content_text_color: "#9F1239",
      content_muted_color: "#9CA3AF",
      content_link_color: "#BE185D",
    },
  },
];

const appearanceThemeImportKeySet = new Set<string>(appearanceThemeImportKeys);

function isAppearanceThemeImportPayload(
  value: unknown,
): value is AppearanceThemeImportPayload {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const entries = Object.entries(value);
  if (entries.length === 0) {
    return false;
  }

  return entries.every(
    ([key, item]) =>
      appearanceThemeImportKeySet.has(key) && typeof item === "string",
  );
}

/* ─── Apply CSS variables globally ───────────────────── */

export function applyAppearanceVars(s: Partial<AppearanceSettings>) {
  const root = document.documentElement;
  const setV = (k: string, v: string | undefined) => {
    if (v) root.style.setProperty(k, v);
  };

  // Theme & global
  setV("--app-primary", s.primary_color);
  setV("--app-page-bg", s.page_bg);
  setV("--app-radius", s.border_radius ? `${s.border_radius}px` : undefined);

  // Layout areas
  setV("--app-header-bg", s.header_bg);
  setV("--app-header-text", s.header_text);
  setV("--app-subnav-bg", s.subnav_bg);
  setV("--app-subnav-text", s.subnav_text);
  setV("--app-sidebar-bg", s.sidebar_bg);
  setV("--app-sidebar-text", s.sidebar_text);
  setV("--app-sidebar-accent", s.sidebar_accent_bg);
  setV("--app-left-panel-bg", s.left_panel_bg);
  setV("--app-left-panel-text", s.left_panel_text);
  setV("--app-footer-bg", s.footer_bg);
  setV("--app-footer-text", s.footer_text);

  // Typography
  setV("--app-font", s.font_family);
  setV(
    "--app-font-size-base",
    s.font_size_base ? `${s.font_size_base}px` : undefined,
  );
  setV(
    "--app-font-size-heading",
    s.font_size_heading ? `${s.font_size_heading}px` : undefined,
  );
  setV(
    "--app-font-size-small",
    s.font_size_small ? `${s.font_size_small}px` : undefined,
  );
  setV("--app-font-weight-heading", s.font_weight_heading);
  setV("--app-line-height", s.line_height);

  // Cards
  setV("--app-card-bg", s.card_bg);
  setV("--app-card-text", s.card_text);
  setV("--app-card-border", s.card_border);
  setV("--app-card-radius", s.card_radius ? `${s.card_radius}px` : undefined);
  if (s.card_shadow) {
    const shadow = SHADOW_OPTIONS.find((o) => o.value === s.card_shadow);
    setV("--app-card-shadow", shadow?.css || "none");
  }
  setV(
    "--app-card-padding",
    s.card_padding ? `${s.card_padding}px` : undefined,
  );

  // Content text
  setV("--app-content-heading", s.content_heading_color);
  setV("--app-content-text", s.content_text_color);
  setV("--app-content-muted", s.content_muted_color);
  setV("--app-content-link", s.content_link_color);

  // Layout
  setV(
    "--app-content-max-width",
    s.content_max_width ? `${s.content_max_width}px` : undefined,
  );
  setV(
    "--app-sidebar-width",
    s.sidebar_width ? `${s.sidebar_width}px` : undefined,
  );
  if (s.content_density) {
    const density = DENSITY_OPTIONS.find((d) => d.value === s.content_density);
    setV("--app-content-gap", density ? `${density.spacing}px` : "24px");
  }

  // Apply font to body
  if (s.font_family)
    document.body.style.fontFamily = `${s.font_family}, sans-serif`;
  if (s.font_size_base) document.body.style.fontSize = `${s.font_size_base}px`;
  if (s.line_height) document.body.style.lineHeight = s.line_height;

  // Logo
  if (s.logo_url) setV("--app-logo", `url(${s.logo_url})`);

  // Status colors
  setV("--app-status-success", s.status_success);
  setV("--app-status-warning", s.status_warning);
  setV("--app-status-danger", s.status_danger);
  setV("--app-status-info", s.status_info);

  // Buttons
  setV("--app-btn-primary-bg", s.button_primary_bg);
  setV("--app-btn-primary-text", s.button_primary_text);
  setV("--app-btn-secondary-bg", s.button_secondary_bg);
  setV("--app-btn-secondary-text", s.button_secondary_text);
  setV("--app-btn-danger-bg", s.button_danger_bg);
  setV("--app-btn-danger-text", s.button_danger_text);
  setV(
    "--app-btn-radius",
    s.button_radius ? `${s.button_radius}px` : undefined,
  );

  // Inputs
  setV("--app-input-bg", s.input_bg);
  setV("--app-input-border", s.input_border);
  setV("--app-input-focus-ring", s.input_focus_ring);
  setV(
    "--app-input-radius",
    s.input_radius ? `${s.input_radius}px` : undefined,
  );
  setV("--app-input-placeholder", s.input_placeholder);

  // Tables
  setV("--app-table-header-bg", s.table_header_bg);
  setV("--app-table-header-text", s.table_header_text);
  setV("--app-table-row-alt", s.table_row_alt_bg);
  setV("--app-table-row-hover", s.table_row_hover_bg);
  setV("--app-table-border", s.table_border);

  // Animation
  if (s.animations_enabled === "false") {
    root.style.setProperty("--app-anim-duration", "0s");
  } else {
    setV(
      "--app-anim-duration",
      s.animation_speed ? `${s.animation_speed}s` : undefined,
    );
  }

  // Login page
  setV("--app-login-bg", s.login_bg_color);
  setV("--app-login-card-bg", s.login_card_bg);
  if (s.login_card_shadow) {
    const loginShadow = SHADOW_OPTIONS.find(
      (o) => o.value === s.login_card_shadow,
    );
    setV("--app-login-card-shadow", loginShadow?.css || "none");
  }

  // Custom CSS injection
  let styleEl = document.getElementById(
    "app-custom-css",
  ) as HTMLStyleElement | null;
  if (s.custom_css) {
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "app-custom-css";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = s.custom_css;
  } else if (styleEl) {
    styleEl.textContent = "";
  }
}

/* ─── Color Picker Component ─────────────────────────── */

function ColorInput({
  label,
  value,
  onChange,
  icon: Icon,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  icon?: React.ElementType;
}) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
      <div
        className="w-10 h-10 rounded-lg border-2 border-gray-200 cursor-pointer shrink-0 relative overflow-hidden shadow-sm"
        style={{ backgroundColor: value }}
      >
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          {Icon && <Icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
          <span className="text-sm font-medium text-gray-700 truncate">
            {label}
          </span>
        </div>
        <span className="text-xs text-gray-400 uppercase">{value}</span>
      </div>
    </div>
  );
}

/* ─── Range slider ───────────────────────────────────── */

function RangeInput({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-700">{label}</span>
        <span className="text-sm font-semibold text-indigo-600">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step || 1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-2 bg-gray-200 rounded-full appearance-none cursor-pointer accent-indigo-600"
      />
      <div className="flex justify-between text-[10px] text-gray-400 mt-1">
        <span>
          {min}
          {unit}
        </span>
        <span>
          {max}
          {unit}
        </span>
      </div>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────── */

export default function Appearance() {
  const { t } = useTranslation();
  const appearanceQuery = useAppearanceSettings();
  const {
    data: settings,
    isLoading,
    isError,
    updateAppearance,
    isUpdating,
  } = appearanceQuery;
  const uploadLogo = useUploadLogo();
  const deleteLogo = useDeleteLogo();
  const uploadFavicon = useUploadFavicon();
  const resetAppearance = useResetAppearance();
  const exportTheme = useExportTheme();
  const importTheme = useImportTheme();

  const [activeTab, setActiveTab] = useState("theme");
  const [local, setLocal] = useState<AppearanceSettings | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings && !local) setLocal(settings);
  }, [settings]);

  // Live preview
  useEffect(() => {
    if (local) applyAppearanceVars(local);
  }, [local]);

  const setVal = (key: keyof AppearanceSettings, value: string) => {
    setLocal((prev) => (prev ? { ...prev, [key]: value } : prev));
    setHasChanges(true);
  };

  const handleSave = () => {
    if (!local) return;
    updateAppearance(local);
    setHasChanges(false);
  };

  const handleReset = () => {
    resetAppearance.mutate(undefined, {
      onSuccess: (defaults) => {
        setLocal(defaults);
        setHasChanges(false);
        setShowResetConfirm(false);
      },
    });
  };

  const handlePreset = (preset: (typeof PRESET_THEMES)[0]) => {
    if (!local) return;
    setLocal({ ...local, ...preset.colors });
    setHasChanges(true);
    toast.success(`Applied "${preset.name}" preset`);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo must be under 5MB");
      return;
    }
    uploadLogo.mutate(file, {
      onSuccess: (data) =>
        setLocal((prev) => (prev ? { ...prev, logo_url: data.url } : prev)),
    });
  };

  const handleFaviconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Favicon must be under 2MB");
      return;
    }
    uploadFavicon.mutate(file, {
      onSuccess: (data) =>
        setLocal((prev) => (prev ? { ...prev, favicon_url: data.url } : prev)),
    });
  };

  const handleExportTheme = () => {
    exportTheme.mutate();
  };

  const handleImportTheme = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024) {
      toast.error("Theme file too large (max 50KB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = reader.result;
        if (typeof result !== "string") {
          toast.error("Could not read theme file");
          return;
        }
        const theme: unknown = JSON.parse(result);
        if (!isAppearanceThemeImportPayload(theme)) {
          toast.error("Invalid theme file format");
          return;
        }
        importTheme.mutate(theme, {
          onSuccess: (imported) => {
            setLocal(imported);
            setHasChanges(false);
          },
        });
      } catch {
        toast.error("Could not parse theme file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1e3a5f]" />
      </div>
    );
  if (isError) return <ErrorState />;
  if (!local) return null;

  const renderContent = () => {
    switch (activeTab) {
      /* ══════════════════ THEME TAB ══════════════════ */
      case "theme":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Palette className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.theme") || "Theme"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.theme_desc") ||
                    "Choose a base theme or preset."}
                </p>
              </div>
            </div>

            {/* Theme mode */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.mode") || "Mode"}
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {[
                  {
                    key: "light",
                    icon: Sun,
                    label: t("appearance.light") || "Light",
                  },
                  {
                    key: "dark",
                    icon: Moon,
                    label: t("appearance.dark") || "Dark",
                  },
                  {
                    key: "auto",
                    icon: Monitor,
                    label: t("appearance.auto") || "Auto",
                  },
                ].map((m) => (
                  <button
                    key={m.key}
                    onClick={() => setVal("theme", m.key)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                      local.theme === m.key
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 text-gray-500 hover:border-gray-300"
                    }`}
                  >
                    <m.icon className="w-6 h-6" />
                    <span className="text-sm font-medium">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Presets */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.presets") || "Color Presets"}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {PRESET_THEMES.map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => handlePreset(preset)}
                    className="group p-3 rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition-all text-start"
                  >
                    <div className="flex gap-1 mb-2">
                      {[
                        preset.colors.primary_color,
                        preset.colors.subnav_bg,
                        preset.colors.left_panel_bg,
                        preset.colors.page_bg,
                      ].map((c, i) => (
                        <div
                          key={i}
                          className="w-6 h-6 rounded-full border border-gray-200"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-medium text-gray-700 group-hover:text-indigo-700">
                      {preset.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Global colors + radius */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">
                {t("appearance.global") || "Global"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.primary_color") || "Primary Color"}
                  value={local.primary_color}
                  onChange={(v) => setVal("primary_color", v)}
                  icon={CircleDot}
                />
                <ColorInput
                  label={t("appearance.page_bg") || "Page Background"}
                  value={local.page_bg}
                  onChange={(v) => setVal("page_bg", v)}
                  icon={SquareAsterisk}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  {t("appearance.border_radius") || "Border Radius"}
                </label>
                <div className="flex gap-2">
                  {RADIUS_OPTIONS.map((r) => (
                    <button
                      key={r.value}
                      onClick={() => setVal("border_radius", r.value)}
                      className={`flex-1 py-2 px-3 text-sm font-medium rounded-lg border transition-all ${
                        local.border_radius === r.value
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                          : "border-gray-200 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      <div
                        className="w-6 h-6 mx-auto mb-1 border-2 border-current"
                        style={{ borderRadius: `${r.value}px` }}
                      />
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        );

      /* ══════════════════ COLORS TAB ══════════════════ */
      case "colors":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Paintbrush className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.colors") || "Colors"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.colors_desc") ||
                    "Fine-tune background and text colors for each area."}
                </p>
              </div>
            </div>

            {/* Header */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <PanelTop className="w-4 h-4" />{" "}
                {t("appearance.header") || "Header"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.background") || "Background"}
                  value={local.header_bg}
                  onChange={(v) => setVal("header_bg", v)}
                />
                <ColorInput
                  label={t("appearance.text_color") || "Text Color"}
                  value={local.header_text}
                  onChange={(v) => setVal("header_text", v)}
                />
              </div>
            </div>

            {/* Subnav */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <PanelTop className="w-4 h-4" />{" "}
                {t("appearance.subnav") || "Sub Navigation"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.background") || "Background"}
                  value={local.subnav_bg}
                  onChange={(v) => setVal("subnav_bg", v)}
                />
                <ColorInput
                  label={t("appearance.text_color") || "Text Color"}
                  value={local.subnav_text}
                  onChange={(v) => setVal("subnav_text", v)}
                />
              </div>
            </div>

            {/* Right Sidebar */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <Sidebar className="w-4 h-4" />{" "}
                {t("appearance.right_sidebar") || "Right Sidebar"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.background") || "Background"}
                  value={local.sidebar_bg}
                  onChange={(v) => setVal("sidebar_bg", v)}
                />
                <ColorInput
                  label={t("appearance.text_color") || "Text Color"}
                  value={local.sidebar_text}
                  onChange={(v) => setVal("sidebar_text", v)}
                />
                <ColorInput
                  label={t("appearance.accent_strip") || "Accent Strip"}
                  value={local.sidebar_accent_bg}
                  onChange={(v) => setVal("sidebar_accent_bg", v)}
                />
              </div>
            </div>

            {/* Left Panel */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <PanelLeft className="w-4 h-4" />{" "}
                {t("appearance.left_panel") || "Left Panel"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.background") || "Background"}
                  value={local.left_panel_bg}
                  onChange={(v) => setVal("left_panel_bg", v)}
                />
                <ColorInput
                  label={t("appearance.text_color") || "Text Color"}
                  value={local.left_panel_text}
                  onChange={(v) => setVal("left_panel_text", v)}
                />
              </div>
            </div>

            {/* Footer */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <PanelBottom className="w-4 h-4" />{" "}
                {t("appearance.footer") || "Footer Bar"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.background") || "Background"}
                  value={local.footer_bg}
                  onChange={(v) => setVal("footer_bg", v)}
                />
                <ColorInput
                  label={t("appearance.text_color") || "Text Color"}
                  value={local.footer_text}
                  onChange={(v) => setVal("footer_text", v)}
                />
              </div>
            </div>
          </>
        );

      /* ══════════════════ TYPOGRAPHY TAB ══════════════════ */
      case "typography":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Type className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.typography") || "Typography"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.typography_desc") ||
                    "Control fonts, sizes, and text weight."}
                </p>
              </div>
            </div>

            {/* Font family */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.font_family") || "Font Family"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FONTS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setVal("font_family", f.value)}
                    className={`p-4 rounded-xl border-2 text-start transition-all ${
                      local.font_family === f.value
                        ? "border-indigo-500 bg-indigo-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <span
                      className="text-lg font-semibold text-gray-900"
                      style={{ fontFamily: f.value }}
                    >
                      {f.label}
                    </span>
                    <p
                      className="text-sm text-gray-500 mt-1"
                      style={{ fontFamily: f.value }}
                    >
                      The quick brown fox jumps over the lazy dog.
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Font sizes */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.text_sizes") || "Text Sizes"}
              </h3>
              <div className="grid grid-cols-1 gap-3">
                <RangeInput
                  label={t("appearance.base_font_size") || "Base Font Size"}
                  value={local.font_size_base}
                  min={10}
                  max={20}
                  unit="px"
                  onChange={(v) => setVal("font_size_base", v)}
                />
                <RangeInput
                  label={t("appearance.heading_size") || "Heading Size"}
                  value={local.font_size_heading}
                  min={16}
                  max={40}
                  unit="px"
                  onChange={(v) => setVal("font_size_heading", v)}
                />
                <RangeInput
                  label={t("appearance.small_text_size") || "Small Text Size"}
                  value={local.font_size_small}
                  min={8}
                  max={14}
                  unit="px"
                  onChange={(v) => setVal("font_size_small", v)}
                />
              </div>
            </div>

            {/* Font weight & line height */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.font_style") || "Style"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <label className="text-sm font-medium text-gray-700 mb-2 block">
                    {t("appearance.heading_weight") || "Heading Weight"}
                  </label>
                  <div className="flex gap-2">
                    {[
                      { value: "400", label: "Normal" },
                      { value: "600", label: "Semi" },
                      { value: "700", label: "Bold" },
                      { value: "800", label: "Extra" },
                    ].map((w) => (
                      <button
                        key={w.value}
                        onClick={() => setVal("font_weight_heading", w.value)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                          local.font_weight_heading === w.value
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                            : "border-gray-200 text-gray-500 hover:border-gray-300"
                        }`}
                      >
                        <span style={{ fontWeight: Number(w.value) }}>
                          {w.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                <RangeInput
                  label={t("appearance.line_height") || "Line Height"}
                  value={local.line_height}
                  min={1}
                  max={2.5}
                  step={0.1}
                  unit=""
                  onChange={(v) => setVal("line_height", v)}
                />
              </div>
            </div>

            {/* Live Preview */}
            <div className="p-5 rounded-2xl border border-gray-200">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.preview") || "Preview"}
              </h3>
              <div
                style={{
                  fontFamily: `${local.font_family}, sans-serif`,
                  lineHeight: local.line_height,
                }}
              >
                <h2
                  style={{
                    fontSize: `${local.font_size_heading}px`,
                    fontWeight: Number(local.font_weight_heading),
                    color: local.content_heading_color,
                  }}
                >
                  Sample Heading Text
                </h2>
                <p
                  style={{
                    fontSize: `${local.font_size_base}px`,
                    color: local.content_text_color,
                  }}
                  className="mt-2"
                >
                  This is body text at the base font size. It shows how your
                  content will look with the selected typography settings.
                </p>
                <p
                  style={{
                    fontSize: `${local.font_size_small}px`,
                    color: local.content_muted_color,
                  }}
                  className="mt-1"
                >
                  This is small/caption text — used for labels, timestamps, and
                  secondary info.
                </p>
              </div>
            </div>
          </>
        );

      /* ══════════════════ CONTENT TAB ══════════════════ */
      case "content":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <CaseSensitive className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.content_text") || "Content & Cards"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.content_text_desc") ||
                    "Customize content area text colors and card styling."}
                </p>
              </div>
            </div>

            {/* Content text colors */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.content_colors") || "Text Colors"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.heading_color") || "Heading Color"}
                  value={local.content_heading_color}
                  onChange={(v) => setVal("content_heading_color", v)}
                />
                <ColorInput
                  label={t("appearance.body_text_color") || "Body Text Color"}
                  value={local.content_text_color}
                  onChange={(v) => setVal("content_text_color", v)}
                />
                <ColorInput
                  label={
                    t("appearance.muted_text_color") || "Muted / Caption Color"
                  }
                  value={local.content_muted_color}
                  onChange={(v) => setVal("content_muted_color", v)}
                />
                <ColorInput
                  label={t("appearance.link_color") || "Link / Accent Color"}
                  value={local.content_link_color}
                  onChange={(v) => setVal("content_link_color", v)}
                />
              </div>
            </div>

            {/* Card styling */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.card_style") || "Card Styling"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ColorInput
                  label={t("appearance.card_bg") || "Card Background"}
                  value={local.card_bg}
                  onChange={(v) => setVal("card_bg", v)}
                />
                <ColorInput
                  label={t("appearance.card_text_color") || "Card Text"}
                  value={local.card_text}
                  onChange={(v) => setVal("card_text", v)}
                />
                <ColorInput
                  label={t("appearance.card_border_color") || "Card Border"}
                  value={local.card_border}
                  onChange={(v) => setVal("card_border", v)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <RangeInput
                  label={t("appearance.card_radius") || "Card Radius"}
                  value={local.card_radius}
                  min={0}
                  max={32}
                  unit="px"
                  onChange={(v) => setVal("card_radius", v)}
                />
                <RangeInput
                  label={t("appearance.card_padding") || "Card Padding"}
                  value={local.card_padding}
                  min={8}
                  max={48}
                  unit="px"
                  onChange={(v) => setVal("card_padding", v)}
                />
              </div>
              <div className="mt-3">
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  {t("appearance.card_shadow") || "Card Shadow"}
                </label>
                <div className="flex gap-2">
                  {SHADOW_OPTIONS.map((s) => (
                    <button
                      key={s.value}
                      onClick={() => setVal("card_shadow", s.value)}
                      className={`flex-1 py-3 px-3 text-sm font-medium rounded-lg border transition-all ${
                        local.card_shadow === s.value
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                          : "border-gray-200 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Card Preview */}
            <div className="p-5 rounded-2xl border border-gray-200">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.preview") || "Preview"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  style={{
                    backgroundColor: local.card_bg,
                    color: local.card_text,
                    borderColor: local.card_border,
                    borderWidth: "1px",
                    borderStyle: "solid",
                    borderRadius: `${local.card_radius}px`,
                    boxShadow:
                      SHADOW_OPTIONS.find((o) => o.value === local.card_shadow)
                        ?.css || "none",
                    padding: `${local.card_padding}px`,
                  }}
                >
                  <h3
                    style={{
                      fontSize: `${local.font_size_heading}px`,
                      fontWeight: Number(local.font_weight_heading),
                      color: local.content_heading_color,
                    }}
                  >
                    Card Title
                  </h3>
                  <p
                    style={{
                      fontSize: `${local.font_size_base}px`,
                      color: local.content_text_color,
                    }}
                    className="mt-1"
                  >
                    Body text content inside a card component.
                  </p>
                  <p
                    style={{
                      fontSize: `${local.font_size_small}px`,
                      color: local.content_muted_color,
                    }}
                    className="mt-1"
                  >
                    Caption or timestamp
                  </p>
                  <a
                    style={{
                      fontSize: `${local.font_size_base}px`,
                      color: local.content_link_color,
                    }}
                    className="mt-2 inline-block underline cursor-pointer"
                  >
                    Action Link
                  </a>
                </div>
                <div
                  style={{
                    backgroundColor: local.card_bg,
                    color: local.card_text,
                    borderColor: local.card_border,
                    borderWidth: "1px",
                    borderStyle: "solid",
                    borderRadius: `${local.card_radius}px`,
                    boxShadow:
                      SHADOW_OPTIONS.find((o) => o.value === local.card_shadow)
                        ?.css || "none",
                    padding: `${local.card_padding}px`,
                  }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      className="w-10 h-10 rounded-full"
                      style={{ backgroundColor: local.primary_color }}
                    />
                    <div>
                      <h4
                        style={{
                          fontSize: `${local.font_size_base}px`,
                          fontWeight: 600,
                          color: local.content_heading_color,
                        }}
                      >
                        Student Name
                      </h4>
                      <span
                        style={{
                          fontSize: `${local.font_size_small}px`,
                          color: local.content_muted_color,
                        }}
                      >
                        Grade 10 • Section A
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <span
                      className="px-2 py-1 text-xs font-medium rounded-full"
                      style={{
                        backgroundColor: `${local.primary_color}20`,
                        color: local.primary_color,
                      }}
                    >
                      Active
                    </span>
                    <span
                      className="px-2 py-1 text-xs font-medium rounded-full"
                      style={{
                        backgroundColor: `${local.content_muted_color}20`,
                        color: local.content_muted_color,
                      }}
                    >
                      2024-2025
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        );

      /* ══════════════════ INPUTS & BUTTONS TAB ══════════════════ */
      case "inputs":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <FormInput className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.inputs_buttons") || "Inputs & Buttons"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.inputs_buttons_desc") ||
                    "Customize form inputs, buttons, and table styles across the app."}
                </p>
              </div>
            </div>

            {/* Button styling */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Zap className="w-4 h-4 text-indigo-400" />
                {t("appearance.button_style") || "Button Styling"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <ColorInput
                  label={t("appearance.btn_primary_bg") || "Primary Button BG"}
                  value={local.button_primary_bg}
                  onChange={(v) => setVal("button_primary_bg", v)}
                />
                <ColorInput
                  label={
                    t("appearance.btn_primary_text") || "Primary Button Text"
                  }
                  value={local.button_primary_text}
                  onChange={(v) => setVal("button_primary_text", v)}
                />
                <ColorInput
                  label={
                    t("appearance.btn_secondary_bg") || "Secondary Button BG"
                  }
                  value={local.button_secondary_bg}
                  onChange={(v) => setVal("button_secondary_bg", v)}
                />
                <ColorInput
                  label={
                    t("appearance.btn_secondary_text") ||
                    "Secondary Button Text"
                  }
                  value={local.button_secondary_text}
                  onChange={(v) => setVal("button_secondary_text", v)}
                />
                <ColorInput
                  label={t("appearance.btn_danger_bg") || "Danger Button BG"}
                  value={local.button_danger_bg}
                  onChange={(v) => setVal("button_danger_bg", v)}
                />
                <ColorInput
                  label={
                    t("appearance.btn_danger_text") || "Danger Button Text"
                  }
                  value={local.button_danger_text}
                  onChange={(v) => setVal("button_danger_text", v)}
                />
              </div>
              <RangeInput
                label={t("appearance.button_radius") || "Button Radius"}
                value={local.button_radius}
                min={0}
                max={24}
                unit="px"
                onChange={(v) => setVal("button_radius", v)}
              />
              {/* Button Preview */}
              <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 block">
                  Preview
                </span>
                <div className="flex flex-wrap gap-3">
                  <button
                    className="px-5 py-2.5 text-sm font-medium transition-colors"
                    style={{
                      backgroundColor: local.button_primary_bg,
                      color: local.button_primary_text,
                      borderRadius: `${local.button_radius}px`,
                    }}
                  >
                    Primary Action
                  </button>
                  <button
                    className="px-5 py-2.5 text-sm font-medium border transition-colors"
                    style={{
                      backgroundColor: local.button_secondary_bg,
                      color: local.button_secondary_text,
                      borderRadius: `${local.button_radius}px`,
                      borderColor: local.input_border,
                    }}
                  >
                    Secondary
                  </button>
                  <button
                    className="px-5 py-2.5 text-sm font-medium transition-colors"
                    style={{
                      backgroundColor: local.button_danger_bg,
                      color: local.button_danger_text,
                      borderRadius: `${local.button_radius}px`,
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>

            {/* Input styling */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <FormInput className="w-4 h-4 text-indigo-400" />
                {t("appearance.input_style") || "Input Fields"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <ColorInput
                  label={t("appearance.input_bg") || "Input Background"}
                  value={local.input_bg}
                  onChange={(v) => setVal("input_bg", v)}
                />
                <ColorInput
                  label={t("appearance.input_border") || "Input Border"}
                  value={local.input_border}
                  onChange={(v) => setVal("input_border", v)}
                />
                <ColorInput
                  label={t("appearance.input_focus") || "Focus Ring Color"}
                  value={local.input_focus_ring}
                  onChange={(v) => setVal("input_focus_ring", v)}
                />
                <ColorInput
                  label={
                    t("appearance.input_placeholder") || "Placeholder Color"
                  }
                  value={local.input_placeholder}
                  onChange={(v) => setVal("input_placeholder", v)}
                />
              </div>
              <RangeInput
                label={t("appearance.input_radius") || "Input Radius"}
                value={local.input_radius}
                min={0}
                max={16}
                unit="px"
                onChange={(v) => setVal("input_radius", v)}
              />
              {/* Input Preview */}
              <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 block">
                  Preview
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Type something..."
                    readOnly
                    className="px-3 py-2 text-sm border outline-none transition-all focus:ring-2"
                    style={{
                      backgroundColor: local.input_bg,
                      borderColor: local.input_border,
                      borderRadius: `${local.input_radius}px`,
                      color: local.content_text_color,
                    }}
                  />
                  <select
                    className="px-3 py-2 text-sm border outline-none"
                    style={{
                      backgroundColor: local.input_bg,
                      borderColor: local.input_border,
                      borderRadius: `${local.input_radius}px`,
                      color: local.content_text_color,
                    }}
                  >
                    <option>Select option...</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Table styling */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Table2 className="w-4 h-4 text-indigo-400" />
                {t("appearance.table_style") || "Data Tables"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <ColorInput
                  label={t("appearance.table_header_bg") || "Header Background"}
                  value={local.table_header_bg}
                  onChange={(v) => setVal("table_header_bg", v)}
                />
                <ColorInput
                  label={t("appearance.table_header_text") || "Header Text"}
                  value={local.table_header_text}
                  onChange={(v) => setVal("table_header_text", v)}
                />
                <ColorInput
                  label={t("appearance.table_alt_row") || "Alternating Row BG"}
                  value={local.table_row_alt_bg}
                  onChange={(v) => setVal("table_row_alt_bg", v)}
                />
                <ColorInput
                  label={t("appearance.table_hover") || "Row Hover BG"}
                  value={local.table_row_hover_bg}
                  onChange={(v) => setVal("table_row_hover_bg", v)}
                />
                <ColorInput
                  label={t("appearance.table_border") || "Table Borders"}
                  value={local.table_border}
                  onChange={(v) => setVal("table_border", v)}
                />
              </div>
              {/* Table Preview */}
              <div
                className="mt-4 rounded-xl border overflow-hidden"
                style={{ borderColor: local.table_border }}
              >
                <table className="w-full text-sm">
                  <thead>
                    <tr
                      style={{
                        backgroundColor: local.table_header_bg,
                        color: local.table_header_text,
                      }}
                    >
                      <th className="text-start p-3 font-semibold">Name</th>
                      <th className="text-start p-3 font-semibold">Grade</th>
                      <th className="text-start p-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["Alice Johnson", "Bob Smith", "Carol Davis"].map(
                      (name, i) => (
                        <tr
                          key={name}
                          className="transition-colors"
                          style={{
                            backgroundColor:
                              i % 2 === 1
                                ? local.table_row_alt_bg
                                : local.card_bg,
                            borderTop: `1px solid ${local.table_border}`,
                          }}
                          onMouseEnter={(e) =>
                            (e.currentTarget.style.backgroundColor =
                              local.table_row_hover_bg)
                          }
                          onMouseLeave={(e) =>
                            (e.currentTarget.style.backgroundColor =
                              i % 2 === 1
                                ? local.table_row_alt_bg
                                : local.card_bg)
                          }
                        >
                          <td
                            className="p-3"
                            style={{ color: local.content_text_color }}
                          >
                            {name}
                          </td>
                          <td
                            className="p-3"
                            style={{ color: local.content_muted_color }}
                          >
                            {["10A", "9B", "11C"][i]}
                          </td>
                          <td className="p-3">
                            <span
                              className="px-2 py-0.5 text-xs font-medium rounded-full"
                              style={{
                                backgroundColor: `${local.status_success}20`,
                                color: local.status_success,
                              }}
                            >
                              Active
                            </span>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        );

      /* ══════════════════ LAYOUT TAB ══════════════════ */
      case "layout":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Columns3 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.layout") || "Layout"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.layout_desc") ||
                    "Control spacing, density, and sizing of layout areas."}
                </p>
              </div>
            </div>

            {/* Density */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-indigo-400" />
                {t("appearance.density") || "Content Density"}
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {DENSITY_OPTIONS.map((d) => (
                  <button
                    key={d.value}
                    onClick={() => setVal("content_density", d.value)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                      local.content_density === d.value
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 text-gray-500 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex flex-col gap-1 items-center w-full">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="bg-current rounded-sm opacity-30"
                          style={{
                            width: "80%",
                            height:
                              d.value === "compact"
                                ? "4px"
                                : d.value === "comfortable"
                                  ? "6px"
                                  : "8px",
                            marginBottom: `${Number(d.spacing) / 6}px`,
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-medium">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sizing */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.sizing") || "Sizing"}
              </h3>
              <div className="grid grid-cols-1 gap-3">
                <RangeInput
                  label={
                    t("appearance.content_max_width") || "Content Max Width"
                  }
                  value={local.content_max_width}
                  min={800}
                  max={2000}
                  step={50}
                  unit="px"
                  onChange={(v) => setVal("content_max_width", v)}
                />
                <RangeInput
                  label={t("appearance.sidebar_width") || "Sidebar Width"}
                  value={local.sidebar_width}
                  min={56}
                  max={120}
                  step={4}
                  unit="px"
                  onChange={(v) => setVal("sidebar_width", v)}
                />
              </div>
            </div>

            {/* Layout preview */}
            <div className="p-5 rounded-2xl border border-gray-200">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.preview") || "Preview"}
              </h3>
              <div
                className="border border-gray-300 rounded-lg overflow-hidden"
                style={{
                  maxWidth: "100%",
                  height: "180px",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {/* Mini header */}
                <div
                  style={{
                    backgroundColor: local.header_bg,
                    height: "24px",
                    borderBottom: `1px solid ${local.card_border}`,
                    display: "flex",
                    alignItems: "center",
                    padding: "0 8px",
                  }}
                >
                  <div
                    style={{
                      backgroundColor: local.subnav_bg,
                      borderRadius: "4px",
                      height: "14px",
                      width: "120px",
                    }}
                  />
                </div>
                <div className="flex flex-1 min-h-0">
                  {/* Mini content */}
                  <div
                    style={{
                      flex: 1,
                      padding: `${Number(local.card_padding) / 3}px`,
                      backgroundColor: local.page_bg,
                      display: "flex",
                      flexDirection: "column",
                      gap: `${Number(DENSITY_OPTIONS.find((d) => d.value === local.content_density)?.spacing || "24") / 3}px`,
                    }}
                  >
                    {[0, 1].map((i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: local.card_bg,
                          border: `1px solid ${local.card_border}`,
                          borderRadius: `${Number(local.card_radius) / 2}px`,
                          padding: `${Number(local.card_padding) / 4}px`,
                          boxShadow:
                            SHADOW_OPTIONS.find(
                              (o) => o.value === local.card_shadow,
                            )?.css || "none",
                          flex: 1,
                        }}
                      >
                        <div
                          style={{
                            height: "6px",
                            width: "60%",
                            backgroundColor: local.content_heading_color,
                            borderRadius: "2px",
                            opacity: 0.6,
                          }}
                        />
                        <div
                          style={{
                            height: "4px",
                            width: "80%",
                            backgroundColor: local.content_text_color,
                            borderRadius: "2px",
                            opacity: 0.3,
                            marginTop: "4px",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  {/* Mini sidebar */}
                  <div
                    style={{
                      width: `${Number(local.sidebar_width) / 3}px`,
                      backgroundColor: local.sidebar_bg,
                      borderLeft: `1px solid ${local.card_border}`,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      padding: "6px 2px",
                      gap: "4px",
                    }}
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: "4px",
                          backgroundColor:
                            i === 0
                              ? local.primary_color
                              : `${local.sidebar_text}33`,
                        }}
                      />
                    ))}
                  </div>
                </div>
                {/* Mini footer */}
                <div
                  style={{
                    backgroundColor: local.footer_bg,
                    height: "18px",
                    borderTop: `1px solid ${local.card_border}`,
                  }}
                />
              </div>
            </div>
          </>
        );

      /* ══════════════════ BRANDING TAB ══════════════════ */
      case "branding":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Image className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.branding") || "Branding"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.branding_desc") ||
                    "Upload your school logo and favicon."}
                </p>
              </div>
            </div>

            {/* Logo */}
            <div className="mb-8 p-5 border border-gray-100 rounded-2xl">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                {t("appearance.logo") || "School Logo"}
              </h3>
              <div className="flex items-center gap-6">
                <div className="w-24 h-24 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 overflow-hidden shrink-0">
                  {local.logo_url ? (
                    <img
                      src={local.logo_url}
                      alt="Logo"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Image className="w-8 h-8 text-gray-300" />
                  )}
                </div>
                <div className="space-y-3">
                  <p className="text-xs text-gray-500">
                    {t("appearance.logo_hint") ||
                      "PNG, SVG, or WebP. Max 5MB. Recommended 512×512."}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploadLogo.isPending}
                      className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                    >
                      {uploadLogo.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {t("appearance.upload") || "Upload"}
                    </button>
                    {local.logo_url && (
                      <button
                        onClick={() =>
                          deleteLogo.mutate(undefined, {
                            onSuccess: () =>
                              setLocal((prev) =>
                                prev ? { ...prev, logo_url: "" } : prev,
                              ),
                          })
                        }
                        disabled={deleteLogo.isPending}
                        className="flex items-center gap-1.5 px-4 py-2 bg-red-50 text-red-600 text-sm rounded-lg hover:bg-red-100 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />{" "}
                        {t("common.remove") || "Remove"}
                      </button>
                    )}
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            {/* Favicon */}
            <div className="p-5 border border-gray-100 rounded-2xl">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                {t("appearance.favicon") || "Favicon"}
              </h3>
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 overflow-hidden shrink-0">
                  {local.favicon_url ? (
                    <img
                      src={local.favicon_url}
                      alt="Favicon"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <SquareAsterisk className="w-6 h-6 text-gray-300" />
                  )}
                </div>
                <div className="space-y-3">
                  <p className="text-xs text-gray-500">
                    {t("appearance.favicon_hint") ||
                      "PNG, ICO, or SVG. Max 2MB. Recommended 32×32."}
                  </p>
                  <button
                    onClick={() => faviconInputRef.current?.click()}
                    disabled={uploadFavicon.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                  >
                    {uploadFavicon.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    {t("appearance.upload") || "Upload"}
                  </button>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/png,image/x-icon,image/svg+xml,image/webp"
                    onChange={handleFaviconUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            {/* Login Page */}
            <div className="mt-8 p-5 border border-gray-100 rounded-2xl">
              <h3 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-2">
                <LogIn className="w-4 h-4 text-indigo-400" />
                {t("appearance.login_page") || "Login Page"}
              </h3>
              <p className="text-xs text-gray-400 mb-4">
                {t("appearance.login_page_desc") ||
                  "Customize the look of your school login page."}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <ColorInput
                  label={t("appearance.login_bg_color") || "Background Color"}
                  value={local.login_bg_color}
                  onChange={(v) => setVal("login_bg_color", v)}
                />
                <ColorInput
                  label={
                    t("appearance.login_card_bg") || "Login Card Background"
                  }
                  value={local.login_card_bg}
                  onChange={(v) => setVal("login_card_bg", v)}
                />
              </div>
              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  {t("appearance.login_card_shadow") || "Card Shadow"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {SHADOW_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setVal("login_card_shadow", opt.value)}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                        local.login_card_shadow === opt.value
                          ? "border-indigo-400 bg-indigo-50 text-indigo-700 font-semibold"
                          : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Login Page Preview */}
              <div
                className="mt-4 rounded-xl overflow-hidden border border-gray-200 p-6 flex items-center justify-center"
                style={{
                  backgroundColor: local.login_bg_color,
                  minHeight: 140,
                }}
              >
                <div
                  className="w-56 p-4 rounded-xl"
                  style={{
                    backgroundColor: local.login_card_bg,
                    boxShadow:
                      local.login_card_shadow === "none"
                        ? "none"
                        : local.login_card_shadow === "sm"
                          ? "0 1px 2px rgba(0,0,0,0.05)"
                          : local.login_card_shadow === "md"
                            ? "0 4px 6px rgba(0,0,0,0.1)"
                            : local.login_card_shadow === "lg"
                              ? "0 10px 15px rgba(0,0,0,0.1)"
                              : "0 25px 50px rgba(0,0,0,0.15)",
                  }}
                >
                  <div className="h-3 w-20 bg-gray-300 rounded mb-3" />
                  <div
                    className="h-7 bg-gray-100 rounded mb-2 border"
                    style={{ borderColor: local.input_border }}
                  />
                  <div
                    className="h-7 bg-gray-100 rounded mb-3 border"
                    style={{ borderColor: local.input_border }}
                  />
                  <div
                    className="h-7 rounded"
                    style={{
                      backgroundColor: local.button_primary_bg,
                    }}
                  />
                </div>
              </div>
            </div>
          </>
        );

      /* ══════════════════ ADVANCED TAB ══════════════════ */
      case "advanced":
        return (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Settings2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("appearance.advanced") || "Advanced"}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("appearance.advanced_desc") ||
                    "Status colors, animations, custom CSS, and theme portability."}
                </p>
              </div>
            </div>

            {/* Status Colors */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {t("appearance.status_colors") || "Status Colors"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <ColorInput
                  label={t("appearance.status_success") || "Success"}
                  value={local.status_success}
                  onChange={(v) => setVal("status_success", v)}
                />
                <ColorInput
                  label={t("appearance.status_warning") || "Warning"}
                  value={local.status_warning}
                  onChange={(v) => setVal("status_warning", v)}
                />
                <ColorInput
                  label={t("appearance.status_danger") || "Danger"}
                  value={local.status_danger}
                  onChange={(v) => setVal("status_danger", v)}
                />
                <ColorInput
                  label={t("appearance.status_info") || "Info"}
                  value={local.status_info}
                  onChange={(v) => setVal("status_info", v)}
                />
              </div>
              {/* status color chips */}
              <div className="flex gap-3">
                {[
                  { label: "Success", color: local.status_success },
                  { label: "Warning", color: local.status_warning },
                  { label: "Danger", color: local.status_danger },
                  { label: "Info", color: local.status_info },
                ].map((s) => (
                  <span
                    key={s.label}
                    className="px-3 py-1 text-xs font-medium rounded-full"
                    style={{
                      backgroundColor: `${s.color}20`,
                      color: s.color,
                    }}
                  >
                    {s.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Animations */}
            <div className="mb-8 p-5 border border-gray-100 rounded-2xl">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Zap className="w-4 h-4 text-indigo-400" />
                {t("appearance.animations") || "Animations"}
              </h3>
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-600">
                  {t("appearance.enable_animations") || "Enable Animations"}
                </span>
                <button
                  onClick={() =>
                    setVal(
                      "animations_enabled",
                      local.animations_enabled === "true" ? "false" : "true",
                    )
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    local.animations_enabled === "true"
                      ? "bg-indigo-600"
                      : "bg-gray-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                      local.animations_enabled === "true"
                        ? "translate-x-5.5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
              {local.animations_enabled === "true" && (
                <RangeInput
                  label={t("appearance.animation_speed") || "Animation Speed"}
                  value={local.animation_speed}
                  min={0.1}
                  max={1}
                  unit="s"
                  onChange={(v) => setVal("animation_speed", v)}
                />
              )}
            </div>

            {/* Custom CSS */}
            <div className="mb-8 p-5 border border-gray-100 rounded-2xl">
              <h3 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-2">
                <Code2 className="w-4 h-4 text-indigo-400" />
                {t("appearance.custom_css") || "Custom CSS"}
              </h3>
              <p className="text-xs text-gray-400 mb-3">
                {t("appearance.custom_css_desc") ||
                  "Inject custom CSS overrides. Max 10KB. Applied globally."}
              </p>
              <textarea
                value={local.custom_css}
                onChange={(e) => setVal("custom_css", e.target.value)}
                rows={8}
                spellCheck={false}
                className="w-full text-xs font-mono bg-gray-900 text-green-400 rounded-xl p-4 border border-gray-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-y"
                placeholder={`.my-class {\n  color: red;\n}`}
              />
              <p className="text-xs text-gray-400 mt-1">
                {(local.custom_css?.length || 0).toLocaleString()} / 10,000{" "}
                {t("common.characters") || "characters"}
              </p>
            </div>

            {/* Export / Import */}
            <div className="p-5 border border-gray-100 rounded-2xl">
              <h3 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-2">
                <Download className="w-4 h-4 text-indigo-400" />
                {t("appearance.export_import") || "Theme Export & Import"}
              </h3>
              <p className="text-xs text-gray-400 mb-4">
                {t("appearance.export_import_desc") ||
                  "Export your theme as a JSON file or import from another school."}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleExportTheme}
                  disabled={exportTheme.isPending}
                  className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {exportTheme.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {t("appearance.export_theme") || "Export Theme"}
                </button>
                <button
                  onClick={() => importInputRef.current?.click()}
                  disabled={importTheme.isPending}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  {importTheme.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {t("appearance.import_theme") || "Import Theme"}
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportTheme}
                  className="hidden"
                />
              </div>
            </div>
          </>
        );

      default:
        return null;
    }
  };

  const tabs = [
    { key: "theme", icon: Palette, label: t("appearance.theme") || "Theme" },
    {
      key: "colors",
      icon: Paintbrush,
      label: t("appearance.colors") || "Colors",
    },
    {
      key: "typography",
      icon: Type,
      label: t("appearance.typography") || "Fonts",
    },
    {
      key: "content",
      icon: CaseSensitive,
      label: t("appearance.content_text") || "Content",
    },
    {
      key: "inputs",
      icon: FormInput,
      label: t("appearance.inputs") || "Inputs & Buttons",
    },
    {
      key: "layout",
      icon: Columns3,
      label: t("appearance.layout") || "Layout",
    },
    {
      key: "branding",
      icon: Image,
      label: t("appearance.branding") || "Brand",
    },
    {
      key: "advanced",
      icon: Settings2,
      label: t("appearance.advanced") || "Advanced",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col overflow-y-auto flex-1">
        {renderContent()}

        {/* Save / Reset bar */}
        <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-between shrink-0">
          <button
            onClick={() => setShowResetConfirm(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm text-gray-500 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50"
          >
            <RotateCcw className="w-4 h-4" />{" "}
            {t("appearance.reset_all") || "Reset to Defaults"}
          </button>
          <button
            onClick={handleSave}
            disabled={isUpdating || !hasChanges}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
          >
            {isUpdating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {t("common.save") || "Save Changes"}
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={handleReset}
        title={t("appearance.reset_title") || "Reset Appearance"}
        message={
          t("appearance.reset_msg") ||
          "This will reset all colors, fonts, and branding to factory defaults. Continue?"
        }
        confirmLabel={t("appearance.reset_confirm") || "Reset Everything"}
        variant="danger"
      />
    </motion.div>
  );
}
