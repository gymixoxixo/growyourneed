import { Bell, Loader2, RefreshCw, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useTeacherMessageNotifications,
  useUpdateTeacherMessageNotifications,
  type TeacherMessageNotificationChannels,
  type TeacherMessageNotificationQuietHours,
  type TeacherMessageNotificationRules,
} from "../../../../hooks/teacher";
import {
  teacherMessageNotificationsPreferenceDefaults,
  type TeacherMessageNotificationsPreference,
} from "../../../../../shared/teacher-message-preferences";

type Tab = "channels" | "rules" | "quiet";

const tabs: Tab[] = ["channels", "rules", "quiet"];

const channelOptions: Array<{
  key: keyof TeacherMessageNotificationChannels;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "email",
    labelKey: "teacher.messageNotifications.channels.email",
    fallback: "Email Notifications",
  },
  {
    key: "push",
    labelKey: "teacher.messageNotifications.channels.push",
    fallback: "Push Notifications",
  },
  {
    key: "sms",
    labelKey: "teacher.messageNotifications.channels.sms",
    fallback: "SMS Notifications",
  },
];

const ruleOptions: Array<{
  key: keyof TeacherMessageNotificationRules;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "newMessage",
    labelKey: "teacher.messageNotifications.rules.newMessage",
    fallback: "New message received",
  },
  {
    key: "reply",
    labelKey: "teacher.messageNotifications.rules.reply",
    fallback: "Reply to your message",
  },
  {
    key: "urgent",
    labelKey: "teacher.messageNotifications.rules.urgent",
    fallback: "Message marked urgent",
  },
  {
    key: "unreadReminder",
    labelKey: "teacher.messageNotifications.rules.unreadReminder",
    fallback: "Unread reminder after 24h",
  },
];

const clonePreference = (
  preference: TeacherMessageNotificationsPreference,
): TeacherMessageNotificationsPreference => ({
  channels: { ...preference.channels },
  rules: { ...preference.rules },
  quiet: { ...preference.quiet },
});

