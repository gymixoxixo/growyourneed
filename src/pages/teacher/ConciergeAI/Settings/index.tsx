import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Settings,
  Wifi,
  WifiOff,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAIProvider } from "../../../../hooks/admin-school/useConversations";
import {
  useTeacherAiPreferences,
  useUpdateTeacherAiPreferences,
  type TeacherAiPreferenceHistoryRetention,
  type TeacherAiPreferenceLanguage,
  type TeacherAiPreferenceTone,
  type TeacherAiPreferences,
} from "../../../../hooks/teacher";
import {
  teacherAiPreferenceDefaults,
  teacherAiPreferenceHistoryRetentions,
  teacherAiPreferenceLanguages,
  teacherAiPreferenceTones,
} from "../../../../../shared/teacher-ai-preferences";

type ToggleKey = "autoSuggest" | "contextualHelp";

const languageLabels: Record<
  TeacherAiPreferenceLanguage,
  { labelKey: string; fallback: string }
> = {
  English: {
    labelKey: "teacher.aiPreferences.languages.english",
    fallback: "English",
  },
  Spanish: {
    labelKey: "teacher.aiPreferences.languages.spanish",
    fallback: "Spanish",
  },
  French: {
    labelKey: "teacher.aiPreferences.languages.french",
    fallback: "French",
  },
  Arabic: {
    labelKey: "teacher.aiPreferences.languages.arabic",
    fallback: "Arabic",
  },
  German: {
    labelKey: "teacher.aiPreferences.languages.german",
    fallback: "German",
  },
  Portuguese: {
    labelKey: "teacher.aiPreferences.languages.portuguese",
    fallback: "Portuguese",
  },
};

const toneLabels: Record<
  TeacherAiPreferenceTone,
  { labelKey: string; fallback: string }
> = {
  Professional: {
    labelKey: "teacher.aiPreferences.tones.professional",
    fallback: "Professional",
  },
  Friendly: {
    labelKey: "teacher.aiPreferences.tones.friendly",
    fallback: "Friendly",
  },
  Formal: {
    labelKey: "teacher.aiPreferences.tones.formal",
    fallback: "Formal",
  },
  Concise: {
    labelKey: "teacher.aiPreferences.tones.concise",
    fallback: "Concise",
  },
  Detailed: {
    labelKey: "teacher.aiPreferences.tones.detailed",
    fallback: "Detailed",
  },
};

const retentionLabels: Record<
  TeacherAiPreferenceHistoryRetention,
  { labelKey: string; fallback: string }
> = {
  "1 day": {
    labelKey: "teacher.aiPreferences.retention.oneDay",
    fallback: "1 day",
  },
  "7 days": {
    labelKey: "teacher.aiPreferences.retention.sevenDays",
    fallback: "7 days",
  },
  "30 days": {
    labelKey: "teacher.aiPreferences.retention.thirtyDays",
    fallback: "30 days",
  },
  "90 days": {
    labelKey: "teacher.aiPreferences.retention.ninetyDays",
    fallback: "90 days",
  },
  Never: {
    labelKey: "teacher.aiPreferences.retention.never",
    fallback: "Never",
  },
};

const isTeacherAiPreferenceLanguage = (
  value: string,
): value is TeacherAiPreferenceLanguage =>
  teacherAiPreferenceLanguages.includes(value as TeacherAiPreferenceLanguage);

const isTeacherAiPreferenceTone = (
  value: string,
): value is TeacherAiPreferenceTone =>
  teacherAiPreferenceTones.includes(value as TeacherAiPreferenceTone);

const isTeacherAiPreferenceHistoryRetention = (
  value: string,
): value is TeacherAiPreferenceHistoryRetention =>
  teacherAiPreferenceHistoryRetentions.includes(
    value as TeacherAiPreferenceHistoryRetention,
  );

const clonePreferences = (
  preferences: TeacherAiPreferences,
): TeacherAiPreferences => ({ ...preferences });

