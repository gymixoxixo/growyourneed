import { Loader2, RefreshCw, Save, Settings } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useTeacherMessageDefaults,
  useUpdateTeacherMessageDefaults,
  type TeacherMessageDefaultGeneralPrefs,
  type TeacherMessageDefaultReplyPrefs,
  type TeacherMessageDefaultSchedulingPrefs,
  type TeacherMessageDefaultTimezone,
  type TeacherMessageDefaultsPreference,
  type TeacherMessageReplyDelay,
} from "../../../../hooks/teacher";
import {
  teacherMessageDefaultReplyDelays,
  teacherMessageDefaultSignatureMaxLength,
  teacherMessageDefaultSubjectMaxLength,
  teacherMessageDefaultTimezones,
  teacherMessageDefaultsPreferenceDefaults,
} from "../../../../../shared/teacher-message-preferences";

type Tab = "general" | "reply" | "scheduling";

const tabs: Tab[] = ["general", "reply", "scheduling"];

const replyDelayLabels: Record<
  TeacherMessageReplyDelay,
  { labelKey: string; fallback: string }
> = {
  immediately: {
    labelKey: "teacher.messageDefaults.replyDelays.immediately",
    fallback: "Immediately",
  },
  "1h": {
    labelKey: "teacher.messageDefaults.replyDelays.oneHour",
    fallback: "After 1 hour",
  },
  "24h": {
    labelKey: "teacher.messageDefaults.replyDelays.oneDay",
    fallback: "After 24 hours",
  },
};

const timezoneLabels: Record<
  TeacherMessageDefaultTimezone,
  { labelKey: string; fallback: string }
> = {
  UTC: {
    labelKey: "teacher.messageDefaults.timezones.utc",
    fallback: "UTC",
  },
  "America/New_York": {
    labelKey: "teacher.messageDefaults.timezones.eastern",
    fallback: "Eastern",
  },
  "America/Chicago": {
    labelKey: "teacher.messageDefaults.timezones.central",
    fallback: "Central",
  },
  "America/Los_Angeles": {
    labelKey: "teacher.messageDefaults.timezones.pacific",
    fallback: "Pacific",
  },
  "Europe/London": {
    labelKey: "teacher.messageDefaults.timezones.london",
    fallback: "London",
  },
};

const isTeacherMessageReplyDelay = (
  value: string,
): value is TeacherMessageReplyDelay =>
  teacherMessageDefaultReplyDelays.includes(value as TeacherMessageReplyDelay);

const isTeacherMessageDefaultTimezone = (
  value: string,
): value is TeacherMessageDefaultTimezone =>
  teacherMessageDefaultTimezones.includes(
    value as TeacherMessageDefaultTimezone,
  );

const clonePreference = (
  preference: TeacherMessageDefaultsPreference,
): TeacherMessageDefaultsPreference => ({
  general: { ...preference.general },
  reply: { ...preference.reply },
  scheduling: { ...preference.scheduling },
});

