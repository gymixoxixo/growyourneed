import { AlertCircle, Bell, Loader2, RotateCcw, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  teacherNotificationPreferenceDefaults,
  type TeacherNotificationPreferences,
} from "../../../../../shared/teacher-profile";
import {
  useTeacherNotificationPreferences,
  useUpdateTeacherNotificationPreferences,
} from "../../../../hooks/teacher/useTeacherProfile";

interface NotificationPreferenceItem {
  key: keyof TeacherNotificationPreferences;
  labelKey: string;
  labelFallback: string;
  descKey: string;
  descFallback: string;
}

interface NotificationPreferenceGroup {
  labelKey: string;
  labelFallback: string;
  items: NotificationPreferenceItem[];
}

const groups: NotificationPreferenceGroup[] = [
  {
    labelKey: "teacher.profile.notifications.activityAlerts",
    labelFallback: "Activity Alerts",
    items: [
      {
        key: "newMessage",
        labelKey: "teacher.profile.notifications.newMessage",
        labelFallback: "New Messages",
        descKey: "teacher.profile.notifications.newMessageDesc",
        descFallback: "Notify when you receive a new message",
      },
      {
        key: "gradeAlert",
        labelKey: "teacher.profile.notifications.gradeAlert",
        labelFallback: "Grade Submissions",
        descKey: "teacher.profile.notifications.gradeAlertDesc",
        descFallback: "Alert when grades are reviewed by admin",
      },
      {
        key: "attendanceAlert",
        labelKey: "teacher.profile.notifications.attendanceAlert",
        labelFallback: "Attendance Reminders",
        descKey: "teacher.profile.notifications.attendanceAlertDesc",
        descFallback: "Daily reminder to record attendance",
      },
      {
        key: "assignmentDue",
        labelKey: "teacher.profile.notifications.assignmentDue",
        labelFallback: "Assignment Due Dates",
        descKey: "teacher.profile.notifications.assignmentDueDesc",
        descFallback: "Alert day before assignments are due",
      },
    ],
  },
  {
    labelKey: "teacher.profile.notifications.schoolUpdates",
    labelFallback: "School Updates",
    items: [
      {
        key: "announcements",
        labelKey: "teacher.profile.notifications.announcements",
        labelFallback: "School Announcements",
        descKey: "teacher.profile.notifications.announcementsDesc",
        descFallback: "Receive school-wide announcements",
      },
      {
        key: "systemUpdates",
        labelKey: "teacher.profile.notifications.systemUpdates",
        labelFallback: "System Updates",
        descKey: "teacher.profile.notifications.systemUpdatesDesc",
        descFallback: "Platform updates and maintenance notices",
      },
    ],
  },
  {
    labelKey: "teacher.profile.notifications.deliveryMethods",
    labelFallback: "Delivery Methods",
    items: [
      {
        key: "emailDigest",
        labelKey: "teacher.profile.notifications.emailDigest",
        labelFallback: "Email Digest",
        descKey: "teacher.profile.notifications.emailDigestDesc",
        descFallback: "Daily summary email of all activities",
      },
      {
        key: "pushEnabled",
        labelKey: "teacher.profile.notifications.pushEnabled",
        labelFallback: "Push Notifications",
        descKey: "teacher.profile.notifications.pushEnabledDesc",
        descFallback: "Browser push notifications",
      },
    ],
  },
];

export default function Notifications() {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useState<TeacherNotificationPreferences>({
    ...teacherNotificationPreferenceDefaults,
  });
  const {
    data: savedPrefs,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useTeacherNotificationPreferences();
  const saveMutation = useUpdateTeacherNotificationPreferences();

  useEffect(() => {
    if (savedPrefs) {
      setPrefs({ ...teacherNotificationPreferenceDefaults, ...savedPrefs });
    }
  }, [savedPrefs]);

  function toggle(key: keyof TeacherNotificationPreferences) {
    setPrefs((current) => ({ ...current, [key]: !current[key] }));
  }

  function save() {
    saveMutation.mutate(prefs, {
      onSuccess: () =>
        toast.success(
          t(
            "teacher.profile.notifications.saved",
            "Notification preferences saved",
          ),
        ),
      onError: () =>
        toast.error(
          t(
            "teacher.profile.notifications.saveError",
            "Failed to save preferences",
          ),
        ),
    });
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <h1 className="mt-3 text-sm font-bold text-gray-900">
            {t(
              "teacher.profile.notifications.errorTitle",
              "Notification preferences unavailable",
            )}
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            {t(
              "teacher.profile.notifications.errorDescription",
              "Your notification preferences could not be loaded right now.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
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
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
            <Bell className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t(
                "teacher.profile.notifications.title",
                "Notification Preferences",
              )}
            </h1>
            <p className="text-xs text-gray-400">
              {t(
                "teacher.profile.notifications.subtitle",
                "Control your alert channels",
              )}
            </p>
          </div>
        </div>

        {groups.map((group) => (
          <div
            key={group.labelKey}
            className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
          >
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
              {t(group.labelKey, group.labelFallback)}
            </h2>
            <div className="space-y-3">
              {group.items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 py-1"
                >
                  <div>
                    <div className="text-sm font-medium text-gray-800">
                      {t(item.labelKey, item.labelFallback)}
                    </div>
                    <div className="text-xs text-gray-500">
                      {t(item.descKey, item.descFallback)}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-pressed={prefs[item.key]}
                    onClick={() => toggle(item.key)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${prefs[item.key] ? "bg-indigo-600" : "bg-gray-200"}`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${prefs[item.key] ? "translate-x-5" : "translate-x-0.5"}`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={save}
          disabled={saveMutation.isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saveMutation.isPending
            ? t("common.saving", "Saving...")
            : t(
                "teacher.profile.notifications.save",
                "Save Preferences",
              )}
        </button>
      </div>
    </motion.div>
  );
}