export default function AISettings() {
  const { t } = useTranslation();
  const {
    data: providerInfo,
    isLoading: providerIsLoading,
    isFetching: providerIsFetching,
    refetch: refetchProvider,
  } = useAIProvider();
  const {
    data: savedPreferences,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherAiPreferences();
  const updatePreferences = useUpdateTeacherAiPreferences();

  const [preferences, setPreferences] = useState<TeacherAiPreferences>(() =>
    clonePreferences(teacherAiPreferenceDefaults),
  );
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (savedPreferences) {
      setPreferences(clonePreferences(savedPreferences));
      setDirty(false);
    }
  }, [savedPreferences]);

  const setPreferenceValue = (patch: Partial<TeacherAiPreferences>) => {
    setPreferences((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const togglePreference = (key: ToggleKey) => {
    setPreferences((current) => ({ ...current, [key]: !current[key] }));
    setDirty(true);
  };

  const save = () => {
    updatePreferences.mutate(preferences, {
      onSuccess: (saved) => {
        setPreferences(clonePreferences(saved));
        setDirty(false);
        toast.success(
          t("teacher.aiPreferences.saved", "AI preferences saved."),
        );
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "teacher.aiPreferences.saveFailed",
              "Failed to save AI preferences.",
            ),
        );
      },
    });
  };

  const providerLabel = providerInfo
    ? `${providerInfo.provider === "gemini" ? "Gemini" : "Ollama"} - ${
        providerInfo.model
      }`
    : t("teacher.aiPreferences.providerLoading", "Loading provider...");
  const providerStatus = providerInfo?.statusMessage
    ? providerInfo.statusMessage
    : t(
        "teacher.aiPreferences.providerChecking",
        "Checking provider status...",
      );
  const isSaving = updatePreferences.isPending;
  const toggleOptions: Array<{
    key: ToggleKey;
    label: string;
    description: string;
  }> = [
    {
      key: "autoSuggest",
      label: t(
        "teacher.aiPreferences.autoSuggest",
        "Auto-Suggest Responses",
      ),
      description: t(
        "teacher.aiPreferences.autoSuggestDescription",
        "Show AI suggestions while typing",
      ),
    },
    {
      key: "contextualHelp",
      label: t("teacher.aiPreferences.contextualHelp", "Contextual Help"),
      description: t(
        "teacher.aiPreferences.contextualHelpDescription",
        "AI adapts based on current page context",
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2
          className="h-6 w-6 animate-spin text-indigo-500"
          aria-hidden="true"
        />
        <span className="sr-only">
          {t("teacher.aiPreferences.loading", "Loading AI preferences")}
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
              "teacher.aiPreferences.unavailable",
              "AI preferences are unavailable",
            )}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t(
              "teacher.aiPreferences.retryHelp",
              "Refresh this section to try loading your saved preferences again.",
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
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
              <Settings className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black text-gray-900">
                {t("teacher.aiPreferences.title", "AI Settings")}
              </h1>
              <p className="text-xs text-gray-400">
                {t(
                  "teacher.aiPreferences.subtitle",
                  "Configure AI preferences",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void refetchProvider();
            }}
            disabled={providerIsFetching}
            aria-label={t(
              "teacher.aiPreferences.refreshProvider",
              "Refresh provider status",
            )}
            className="rounded-xl border border-gray-200 bg-white p-2 text-gray-500 transition-colors hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${providerIsFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="space-y-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {providerInfo?.ready ? (
                <Wifi className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <WifiOff className="h-4 w-4 shrink-0 text-red-400" />
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-gray-800">
                  {providerLabel}
                </p>
                <p className="mt-0.5 text-[10px] text-gray-400">
                  {providerStatus}
                </p>
              </div>
            </div>
            {providerInfo?.ready ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-500"
                aria-hidden="true"
              />
            ) : providerIsLoading ? (
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin text-gray-400"
                aria-hidden="true"
              />
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="teacher-ai-response-language"
                className="mb-1 block text-xs font-medium text-gray-600"
              >
                {t(
                  "teacher.aiPreferences.responseLanguage",
                  "Response Language",
                )}
              </label>
              <select
                id="teacher-ai-response-language"
                value={preferences.language}
                onChange={(event) => {
                  const nextLanguage = event.target.value;
                  if (isTeacherAiPreferenceLanguage(nextLanguage)) {
                    setPreferenceValue({ language: nextLanguage });
                  }
                }}
                disabled={isSaving}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:cursor-wait disabled:bg-gray-50"
              >
                {teacherAiPreferenceLanguages.map((language) => (
                  <option key={language} value={language}>
                    {t(
                      languageLabels[language].labelKey,
                      languageLabels[language].fallback,
                    )}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="teacher-ai-default-tone"
                className="mb-1 block text-xs font-medium text-gray-600"
              >
                {t("teacher.aiPreferences.defaultTone", "Default Tone")}
              </label>
              <select
                id="teacher-ai-default-tone"
                value={preferences.tone}
                onChange={(event) => {
                  const nextTone = event.target.value;
                  if (isTeacherAiPreferenceTone(nextTone)) {
                    setPreferenceValue({ tone: nextTone });
                  }
                }}
                disabled={isSaving}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:cursor-wait disabled:bg-gray-50"
              >
                {teacherAiPreferenceTones.map((tone) => (
                  <option key={tone} value={tone}>
                    {t(toneLabels[tone].labelKey, toneLabels[tone].fallback)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="teacher-ai-history-retention"
              className="mb-1 block text-xs font-medium text-gray-600"
            >
              {t(
                "teacher.aiPreferences.historyRetention",
                "Chat History Retention",
              )}
            </label>
            <select
              id="teacher-ai-history-retention"
              value={preferences.historyRetention}
              onChange={(event) => {
                const nextRetention = event.target.value;
                if (isTeacherAiPreferenceHistoryRetention(nextRetention)) {
                  setPreferenceValue({ historyRetention: nextRetention });
                }
              }}
              disabled={isSaving}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:cursor-wait disabled:bg-gray-50"
            >
              {teacherAiPreferenceHistoryRetentions.map((retention) => (
                <option key={retention} value={retention}>
                  {t(
                    retentionLabels[retention].labelKey,
                    retentionLabels[retention].fallback,
                  )}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {toggleOptions.map(({ key, label, description }) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 border-t border-gray-50 py-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800">
                    {label}
                  </div>
                  <div className="text-xs text-gray-500">{description}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences[key]}
                  onClick={() => togglePreference(key)}
                  disabled={isSaving}
                  className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-wait disabled:opacity-60 ${
                    preferences[key] ? "bg-indigo-600" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      preferences[key] ? "translate-x-5.5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={save}
            disabled={isSaving || !dirty}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {isSaving
              ? t("common.saving", "Saving...")
              : t("teacher.aiPreferences.save", "Save Preferences")}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