export default function MessageNotifications() {
  const { t } = useTranslation();
  const {
    data: preference,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherMessageNotifications();
  const updateNotifications = useUpdateTeacherMessageNotifications();

  const [tab, setTab] = useState<Tab>("channels");
  const [channels, setChannels] = useState<TeacherMessageNotificationChannels>(
    teacherMessageNotificationsPreferenceDefaults.channels,
  );
  const [quiet, setQuiet] = useState<TeacherMessageNotificationQuietHours>(
    teacherMessageNotificationsPreferenceDefaults.quiet,
  );
  const [rules, setRules] = useState<TeacherMessageNotificationRules>(
    teacherMessageNotificationsPreferenceDefaults.rules,
  );
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (preference) {
      const nextPreference = clonePreference(preference);
      setChannels(nextPreference.channels);
      setQuiet(nextPreference.quiet);
      setRules(nextPreference.rules);
      setDirty(false);
    }
  }, [preference]);

  const save = () => {
    const payload: TeacherMessageNotificationsPreference = {
      channels,
      rules,
      quiet,
    };

    updateNotifications.mutate(payload, {
      onSuccess: (savedPreference) => {
        const nextPreference = clonePreference(savedPreference);
        setChannels(nextPreference.channels);
        setQuiet(nextPreference.quiet);
        setRules(nextPreference.rules);
        setDirty(false);
        toast.success(
          t(
            "teacher.messageNotifications.saved",
            "Notification settings saved.",
          ),
        );
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "teacher.messageNotifications.saveFailed",
              "Failed to save notification settings.",
            ),
        );
      },
    });
  };

  const setChannelValue = (
    key: keyof TeacherMessageNotificationChannels,
    value: boolean,
  ) => {
    setChannels((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  const setRuleValue = (
    key: keyof TeacherMessageNotificationRules,
    value: boolean,
  ) => {
    setRules((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  const setQuietValue = (
    patch: Partial<TeacherMessageNotificationQuietHours>,
  ) => {
    setQuiet((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const getTabLabel = (item: Tab) => {
    if (item === "quiet") {
      return t("teacher.messageNotifications.tabs.quiet", "Quiet Hours");
    }

    return t(
      `teacher.messageNotifications.tabs.${item}`,
      item === "channels" ? "Channels" : "Rules",
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2
          className="h-6 w-6 animate-spin text-indigo-500"
          aria-hidden="true"
        />
        <span className="sr-only">
          {t(
            "teacher.messageNotifications.loading",
            "Loading notification settings",
          )}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <Bell className="mx-auto h-10 w-10 text-red-300" />
          <h1 className="mt-3 text-base font-black text-gray-900">
            {t(
              "teacher.messageNotifications.unavailable",
              "Notification settings are unavailable",
            )}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t(
              "teacher.messageNotifications.retryHelp",
              "Refresh the page section to try loading your saved settings again.",
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            disabled={isFetching}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
          >
            {isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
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
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 shadow-sm">
              <Bell className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black text-gray-900">
                {t(
                  "teacher.messageNotifications.title",
                  "Notification Settings",
                )}
              </h1>
              <p className="text-xs text-gray-400">
                {t(
                  "teacher.messageNotifications.subtitle",
                  "Manage alert preferences",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={save}
            disabled={updateNotifications.isPending || !dirty}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {updateNotifications.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {updateNotifications.isPending
              ? t("common.saving", "Saving...")
              : t("common.save", "Save")}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              disabled={updateNotifications.isPending}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-colors disabled:cursor-wait disabled:opacity-60 ${
                tab === item
                  ? "bg-indigo-600 text-white"
                  : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {getTabLabel(item)}
            </button>
          ))}
        </div>

        <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          {tab === "channels" ? (
            <>
              <p className="mb-2 text-sm text-gray-500">
                {t(
                  "teacher.messageNotifications.channelsHelp",
                  "Choose how you receive message notifications.",
                )}
              </p>
              {channelOptions.map((channel) => (
                <label
                  key={channel.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 p-3 hover:bg-gray-50"
                >
                  <span className="text-sm font-medium text-gray-700">
                    {t(channel.labelKey, channel.fallback)}
                  </span>
                  <input
                    type="checkbox"
                    checked={channels[channel.key]}
                    onChange={(event) =>
                      setChannelValue(channel.key, event.target.checked)
                    }
                    disabled={updateNotifications.isPending}
                    className="h-4 w-4 rounded text-indigo-600 disabled:cursor-wait"
                  />
                </label>
              ))}
            </>
          ) : null}

          {tab === "rules" ? (
            <>
              <p className="text-sm text-gray-500">
                {t(
                  "teacher.messageNotifications.rulesHelp",
                  "Configure notification rules and triggers.",
                )}
              </p>
              {ruleOptions.map((rule) => (
                <label
                  key={rule.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 p-3 hover:bg-gray-50"
                >
                  <span className="text-sm text-gray-700">
                    {t(rule.labelKey, rule.fallback)}
                  </span>
                  <input
                    type="checkbox"
                    checked={rules[rule.key]}
                    onChange={(event) =>
                      setRuleValue(rule.key, event.target.checked)
                    }
                    disabled={updateNotifications.isPending}
                    className="h-4 w-4 rounded text-indigo-600 disabled:cursor-wait"
                  />
                </label>
              ))}
            </>
          ) : null}

          {tab === "quiet" ? (
            <>
              <label className="mb-3 flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={quiet.enabled}
                  onChange={(event) =>
                    setQuietValue({ enabled: event.target.checked })
                  }
                  disabled={updateNotifications.isPending}
                  className="h-4 w-4 rounded text-indigo-600 disabled:cursor-wait"
                />
                <span className="text-sm font-medium text-gray-700">
                  {t(
                    "teacher.messageNotifications.quietEnabled",
                    "Enable quiet hours",
                  )}
                </span>
              </label>
              {quiet.enabled ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="teacher-message-quiet-start"
                      className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                    >
                      {t("teacher.messageNotifications.start", "Start")}
                    </label>
                    <input
                      id="teacher-message-quiet-start"
                      type="time"
                      value={quiet.start}
                      onChange={(event) =>
                        setQuietValue({ start: event.target.value })
                      }
                      disabled={updateNotifications.isPending}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="teacher-message-quiet-end"
                      className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                    >
                      {t("teacher.messageNotifications.end", "End")}
                    </label>
                    <input
                      id="teacher-message-quiet-end"
                      type="time"
                      value={quiet.end}
                      onChange={(event) =>
                        setQuietValue({ end: event.target.value })
                      }
                      disabled={updateNotifications.isPending}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                    />
                  </div>
                </div>
              ) : (
                <p className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm text-gray-500">
                  {t(
                    "teacher.messageNotifications.quietDisabled",
                    "Quiet hours are off. Message notifications can arrive at each hour.",
                  )}
                </p>
              )}
            </>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
