import type { ComponentType, FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Save,
  Settings,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentNotificationPreferences,
  StudentProfilePreferences,
  StudentProfileStatus,
  StudentProfileUpdatePayload,
  StudentProfileUser,
} from "../../../hooks/student/useStudentProfile";
import {
  useStudentNotificationPreferences,
  useStudentProfile,
  useStudentProfilePreferences,
  useUpdateStudentNotificationPreferences,
  useUpdateStudentProfile,
  useUpdateStudentProfilePreferences,
} from "../../../hooks/student/useStudentProfile";

type TranslationFn = ReturnType<typeof useTranslation>["t"];

interface ProfileFormValues {
  name: string;
  email: string;
  phone: string;
}

function formatDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function displayValue(value: string | null | undefined, fallback: string) {
  return value && value.trim().length ? value : fallback;
}

const studentProfileStatusLabels: Record<
  StudentProfileStatus,
  { key: string; fallback: string }
> = {
  active: { key: "student.profile.statusActive", fallback: "Active" },
  inactive: { key: "student.profile.statusInactive", fallback: "Inactive" },
  graduated: { key: "student.profile.statusGraduated", fallback: "Graduated" },
  transferred: {
    key: "student.profile.statusTransferred",
    fallback: "Transferred",
  },
};

function formatStudentProfileStatus(
  status: StudentProfileStatus,
  t: TranslationFn,
) {
  const label = studentProfileStatusLabels[status];
  return t(label.key, label.fallback);
}

function initialsFor(name: string | undefined) {
  const initials = (name ?? "")
    .split(" ")
    .map((word) => word.trim()[0])
    .filter(Boolean)
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return initials || "S";
}

function toProfileForm(profile: StudentProfileUser): ProfileFormValues {
  return {
    name: profile.name ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
  };
}

function toProfilePayload(form: ProfileFormValues): StudentProfileUpdatePayload {
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim() || null,
  };
}

function LoadingProfile() {
  return (
    <div className="h-full overflow-y-auto p-3 md:p-4 xl:p-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-4">
            <div className="h-16 w-16 animate-pulse rounded-full bg-gray-200" />
            <div className="space-y-2">
              <div className="h-5 w-44 animate-pulse rounded bg-gray-200" />
              <div className="h-4 w-32 animate-pulse rounded bg-gray-100" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-11 animate-pulse rounded-xl bg-gray-100"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ErrorPanel({
  title,
  description,
  isFetching,
  onRetry,
}: {
  title: string;
  description: string;
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-black text-slate-950">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
          {description}
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={isFetching}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {t("common.retry", "Retry")}
        </button>
      </div>
    </div>
  );
}

