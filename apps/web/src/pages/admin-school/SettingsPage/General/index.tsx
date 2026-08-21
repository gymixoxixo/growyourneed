import {
  Bell,
  BellOff,
  Building2,
  Camera,
  CheckCircle2,
  Globe,
  GraduationCap,
  Languages,
  Loader2,
  Mail,
  MapPin,
  Moon,
  Phone,
  Save,
  Settings,
  Shield,
  Sliders,
  Sun,
  Upload,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import {
  useGeneralSettings,
  usePreferences,
  useProfile,
  useUpdateProfile,
  useUploadProfileAvatar,
} from "../../../../hooks/admin-school/useSettings";

const LANGUAGES = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "ru", label: "Русский", flag: "🇷🇺" },
  { code: "ar", label: "العربية", flag: "🇸🇦" },
];

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  es: "Espanol",
  fr: "Francais",
  ru: "Russian",
  ar: "Arabic",
};

type GeneralTab = "system" | "profile" | "preferences";

export default function General() {
  const { t, i18n } = useTranslation();
  const { data: settings, isLoading, updateSettings, isUpdating, isError } = useGeneralSettings();
  const { data: prefs, updatePreferences, isSaving: prefsSaving } = usePreferences();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const updateProfileMutation = useUpdateProfile();
  const uploadProfileAvatarMutation = useUploadProfileAvatar();
  const [activeTab, setActiveTab] = useState<GeneralTab>("system");
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    school_name: "",
    contact_email: "",
    phone_number: "",
    address: "",
    academic_year: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [profileData, setProfileData] = useState({
    display_name: "",
    email: "",
    role: "",
    phone: "",
  });
  const [localPrefs, setLocalPrefs] = useState({
    language: "en",
    notifications: true,
    compact_mode: false,
    theme: "light",
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        school_name: settings.school_name ?? "",
        contact_email: settings.contact_email ?? "",
        phone_number: settings.phone_number ?? "",
        address: settings.address ?? "",
        academic_year: settings.academic_year ?? "",
      });
    }
  }, [settings]);

  useEffect(() => {
    if (profile) {
      setProfileData({
        display_name: profile.name || profile.email?.split("@")[0] || "User",
        email: profile.email || "",
        role: profile.role || "admin",
        phone: profile.phone || "",
      });
    }
  }, [profile]);

  useEffect(() => {
    const language = i18n.resolvedLanguage || i18n.language || "en";
    if (prefs) {
      setLocalPrefs({
        language,
        notifications: prefs.notifications ?? true,
        compact_mode: prefs.compact_mode ?? false,
        theme: prefs.theme || "light",
      });
    } else {
      setLocalPrefs((prev) => ({ ...prev, language }));
    }
  }, [i18n.language, i18n.resolvedLanguage, prefs]);

  // Apply theme on load and change
  useEffect(() => {
    document.documentElement.classList.toggle("dark", localPrefs.theme === "dark");
  }, [localPrefs.theme]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    uploadProfileAvatarMutation.mutate(file, {
      onSuccess: () => {
        toast.success(t("settings.avatar_updated") || "Avatar updated successfully");
      },
      onError: () => {
        toast.error(t("settings.avatar_failed") || "Failed to upload avatar");
      },
      onSettled: () => {
        if (avatarInputRef.current) avatarInputRef.current.value = "";
      },
    });
  };

  const handleSaveProfile = () => {
    const displayName = profileData.display_name.trim();
    if (displayName.length < 2) {
      toast.error(t("settings.display_name_required") || "Enter a valid name");
      return;
    }

    updateProfileMutation.mutate(
      {
        name: displayName,
        phone: profileData.phone.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success(t("settings.profile_saved") || "Profile saved");
        },
        onError: () => {
          toast.error(t("settings.profile_save_failed") || "Failed to save profile");
        },
      },
    );
  };

  const avatarUploading = uploadProfileAvatarMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};
    if (!formData.school_name.trim())
      newErrors.school_name = t("settings.school_name_required") || "School name is required";
    if (formData.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.contact_email))
      newErrors.contact_email = t("settings.invalid_email") || "Invalid email address";
    if (Object.keys(newErrors).length) {
      setErrors(newErrors);
      toast.error(t("settings.fix_errors") || "Please fix the errors before saving");
      return;
    }
    setErrors({});
    updateSettings(formData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const togglePref = (key: "notifications" | "compact_mode") => {
    const newVal = !localPrefs[key];
    setLocalPrefs((p) => ({ ...p, [key]: newVal }));
    updatePreferences({ [key]: newVal });
  };

  const toggleTheme = () => {
    const newTheme = localPrefs.theme === "light" ? "dark" : "light";
    setLocalPrefs((p) => ({ ...p, theme: newTheme }));
    updatePreferences({ theme: newTheme });
    toast.success(
      newTheme === "dark"
        ? t("settings.dark_mode_on") || "Dark mode enabled"
        : t("settings.light_mode_on") || "Light mode enabled",
    );
  };

  const changeLanguage = (languageCode: string) => {
    const languageLabel = LANGUAGE_LABELS[languageCode] ?? languageCode.toUpperCase();
    i18n
      .changeLanguage(languageCode)
      .then(() => {
        document.dir = languageCode === "ar" ? "rtl" : "ltr";
        toast.success(
          `${t("settings.language_changed") || "Language changed to"} ${languageLabel}`,
        );
      })
      .catch((error: unknown) => {
        toast.error(
          error instanceof Error
            ? error.message
            : t("settings.language_change_failed", "Failed to change language"),
        );
      });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1e3a5f]" />
      </div>
    );
  }

  if (isError) return <ErrorState />;

  const renderContent = () => {
    switch (activeTab) {
      case "profile":
        return (
          <>
            {/* Header */}
            <div className="mb-6 shrink-0">
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="w-1.5 h-1.5 rounded-full bg-indigo-400"
                  style={{ boxShadow: "0 0 6px rgba(99,102,241,.5)" }}
                />
                <span className="text-[0.6rem] font-bold text-gray-400 uppercase tracking-[0.2em]">
                  {t("settings.my_profile")}
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">
                {t("settings.my_profile")}
              </h1>
              <p className="text-sm text-gray-400 mt-1">{t("settings.manage_profile")}</p>
            </div>

            {profileLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="flex flex-col items-center gap-3">
                  <div
                    className="w-14 h-14 rounded-2xl bg-linear-to-br from-indigo-50 to-purple-50 border border-indigo-100 flex items-center justify-center"
                    style={{ boxShadow: "0 8px 30px rgba(99,102,241,.08)" }}
                  >
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                  </div>
                  <p className="text-xs font-semibold text-gray-400 tracking-wide">
                    {t("common.loading")}...
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* ── Avatar & Identity Card ── */}
                <div
                  className="relative rounded-2xl overflow-hidden border border-gray-100"
                  style={{
                    background: "linear-gradient(135deg, #f8fafc 0%, #eef2ff 50%, #faf5ff 100%)",
                    boxShadow: "0 8px 30px rgba(0,0,0,0.04)",
                  }}
                >
                  {/* Gradient accent top bar */}
                  <div
                    className="h-1 w-full"
                    style={{
                      background: "linear-gradient(90deg, #6366f1, #8b5cf6, #a78bfa, #c084fc)",
                    }}
                  />

                  <div className="p-6 md:p-8 flex flex-col sm:flex-row items-center gap-6">
                    {/* Avatar with upload */}
                    <div className="relative group shrink-0">
                      <div
                        className="relative p-1 rounded-2xl"
                        style={{
                          background: "linear-gradient(135deg, #e0e7ff, #c7d2fe, #ddd6fe)",
                          boxShadow: "0 8px 24px rgba(99,102,241,.12)",
                        }}
                      >
                        <div
                          className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden flex items-center justify-center"
                          style={{
                            background: profile?.avatar_url
                              ? "transparent"
                              : "linear-gradient(135deg, #6366f1, #8b5cf6, #a78bfa)",
                            boxShadow:
                              "inset 0 2px 4px rgba(255,255,255,.3), inset 0 -2px 4px rgba(0,0,0,.15)",
                          }}
                        >
                          {profile?.avatar_url ? (
                            <img
                              src={profile.avatar_url}
                              alt={profileData.display_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span
                              className="text-3xl sm:text-4xl font-black text-white select-none"
                              style={{ textShadow: "0 2px 4px rgba(0,0,0,.2)" }}
                            >
                              {profileData.display_name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          {/* Glass overlay */}
                          <div
                            className="absolute inset-0 rounded-[inherit]"
                            style={{
                              background:
                                "linear-gradient(145deg, rgba(255,255,255,.2) 0%, transparent 50%, rgba(0,0,0,.05) 100%)",
                            }}
                          />
                        </div>
                      </div>

                      {/* Camera upload button */}
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarUpload}
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={avatarUploading}
                        className="absolute -bottom-2 -inset-e-2 w-10 h-10 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 hover:scale-110 disabled:opacity-50"
                        style={{
                          background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                          boxShadow:
                            "0 4px 14px rgba(79,70,229,.35), 0 1px 3px rgba(0,0,0,.15), inset 0 1px 0 rgba(255,255,255,.2)",
                          border: "3px solid white",
                        }}
                      >
                        {avatarUploading ? (
                          <Loader2 className="w-4 h-4 text-white animate-spin" />
                        ) : (
                          <Camera className="w-4 h-4 text-white" />
                        )}
                      </button>

                      {/* Email verification indicator */}
                      <div
                        className="absolute -top-1 -inset-e-1 w-5 h-5 rounded-full bg-white flex items-center justify-center"
                        style={{
                          boxShadow: "0 2px 6px rgba(0,0,0,.08)",
                          border: "2px solid white",
                        }}
                      >
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${
                            profile?.email_verified ? "bg-emerald-400" : "bg-amber-400"
                          }`}
                          style={{
                            boxShadow: profile?.email_verified
                              ? "0 0 6px rgba(52,211,153,.5)"
                              : "0 0 6px rgba(251,191,36,.5)",
                          }}
                        />
                      </div>
                    </div>

                    {/* Info */}
                    <div className="flex-1 text-center sm:text-start min-w-0">
                      <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight truncate">
                        {profileData.display_name}
                      </h3>
                      <p className="text-sm text-gray-400 truncate mt-0.5">{profileData.email}</p>
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3">
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[0.65rem] font-bold uppercase tracking-widest text-indigo-600 bg-linear-to-r from-indigo-50 to-indigo-100/80 border border-indigo-200"
                          style={{
                            boxShadow:
                              "0 1px 3px rgba(99,102,241,.06), inset 0 1px 0 rgba(255,255,255,.6)",
                          }}
                        >
                          <Shield className="w-3 h-3" />
                          {profileData.role}
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[0.65rem] font-bold uppercase tracking-widest text-emerald-600 bg-linear-to-r from-emerald-50 to-emerald-100/80 border border-emerald-200"
                          style={{
                            boxShadow:
                              "0 1px 3px rgba(16,185,129,.06), inset 0 1px 0 rgba(255,255,255,.5)",
                          }}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {profile?.email_verified
                            ? t("common.verified") || "Verified"
                            : t("settings.email_unverified") || "Email unverified"}
                        </span>
                      </div>

                      {/* Upload hint */}
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={avatarUploading}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs text-indigo-500 hover:text-indigo-700 font-medium transition-colors disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {avatarUploading
                          ? t("common.uploading") || "Uploading..."
                          : t("settings.upload_photo") || "Upload photo"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── Form Fields ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl">
                  {/* Display Name */}
                  <div className="space-y-2">
                    <label
                      htmlFor="settings-profile-display-name"
                      className="text-[0.7rem] font-bold text-gray-500 uppercase tracking-[0.12em] flex items-center gap-1.5"
                    >
                      <User className="w-3.5 h-3.5 text-gray-400" />
                      {t("settings.display_name")}
                    </label>
                    <input
                      id="settings-profile-display-name"
                      type="text"
                      value={profileData.display_name}
                      onChange={(e) =>
                        setProfileData((p) => ({
                          ...p,
                          display_name: e.target.value,
                        }))
                      }
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-800 bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 outline-none transition-all"
                      style={{ boxShadow: "inset 0 2px 4px rgba(0,0,0,.02)" }}
                    />
                  </div>

                  {/* Email (read-only) */}
                  <div className="space-y-2">
                    <label
                      htmlFor="settings-profile-email"
                      className="text-[0.7rem] font-bold text-gray-500 uppercase tracking-[0.12em] flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      {t("common.email", "Email")}
                    </label>
                    <input
                      id="settings-profile-email"
                      type="email"
                      value={profileData.email}
                      disabled
                      className="w-full px-4 py-3 border border-gray-100 rounded-xl text-sm text-gray-400 bg-gray-50 cursor-not-allowed"
                      style={{ boxShadow: "inset 0 1px 2px rgba(0,0,0,.02)" }}
                    />
                    <p className="text-[0.65rem] text-gray-400 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      {t("settings.email_immutable")}
                    </p>
                  </div>

                  {/* Phone */}
                  <div className="space-y-2">
                    <label
                      htmlFor="settings-profile-phone"
                      className="text-[0.7rem] font-bold text-gray-500 uppercase tracking-[0.12em] flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      {t("settings.phone_number")}
                    </label>
                    <input
                      id="settings-profile-phone"
                      type="text"
                      value={profileData.phone}
                      onChange={(e) => setProfileData((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-800 bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 outline-none transition-all"
                      style={{ boxShadow: "inset 0 2px 4px rgba(0,0,0,.02)" }}
                      placeholder="+1 234 567 890"
                    />
                  </div>

                  {/* Role (read-only) */}
                  <div className="space-y-2">
                    <label
                      htmlFor="settings-profile-role"
                      className="text-[0.7rem] font-bold text-gray-500 uppercase tracking-[0.12em] flex items-center gap-1.5"
                    >
                      <Shield className="w-3.5 h-3.5 text-gray-400" />
                      {t("common.role") || "Role"}
                    </label>
                    <input
                      id="settings-profile-role"
                      type="text"
                      value={profileData.role}
                      disabled
                      className="w-full px-4 py-3 border border-gray-100 rounded-xl text-sm text-gray-400 bg-gray-50 cursor-not-allowed capitalize"
                      style={{ boxShadow: "inset 0 1px 2px rgba(0,0,0,.02)" }}
                    />
                  </div>
                </div>

                {/* Submit */}
                <div className="pt-2 max-w-2xl">
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    disabled={updateProfileMutation.isPending}
                    className="inline-flex items-center gap-2.5 px-8 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                    style={{
                      background: "linear-gradient(135deg, #4f46e5, #6366f1)",
                      boxShadow:
                        "0 4px 14px rgba(79,70,229,.25), inset 0 1px 0 rgba(255,255,255,.15)",
                    }}
                  >
                    {updateProfileMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {t("common.save")}
                  </button>
                </div>
              </div>
            )}
          </>
        );
      case "preferences":
        return (
          <>
            <h1 className="text-2xl font-black text-gray-900 mb-2 shrink-0">
              {t("settings.preferences")}
            </h1>
            <p className="text-gray-500 mb-8 text-sm shrink-0">
              {t("settings.customize_experience")}
            </p>

            <div className="space-y-6 max-w-lg">
              {/* Language */}
              <div className="p-5 border border-gray-100 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Languages className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">{t("settings.language")}</h3>
                    <p className="text-xs text-gray-500">{t("settings.choose_language")}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLocalPrefs((p) => ({ ...p, language: l.code }));
                        changeLanguage(l.code);
                      }}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${localPrefs.language === l.code ? "border-indigo-300 bg-indigo-50 text-indigo-700 shadow-sm" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}
                    >
                      <span>{l.code.toUpperCase()}</span>
                      <span>{LANGUAGE_LABELS[l.code] ?? l.code.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Notifications */}
              <div className="p-5 border border-gray-100 rounded-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      {localPrefs.notifications ? (
                        <Bell className="w-5 h-5" />
                      ) : (
                        <BellOff className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">
                        {t("settings.notifications_label")}
                      </h3>
                      <p className="text-xs text-gray-500">{t("settings.notifications_desc")}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePref("notifications")}
                    disabled={prefsSaving}
                    aria-pressed={localPrefs.notifications}
                    className={`relative w-12 h-7 rounded-full transition-colors ${localPrefs.notifications ? "bg-emerald-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-sm transition-all"
                      style={{
                        insetInlineStart: localPrefs.notifications ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>
              </div>

              {/* Compact Mode */}
              <div className="p-5 border border-gray-100 rounded-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                      <Sliders className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">{t("settings.compact_mode")}</h3>
                      <p className="text-xs text-gray-500">{t("settings.compact_desc")}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePref("compact_mode")}
                    disabled={prefsSaving}
                    aria-pressed={localPrefs.compact_mode}
                    className={`relative w-12 h-7 rounded-full transition-colors ${localPrefs.compact_mode ? "bg-purple-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-sm transition-all"
                      style={{
                        insetInlineStart: localPrefs.compact_mode ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>
              </div>

              {/* Appearance / Theme */}
              <div className="p-5 border border-gray-100 rounded-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${localPrefs.theme === "dark" ? "bg-slate-800 text-amber-400" : "bg-amber-50 text-amber-600"}`}
                    >
                      {localPrefs.theme === "dark" ? (
                        <Moon className="w-5 h-5" />
                      ) : (
                        <Sun className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">{t("settings.appearance")}</h3>
                      <p className="text-xs text-gray-500">
                        {localPrefs.theme === "dark"
                          ? t("settings.dark_mode_active") || "Dark mode is active"
                          : t("settings.light_mode_active")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    disabled={prefsSaving}
                    aria-pressed={localPrefs.theme === "dark"}
                    className={`relative w-12 h-7 rounded-full transition-colors ${localPrefs.theme === "dark" ? "bg-indigo-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-sm transition-all"
                      style={{
                        insetInlineStart: localPrefs.theme === "dark" ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>
              </div>
            </div>
          </>
        );
      case "system":
        return (
          <>
            <div className="flex items-center gap-3 mb-6 md:mb-8 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Globe className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">{t("settings.general_title")}</h1>
                <p className="text-xs text-gray-400">{t("settings.manage_configs")}</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label
                    htmlFor="settings-school-name"
                    className="text-sm font-medium text-gray-700 flex items-center gap-1.5"
                  >
                    <Building2 className="w-3.5 h-3.5 text-gray-400" />
                    {t("settings.school_name")}
                  </label>
                  <input
                    id="settings-school-name"
                    type="text"
                    name="school_name"
                    value={formData.school_name}
                    onChange={handleChange}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1e3a5f] outline-none ${errors.school_name ? "border-red-400" : ""}`}
                    placeholder={t("settings.school_name_placeholder") || "Enter school name"}
                  />
                  {errors.school_name && (
                    <p className="text-xs text-red-500">{errors.school_name}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="settings-academic-year"
                    className="text-sm font-medium text-gray-700 flex items-center gap-1.5"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-gray-400" />
                    {t("settings.academic_year")}
                  </label>
                  <input
                    id="settings-academic-year"
                    type="text"
                    name="academic_year"
                    value={formData.academic_year}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                    placeholder="e.g. 2025-2026"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="settings-contact-email"
                    className="text-sm font-medium text-gray-700 flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-gray-400" />
                    {t("settings.contact_email")}
                  </label>
                  <input
                    id="settings-contact-email"
                    type="email"
                    name="contact_email"
                    value={formData.contact_email}
                    onChange={handleChange}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1e3a5f] outline-none ${errors.contact_email ? "border-red-400" : ""}`}
                    placeholder="email@school.edu"
                  />
                  {errors.contact_email && (
                    <p className="text-xs text-red-500">{errors.contact_email}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="settings-phone-number"
                    className="text-sm font-medium text-gray-700 flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-gray-400" />
                    {t("settings.phone_number")}
                  </label>
                  <input
                    id="settings-phone-number"
                    type="text"
                    name="phone_number"
                    value={formData.phone_number}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                    placeholder="+1 234 567 890"
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label
                    htmlFor="settings-address"
                    className="text-sm font-medium text-gray-700 flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    {t("settings.address")}
                  </label>
                  <textarea
                    id="settings-address"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1e3a5f] outline-none min-h-25"
                    placeholder={t("settings.address_placeholder") || "Full school address"}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                >
                  {isUpdating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {t("common.save")}
                </button>
              </div>
            </form>
          </>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            {
              key: "system",
              icon: Settings,
              label: t("subnav.general") || "System",
            },
            {
              key: "profile",
              icon: User,
              label: t("nav.profile") || "Profile",
            },
            {
              key: "preferences",
              icon: Sliders,
              label: t("settings.preferences") || "Prefs",
            },
          ] as const
        ).map((tab) => (
          <button
            type="button"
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
      </div>
    </motion.div>
  );
}