export default function Defaults() {
  const { t } = useTranslation();
  const {
    data: preference,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherMessageDefaults();
  const updateDefaults = useUpdateTeacherMessageDefaults();

  const [tab, setTab] = useState<Tab>("general");
  const [general, setGeneral] = useState<TeacherMessageDefaultGeneralPrefs>(
    () => ({ ...teacherMessageDefaultsPreferenceDefaults.general }),
  );
  const [reply, setReply] = useState<TeacherMessageDefaultReplyPrefs>(() => ({
    ...teacherMessageDefaultsPreferenceDefaults.reply,
  }));
  const [scheduling, setScheduling] =
    useState<TeacherMessageDefaultSchedulingPrefs>(() => ({
      ...teacherMessageDefaultsPreferenceDefaults.scheduling,
    }));
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (preference) {
      const nextPreference = clonePreference(preference);
      setGeneral(nextPreference.general);
      setReply(nextPreference.reply);
      setScheduling(nextPreference.scheduling);
      setDirty(false);
    }
  }, [preference]);

  const setGeneralValue = (
    patch: Partial<TeacherMessageDefaultGeneralPrefs>,
  ) => {
    setGeneral((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const setReplyValue = (patch: Partial<TeacherMessageDefaultReplyPrefs>) => {
    setReply((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const setSchedulingValue = (
    patch: Partial<TeacherMessageDefaultSchedulingPrefs>,
  ) => {
    setScheduling((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const getTabLabel = (item: Tab) => {
    if (item === "general") {
      return t("teacher.messageDefaults.tabs.general", "General");
    }

    if (item === "reply") {
      return t("teacher.messageDefaults.tabs.reply", "Reply");
    }

    return t("teacher.messageDefaults.tabs.scheduling", "Scheduling");
  };

  const save = () => {
    const payload: TeacherMessageDefaultsPreference = {
      general: {
        signature: general.signature.trim(),
        defaultSubject: general.defaultSubject.trim(),
        autoReply: general.autoReply,
      },
      reply,
      scheduling,
    };

    updateDefaults.mutate(payload, {
      onSuccess: (savedPreference) => {
        const nextPreference = clonePreference(savedPreference);
        setGeneral(nextPreference.general);
        setReply(nextPreference.reply);
        setScheduling(nextPreference.scheduling);
        setDirty(false);
        toast.success(
          t("teacher.messageDefaults.saved", "Message defaults saved."),
        );
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "teacher.messageDefaults.saveFailed",
              "Failed to save message defaults.",
            ),
        );
      },
    });
  };

  const isSaving = updateDefaults.isPending;

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2
          className="h-6 w-6 animate-spin text-indigo-500"
          aria-hidden="true"
        />
        <span className="sr-only">
          {t("teacher.messageDefaults.loading", "Loading message defaults")}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <Settings className="mx-auto h-10 w-10 text-red-300" />
          <h1 className="mt-3 text-base font-black text-gray-900">
            {t(
              "teacher.messageDefaults.unavailable",
              "Message defaults are unavailable",
            )}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t(
              "teacher.messageDefaults.retryHelp",
              "Refresh the page section to try loading your saved defaults again.",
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
              <Settings className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black text-gray-900">
                {t("teacher.messageDefaults.title", "Message Defaults")}
              </h1>
              <p className="text-xs text-gray-400">
                {t(
                  "teacher.messageDefaults.subtitle",
                  "Default messaging preferences",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={save}
            disabled={isSaving || !dirty}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {isSaving ? t("common.saving", "Saving...") : t("common.save", "Save")}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              disabled={isSaving}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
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
          {tab === "general" ? (
            <>
              <div>
                <label
                  htmlFor="teacher-message-default-subject"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                >
                  {t(
                    "teacher.messageDefaults.defaultSubject",
                    "Default Subject Prefix",
                  )}
                </label>
                <input
                  id="teacher-message-default-subject"
                  type="text"
                  value={general.defaultSubject}
                  maxLength={teacherMessageDefaultSubjectMaxLength}
                  onChange={(event) =>
                    setGeneralValue({ defaultSubject: event.target.value })
                  }
                  disabled={isSaving}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-3">
                  <label
                    htmlFor="teacher-message-default-signature"
                    className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t("teacher.messageDefaults.signature", "Email Signature")}
                  </label>
                  <span className="text-[11px] font-medium text-gray-400">
                    {general.signature.length}/
                    {teacherMessageDefaultSignatureMaxLength}
                  </span>
                </div>
                <textarea
                  id="teacher-message-default-signature"
                  value={general.signature}
                  maxLength={teacherMessageDefaultSignatureMaxLength}
                  onChange={(event) =>
                    setGeneralValue({ signature: event.target.value })
                  }
                  rows={4}
                  disabled={isSaving}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 p-3 hover:bg-gray-50">
                <span className="text-sm text-gray-700">
                  {t(
                    "teacher.messageDefaults.autoReply",
                    "Enable auto-reply when unavailable",
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={general.autoReply}
                  onChange={(event) =>
                    setGeneralValue({ autoReply: event.target.checked })
                  }
                  disabled={isSaving}
                  className="h-4 w-4 rounded text-indigo-600 disabled:cursor-wait"
                />
              </label>
            </>
          ) : null}

          {tab === "reply" ? (
            <>
              <div>
                <label
                  htmlFor="teacher-message-default-reply-delay"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                >
                  {t("teacher.messageDefaults.replyDelay", "Reply Delay")}
                </label>
                <select
                  id="teacher-message-default-reply-delay"
                  value={reply.replyDelay}
                  onChange={(event) => {
                    const nextDelay = event.target.value;
                    if (isTeacherMessageReplyDelay(nextDelay)) {
                      setReplyValue({ replyDelay: nextDelay });
                    }
                  }}
                  disabled={isSaving}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                >
                  {teacherMessageDefaultReplyDelays.map((delay) => (
                    <option key={delay} value={delay}>
                      {t(
                        replyDelayLabels[delay].labelKey,
                        replyDelayLabels[delay].fallback,
                      )}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 p-3 hover:bg-gray-50">
                <span className="text-sm text-gray-700">
                  {t(
                    "teacher.messageDefaults.includeOriginal",
                    "Include original message in reply",
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={reply.includeOriginal}
                  onChange={(event) =>
                    setReplyValue({ includeOriginal: event.target.checked })
                  }
                  disabled={isSaving}
                  className="h-4 w-4 rounded text-indigo-600 disabled:cursor-wait"
                />
              </label>
            </>
          ) : null}

          {tab === "scheduling" ? (
            <>
              <div>
                <label
                  htmlFor="teacher-message-default-send-time"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                >
                  {t("teacher.messageDefaults.sendAt", "Default Send Time")}
                </label>
                <input
                  id="teacher-message-default-send-time"
                  type="time"
                  value={scheduling.sendAt}
                  onChange={(event) =>
                    setSchedulingValue({ sendAt: event.target.value })
                  }
                  disabled={isSaving}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                />
              </div>
              <div>
                <label
                  htmlFor="teacher-message-default-timezone"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                >
                  {t("teacher.messageDefaults.timezone", "Timezone")}
                </label>
                <select
                  id="teacher-message-default-timezone"
                  value={scheduling.timezone}
                  onChange={(event) => {
                    const nextTimezone = event.target.value;
                    if (isTeacherMessageDefaultTimezone(nextTimezone)) {
                      setSchedulingValue({ timezone: nextTimezone });
                    }
                  }}
                  disabled={isSaving}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                >
                  {teacherMessageDefaultTimezones.map((timezone) => (
                    <option key={timezone} value={timezone}>
                      {t(
                        timezoneLabels[timezone].labelKey,
                        timezoneLabels[timezone].fallback,
                      )}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