function StudentRecordCard({
  profile,
}: {
  profile: StudentProfileUser;
}) {
  const { t } = useTranslation();
  const fallback = t("common.not_recorded", "Not recorded");
  const record = profile.student_record;

  if (!record) {
    return (
      <div className="rounded-2xl border border-amber-100 bg-amber-50/80 p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />
          <div>
            <h2 className="text-sm font-black text-amber-950">
              {t("student.profile.recordMissingTitle", "Student record not linked")}
            </h2>
            <p className="mt-1 text-sm font-semibold text-amber-700">
              {t(
                "student.profile.recordMissingDescription",
                "Your account profile is available, but no school student record is linked to this login email.",
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const fields = [
    {
      label: t("student.profile.grade", "Grade"),
      value: displayValue(record.grade, fallback),
    },
    {
      label: t("student.profile.status", "Status"),
      value: formatStudentProfileStatus(record.status, t),
    },
    {
      label: t("student.profile.dateOfBirth", "Date of birth"),
      value: formatDate(record.date_of_birth, fallback),
    },
    {
      label: t("student.profile.address", "Address"),
      value: displayValue(record.address, fallback),
    },
    {
      label: t("student.profile.parentName", "Parent name"),
      value: displayValue(record.parent_name, fallback),
    },
    {
      label: t("student.profile.parentEmail", "Parent email"),
      value: displayValue(record.parent_email, fallback),
    },
    {
      label: t("student.profile.parentPhone", "Parent phone"),
      value: displayValue(record.parent_phone, fallback),
    },
  ];

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-gray-900">
            {t("student.profile.studentRecord", "Student Record")}
          </h2>
          <p className="mt-1 text-xs font-semibold text-gray-400">
            {t(
              "student.profile.studentRecordDescription",
              "School-managed identity and guardian details.",
            )}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {t("student.profile.linked", "Linked")}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
        {fields.map((item) => (
          <div
            key={item.label}
            className="flex flex-col gap-0.5 rounded-xl bg-gray-50 p-3"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              {item.label}
            </span>
            <span className="break-words font-medium text-gray-700">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MyProfile() {
  const { t } = useTranslation();
  const {
    data: profile,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useStudentProfile();
  const updateProfile = useUpdateStudentProfile();
  const [form, setForm] = useState<ProfileFormValues>({
    name: "",
    email: "",
    phone: "",
  });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm(toProfileForm(profile));
      setDirty(false);
    }
  }, [profile]);

  const initials = useMemo(() => initialsFor(profile?.name), [profile?.name]);

  function handleChange(field: keyof ProfileFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setDirty(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateProfile.mutate(toProfilePayload(form), {
      onSuccess: (updated) => {
        setForm(toProfileForm(updated));
        setDirty(false);
        toast.success(t("student.profile.saved", "Profile updated"));
      },
      onError: () =>
        toast.error(t("student.profile.saveFailed", "Failed to update profile")),
    });
  }

  if (isLoading) {
    return <LoadingProfile />;
  }

  if (isError || !profile) {
    return (
      <ErrorPanel
        title={t("student.profile.errorTitle", "Profile unavailable")}
        description={t(
          "student.profile.errorDescription",
          "Your profile could not be loaded right now.",
        )}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  const isSaving = updateProfile.isPending;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-sky-500 text-xl font-bold text-white shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-gray-900">
                {profile.name}
              </h2>
              <p className="truncate text-sm text-gray-500">{profile.email}</p>
              <span className="mt-1 inline-block rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-600">
                {profile.student_record?.grade
                  ? t("student.profile.gradeValue", "Grade {{grade}}", {
                      grade: profile.student_record.grade,
                    })
                  : t("student.profile.student", "Student")}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  {t("student.profile.fullName", "Full name")}
                </label>
                <div className="relative">
                  <User className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) =>
                      handleChange("name", event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 ps-9 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  {t("student.profile.emailAddress", "Email address")}
                </label>
                <div className="relative">
                  <Mail className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      handleChange("email", event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 ps-9 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  {t("student.profile.phone", "Phone")}
                </label>
                <div className="relative">
                  <Phone className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      handleChange("phone", event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 ps-9 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>
            </div>

            {dirty ? (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isSaving
                  ? t("common.saving", "Saving")
                  : t("student.profile.saveChanges", "Save changes")}
              </button>
            ) : null}
          </form>
        </div>

        <StudentRecordCard profile={profile} />
      </div>
    </motion.div>
  );
}

function ToggleRow({
  checked,
  description,
  disabled,
  label,
  onChange,
  t,
}: {
  checked: boolean;
  description: string;
  disabled: boolean;
  label: string;
  onChange: () => void;
  t: TranslationFn;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-gray-50 py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <Bell className="mt-0.5 h-4 w-4 text-gray-400" />
        <div>
          <p className="text-sm font-medium text-gray-800">{label}</p>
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
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
          checked ? "bg-sky-500" : "bg-gray-200"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
        <span className="sr-only">{t("common.toggle", "Toggle")}</span>
      </button>
    </div>
  );
}

function Preferences() {
  const { t } = useTranslation();
  const {
    data: savedPreferences,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useStudentProfilePreferences();
  const updatePreferences = useUpdateStudentProfilePreferences();
  const [preferences, setPreferences] =
    useState<StudentProfilePreferences | null>(null);

  useEffect(() => {
    if (savedPreferences) {
      setPreferences(savedPreferences);
    }
  }, [savedPreferences]);

  function toggle(key: keyof StudentProfilePreferences) {
    if (!preferences) return;
    const updated = { ...preferences, [key]: !preferences[key] };
    setPreferences(updated);
    updatePreferences.mutate(updated, {
      onSuccess: (persisted) => {
        setPreferences(persisted);
        toast.success(
          t("student.profile.preferenceSaved", "Preference saved"),
        );
      },
      onError: () => {
        void refetch();
        toast.error(
          t("student.profile.preferenceFailed", "Failed to save preference"),
        );
      },
    });
  }

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto p-3 md:p-4 xl:p-6">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="h-16 animate-pulse rounded-2xl bg-gray-100" />
          <div className="h-56 animate-pulse rounded-2xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (isError || !preferences) {
    return (
      <ErrorPanel
        title={t("student.profile.preferencesErrorTitle", "Preferences unavailable")}
        description={t(
          "student.profile.preferencesErrorDescription",
          "Your portal preferences could not be loaded right now.",
        )}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  const isSaving = updatePreferences.isPending;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 shadow-sm">
            <Settings className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.profile.preferences", "Preferences")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "student.profile.preferencesSubtitle",
                "Customize your portal notifications.",
              )}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <ToggleRow
            checked={preferences.assignmentReminders}
            description={t(
              "student.profile.assignmentRemindersDescription",
              "Get notified before assignment due dates.",
            )}
            disabled={isSaving}
            label={t("student.profile.assignmentReminders", "Assignment reminders")}
            onChange={() => toggle("assignmentReminders")}
            t={t}
          />
          <ToggleRow
            checked={preferences.gradeNotifications}
            description={t(
              "student.profile.gradeNotificationsDescription",
              "Alert when new grades are posted.",
            )}
            disabled={isSaving}
            label={t("student.profile.gradeNotifications", "Grade notifications")}
            onChange={() => toggle("gradeNotifications")}
            t={t}
          />
          <ToggleRow
            checked={preferences.emailAnnouncements}
            description={t(
              "student.profile.emailAnnouncementsDescription",
              "Receive school announcements by email.",
            )}
            disabled={isSaving}
            label={t("student.profile.emailAnnouncements", "Email announcements")}
            onChange={() => toggle("emailAnnouncements")}
            t={t}
          />
        </div>
      </div>
    </motion.div>
  );
}

function NotificationPreferences() {
  const { t } = useTranslation();
  const {
    data: savedPreferences,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useStudentNotificationPreferences();
  const updatePreferences = useUpdateStudentNotificationPreferences();
  const [preferences, setPreferences] =
    useState<StudentNotificationPreferences | null>(null);

  useEffect(() => {
    if (savedPreferences) {
      setPreferences(savedPreferences);
    }
  }, [savedPreferences]);

  function toggle(key: keyof StudentNotificationPreferences) {
    if (!preferences) return;
    const updated = { ...preferences, [key]: !preferences[key] };
    setPreferences(updated);
    updatePreferences.mutate(updated, {
      onSuccess: (persisted) => {
        setPreferences(persisted);
        toast.success(
          t(
            "student.profile.notificationPreferenceSaved",
            "Notification preference saved",
          ),
        );
      },
      onError: () => {
        void refetch();
        toast.error(
          t(
            "student.profile.notificationPreferenceFailed",
            "Failed to save notification preference",
          ),
        );
      },
    });
  }

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto p-3 md:p-4 xl:p-6">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="h-16 animate-pulse rounded-2xl bg-gray-100" />
          <div className="h-72 animate-pulse rounded-2xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (isError || !preferences) {
    return (
      <ErrorPanel
        title={t(
          "student.profile.notificationPreferencesErrorTitle",
          "Notification preferences unavailable",
        )}
        description={t(
          "student.profile.notificationPreferencesErrorDescription",
          "Your notification preferences could not be loaded right now.",
        )}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  const isSaving = updatePreferences.isPending;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 shadow-sm">
            <Bell className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.profile.notificationPreferences", "Notifications")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "student.profile.notificationPreferencesSubtitle",
                "Choose which school updates should interrupt your workspace.",
              )}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <ToggleRow
            checked={preferences.newMessage}
            description={t(
              "student.profile.newMessageNotificationsDescription",
              "Alert when teachers or classmates send you a message.",
            )}
            disabled={isSaving}
            label={t("student.profile.newMessageNotifications", "Messages")}
            onChange={() => toggle("newMessage")}
            t={t}
          />
          <ToggleRow
            checked={preferences.assignmentDue}
            description={t(
              "student.profile.assignmentDueNotificationsDescription",
              "Alert when assignments approach their due date.",
            )}
            disabled={isSaving}
            label={t(
              "student.profile.assignmentDueNotifications",
              "Assignment due alerts",
            )}
            onChange={() => toggle("assignmentDue")}
            t={t}
          />
          <ToggleRow
            checked={preferences.gradeAlert}
            description={t(
              "student.profile.gradeAlertNotificationsDescription",
              "Alert when a posted grade becomes available.",
            )}
            disabled={isSaving}
            label={t("student.profile.gradeAlertNotifications", "Grade alerts")}
            onChange={() => toggle("gradeAlert")}
            t={t}
          />
          <ToggleRow
            checked={preferences.attendanceAlert}
            description={t(
              "student.profile.attendanceAlertNotificationsDescription",
              "Alert when attendance records change.",
            )}
            disabled={isSaving}
            label={t(
              "student.profile.attendanceAlertNotifications",
              "Attendance alerts",
            )}
            onChange={() => toggle("attendanceAlert")}
            t={t}
          />
          <ToggleRow
            checked={preferences.announcements}
            description={t(
              "student.profile.announcementNotificationsDescription",
              "Alert for school announcements and campus updates.",
            )}
            disabled={isSaving}
            label={t("student.profile.announcementNotifications", "Announcements")}
            onChange={() => toggle("announcements")}
            t={t}
          />
          <ToggleRow
            checked={preferences.emailDigest}
            description={t(
              "student.profile.emailDigestNotificationsDescription",
              "Save your preference for summary emails when email delivery is enabled.",
            )}
            disabled={isSaving}
            label={t("student.profile.emailDigestNotifications", "Email digest")}
            onChange={() => toggle("emailDigest")}
            t={t}
          />
          <ToggleRow
            checked={preferences.pushEnabled}
            description={t(
              "student.profile.pushNotificationsDescription",
              "Save your preference for browser push alerts when push delivery is enabled.",
            )}
            disabled={isSaving}
            label={t("student.profile.pushNotifications", "Push alerts")}
            onChange={() => toggle("pushEnabled")}
            t={t}
          />
        </div>
      </div>
    </motion.div>
  );
}

export const studentProfileViewKeys = [
  "my-profile",
  "preferences",
  "notifications",
] as const;

type StudentProfileViewKey = (typeof studentProfileViewKeys)[number];

const studentProfileViewKeySet: ReadonlySet<string> = new Set(
  studentProfileViewKeys,
);

function isStudentProfileViewKey(
  value: string,
): value is StudentProfileViewKey {
  return studentProfileViewKeySet.has(value);
}

const componentMap: Record<StudentProfileViewKey, ComponentType> = {
  "my-profile": MyProfile,
  preferences: Preferences,
  notifications: NotificationPreferences,
};

export default function StudentProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentProfileViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentProfileViewKey(slug)) {
      navigate("/s/profile/my-profile", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
