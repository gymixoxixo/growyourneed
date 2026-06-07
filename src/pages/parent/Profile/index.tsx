import {
  AlertCircle,
  Bell,
  CalendarDays,
  DollarSign,
  FileCheck,
  GraduationCap,
  Loader2,
  MessageSquare,
  RefreshCw,
  Save,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import React, { ComponentType, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { parentPreferenceDefaults } from "../../../../shared/parent-preferences";
import {
  type ParentNotificationPreferences,
  type ParentPreferences,
  useParentNotificationPreferences,
  useParentPreferences,
  useUpdateParentNotificationPreferences,
  useUpdateParentPreferences,
} from "../../../hooks/parent/useParentPreferences";
import type {
  ParentProfile,
  UpdateParentProfilePayload,
} from "../../../hooks/parent/useParentProfile";
import {
  useParentProfile,
  useUpdateParentProfile,
} from "../../../hooks/parent/useParentProfile";

interface ParentProfileFormValues {
  name: string;
  email: string;
  phone: string;
}

const parentProfileFieldRows: Array<{
  labelKey: string;
  fallbackLabel: string;
  field: keyof ParentProfileFormValues;
  type: React.HTMLInputTypeAttribute;
}> = [
  {
    labelKey: "parent.profile.fullName",
    fallbackLabel: "Full Name",
    field: "name",
    type: "text",
  },
  {
    labelKey: "parent.profile.email",
    fallbackLabel: "Email",
    field: "email",
    type: "email",
  },
  {
    labelKey: "parent.profile.phone",
    fallbackLabel: "Phone",
    field: "phone",
    type: "tel",
  },
];

function getParentProfileFormValues(
  profile: ParentProfile,
): ParentProfileFormValues {
  return {
    name: profile.name,
    email: profile.email,
    phone: profile.phone ?? "",
  };
}

function toParentProfilePayload(
  form: ParentProfileFormValues,
): UpdateParentProfilePayload {
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim() || null,
  };
}

function MyProfile() {
  const { t } = useTranslation();
  const {
    data: profile,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useParentProfile();
  const updateProfile = useUpdateParentProfile();
  const [form, setForm] = useState<ParentProfileFormValues>({
    name: "",
    email: "",
    phone: "",
  });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm(getParentProfileFormValues(profile));
      setDirty(false);
    }
  }, [profile]);

  function handleChange(field: keyof ParentProfileFormValues, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setDirty(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateProfile.mutate(toParentProfilePayload(form), {
      onSuccess: (updatedProfile) => {
        setForm(getParentProfileFormValues(updatedProfile));
        toast.success(t("parent.profile.updated", "Profile updated."));
        setDirty(false);
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t("parent.profile.updateFailed", "Failed to update profile."),
        );
      },
    });
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="max-w-xl mx-auto space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="flex h-full items-center justify-center p-4">
        <div className="w-full max-w-xl rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-black text-gray-950">
            {t("parent.profile.profileUnavailable", "Profile unavailable")}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-gray-500">
            {t(
              "parent.profile.profileRetryDescription",
              "Refresh this panel to load your account details.",
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            disabled={isFetching}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
            {t("common.retry", "Retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-emerald-600 to-teal-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <User className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t("parent.profile.myProfile", "My Profile")}
              </h1>
              <p className="text-emerald-200 text-xs">
                {t(
                  "parent.profile.manageDetails",
                  "Manage your account details",
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Avatar */}
        <div className="flex items-center gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0 shadow-sm">
            {profile.name.charAt(0).toUpperCase() || "P"}
          </div>
          <div>
            <p className="font-bold text-gray-900">{profile.name}</p>
            <p className="text-sm text-gray-500">{profile.email}</p>
            <span className="text-[10px] bg-emerald-50 text-emerald-600 font-semibold px-2 py-0.5 rounded-full mt-1 inline-block capitalize">
              {profile.role}
            </span>
          </div>
        </div>

        {/* Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-gray-700">
            {t("parent.profile.editInformation", "Edit Information")}
          </h2>
          {parentProfileFieldRows.map(
            ({ labelKey, fallbackLabel, field, type }) => (
              <div key={field}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t(labelKey, fallbackLabel)}
                </label>
                <input
                  type={type}
                  value={form[field]}
                  onChange={(e) => handleChange(field, e.target.value)}
                  disabled={updateProfile.isPending}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                />
              </div>
            ),
          )}
          <button
            type="submit"
            disabled={!dirty || updateProfile.isPending}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
          >
            <Save className="w-4 h-4" />
            {updateProfile.isPending
              ? t("parent.profile.saving", "Saving...")
              : t("parent.profile.saveChanges", "Save Changes")}
          </button>
        </form>
      </div>
    </motion.div>
  );
}

interface PrefToggleProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
}

function PrefToggle({
  icon,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: PrefToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
          {icon}
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800">{label}</p>
          <p className="text-xs text-gray-500">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={onChange}
        className={`relative w-10 h-6 rounded-full transition-colors flex-shrink-0 disabled:cursor-not-allowed disabled:opacity-60 ${checked ? "bg-emerald-500" : "bg-gray-200"}`}
      >
        <span
          className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${checked ? "translate-x-5" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}

function Preferences() {
  const { t } = useTranslation();
  const {
    data: prefs = parentPreferenceDefaults,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useParentPreferences();
  const updatePreferences = useUpdateParentPreferences();

  function toggle(key: keyof ParentPreferences) {
    if (updatePreferences.isPending) {
      return;
    }
    const updated = { ...prefs, [key]: !prefs[key] };
    updatePreferences.mutate(updated, {
      onSuccess: () => {
        toast.success(
          t("parent.profile.preferenceSaved", "Preference saved."),
        );
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "parent.profile.preferenceSaveFailed",
              "Failed to save preference.",
            ),
        );
      },
    });
  }

  const preferenceRows: Array<{
    key: keyof ParentPreferences;
    icon: React.ReactNode;
    label: string;
    description: string;
  }> = [
    {
      key: "announcements",
      icon: <Bell className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.preferences.announcements", "Announcements"),
      description: t(
        "parent.profile.preferences.announcementsDescription",
        "Receive school announcements",
      ),
    },
    {
      key: "feeReminders",
      icon: <DollarSign className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.preferences.feeReminders", "Fee Reminders"),
      description: t(
        "parent.profile.preferences.feeRemindersDescription",
        "Get notified about upcoming payments",
      ),
    },
    {
      key: "gradeAlerts",
      icon: <GraduationCap className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.preferences.gradeAlerts", "Grade Alerts"),
      description: t(
        "parent.profile.preferences.gradeAlertsDescription",
        "Notify when new grades are posted",
      ),
    },
    {
      key: "attendanceAlerts",
      icon: <Bell className="w-4 h-4 text-emerald-500" />,
      label: t(
        "parent.profile.preferences.attendanceAlerts",
        "Attendance Alerts",
      ),
      description: t(
        "parent.profile.preferences.attendanceAlertsDescription",
        "Get notified about absences",
      ),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lg font-black text-gray-900">
            {t("parent.profile.preferencesTitle", "Preferences")}
          </h1>
          {updatePreferences.isPending ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t("parent.profile.preferencesSaving", "Saving")}
            </span>
          ) : null}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-6">
          {isLoading ? (
            preferenceRows.map((row) => (
              <div key={row.key} className="flex items-center gap-4">
                <div className="h-8 w-8 animate-pulse rounded-lg bg-gray-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-32 animate-pulse rounded bg-gray-100" />
                  <div className="h-2.5 w-48 animate-pulse rounded bg-gray-100" />
                </div>
                <div className="h-6 w-10 animate-pulse rounded-full bg-gray-100" />
              </div>
            ))
          ) : isError ? (
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {t(
                    "parent.profile.preferencesUnavailable",
                    "Preferences are unavailable",
                  )}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {t(
                    "parent.profile.preferencesRetryDescription",
                    "Refresh this panel to load your saved preferences.",
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={isFetching}
                onClick={() => {
                  void refetch();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                />
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : (
            preferenceRows.map((row) => (
              <PrefToggle
                key={row.key}
                icon={row.icon}
                label={row.label}
                description={row.description}
                checked={prefs[row.key]}
                disabled={updatePreferences.isPending}
                onChange={() => toggle(row.key)}
              />
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}

function NotificationPreferences() {
  const { t } = useTranslation();
  const {
    data: prefs,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useParentNotificationPreferences();
  const updatePreferences = useUpdateParentNotificationPreferences();

  function toggle(key: keyof ParentNotificationPreferences) {
    if (!prefs || updatePreferences.isPending) {
      return;
    }

    const updated = { ...prefs, [key]: !prefs[key] };
    updatePreferences.mutate(updated, {
      onSuccess: () => {
        toast.success(
          t(
            "parent.profile.notificationPreferenceSaved",
            "Notification preference saved.",
          ),
        );
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "parent.profile.notificationPreferenceSaveFailed",
              "Failed to save notification preference.",
            ),
        );
      },
    });
  }

  const notificationRows: Array<{
    key: keyof ParentNotificationPreferences;
    icon: React.ReactNode;
    label: string;
    description: string;
  }> = [
    {
      key: "newMessage",
      icon: <MessageSquare className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.messages", "Messages"),
      description: t(
        "parent.profile.notifications.messagesDescription",
        "Alert when school staff send you a message.",
      ),
    },
    {
      key: "announcements",
      icon: <Bell className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.announcements", "Announcements"),
      description: t(
        "parent.profile.notifications.announcementsDescription",
        "Alert for school-wide announcements.",
      ),
    },
    {
      key: "feeReminders",
      icon: <DollarSign className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.feeReminders", "Fee reminders"),
      description: t(
        "parent.profile.notifications.feeRemindersDescription",
        "Alert when payment reminders are posted.",
      ),
    },
    {
      key: "gradeAlerts",
      icon: <GraduationCap className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.gradeAlerts", "Grade alerts"),
      description: t(
        "parent.profile.notifications.gradeAlertsDescription",
        "Alert when new grades are available.",
      ),
    },
    {
      key: "attendanceAlerts",
      icon: <Bell className="w-4 h-4 text-emerald-500" />,
      label: t(
        "parent.profile.notifications.attendanceAlerts",
        "Attendance alerts",
      ),
      description: t(
        "parent.profile.notifications.attendanceAlertsDescription",
        "Alert when attendance records change.",
      ),
    },
    {
      key: "formReminders",
      icon: <FileCheck className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.formReminders", "Form reminders"),
      description: t(
        "parent.profile.notifications.formRemindersDescription",
        "Alert when permission forms need attention.",
      ),
    },
    {
      key: "conferenceUpdates",
      icon: <CalendarDays className="w-4 h-4 text-emerald-500" />,
      label: t(
        "parent.profile.notifications.conferenceUpdates",
        "Conference updates",
      ),
      description: t(
        "parent.profile.notifications.conferenceUpdatesDescription",
        "Alert when conference bookings change.",
      ),
    },
    {
      key: "emailDigest",
      icon: <Bell className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.emailDigest", "Email digest"),
      description: t(
        "parent.profile.notifications.emailDigestDescription",
        "Save your digest preference when email delivery is enabled.",
      ),
    },
    {
      key: "pushEnabled",
      icon: <Bell className="w-4 h-4 text-emerald-500" />,
      label: t("parent.profile.notifications.pushEnabled", "Push alerts"),
      description: t(
        "parent.profile.notifications.pushEnabledDescription",
        "Save your push preference when browser delivery is enabled.",
      ),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("parent.profile.notificationsTitle", "Notifications")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "parent.profile.notificationsSubtitle",
                "Choose which family updates should interrupt your workspace.",
              )}
            </p>
          </div>
          {updatePreferences.isPending ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t("parent.profile.notificationsSaving", "Saving")}
            </span>
          ) : null}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-6">
          {isLoading ? (
            notificationRows.map((row) => (
              <div key={row.key} className="flex items-center gap-4">
                <div className="h-8 w-8 animate-pulse rounded-lg bg-gray-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-32 animate-pulse rounded bg-gray-100" />
                  <div className="h-2.5 w-48 animate-pulse rounded bg-gray-100" />
                </div>
                <div className="h-6 w-10 animate-pulse rounded-full bg-gray-100" />
              </div>
            ))
          ) : isError || !prefs ? (
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {t(
                    "parent.profile.notificationsUnavailable",
                    "Notification preferences are unavailable",
                  )}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {t(
                    "parent.profile.notificationsRetryDescription",
                    "Refresh this panel to load your saved notification preferences.",
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={isFetching}
                onClick={() => {
                  void refetch();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                />
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : (
            notificationRows.map((row) => (
              <PrefToggle
                key={row.key}
                icon={row.icon}
                label={row.label}
                description={row.description}
                checked={prefs[row.key]}
                disabled={updatePreferences.isPending}
                onChange={() => toggle(row.key)}
              />
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "my-profile": MyProfile,
  preferences: Preferences,
  notifications: NotificationPreferences,
};

export default function ParentProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/profile/my-profile", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
