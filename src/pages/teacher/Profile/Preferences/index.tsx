import { AlertCircle, Loader2, RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  teacherProfilePreferenceDateFormats,
  teacherProfilePreferenceDefaults,
  teacherProfilePreferenceLanguages,
  teacherProfilePreferenceThemes,
  teacherProfilePreferenceTimezones,
  type TeacherProfilePreferences,
} from "../../../../../shared/teacher-profile";
import {
  useTeacherProfilePreferences,
  useUpdateTeacherProfilePreferences,
} from "../../../../hooks/teacher/useTeacherProfile";

type TogglePreferenceKey = "compactView" | "showAvatars";

interface SelectField<Key extends keyof TeacherProfilePreferences> {
  key: Key;
  label: string;
  options: readonly TeacherProfilePreferences[Key][];
}

const toggleFields: Array<{
  key: TogglePreferenceKey;
  labelKey: string;
  labelFallback: string;
  descKey: string;
  descFallback: string;
}> = [
  {
    key: "compactView",
    labelKey: "teacher.profile.preferences.compactView",
    labelFallback: "Compact View",
    descKey: "teacher.profile.preferences.compactViewDesc",
    descFallback: "Reduce spacing for denser information display",
  },
  {
    key: "showAvatars",
    labelKey: "teacher.profile.preferences.showAvatars",
    labelFallback: "Show Avatars",
    descKey: "teacher.profile.preferences.showAvatarsDesc",
    descFallback: "Display student and teacher avatars in lists",
  },
];

export default function Preferences() {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useState<TeacherProfilePreferences>({
    ...teacherProfilePreferenceDefaults,
  });
  const {
    data: savedPrefs,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useTeacherProfilePreferences();
  const saveMutation = useUpdateTeacherProfilePreferences();

  useEffect(() => {
    if (savedPrefs) {
      setPrefs({ ...teacherProfilePreferenceDefaults, ...savedPrefs });
    }
  }, [savedPrefs]);

  function save() {
    saveMutation.mutate(prefs, {
      onSuccess: () =>
        toast.success(
          t("teacher.profile.preferences.saved", "Preferences saved"),
        ),
      onError: () =>
        toast.error(
          t(
            "teacher.profile.preferences.saveError",
            "Failed to save preferences",
          ),
        ),
    });
  }

  const selectFields: [
    SelectField<"language">,
    SelectField<"theme">,
    SelectField<"timezone">,
    SelectField<"dateFormat">,
  ] = [
    {
      key: "language",
      label: t("teacher.profile.preferences.language", "Language"),
      options: teacherProfilePreferenceLanguages,
    },
    {
      key: "theme",
      label: t("teacher.profile.preferences.theme", "Theme"),
      options: teacherProfilePreferenceThemes,
    },
    {
      key: "timezone",
      label: t("teacher.profile.preferences.timezone", "Timezone"),
      options: teacherProfilePreferenceTimezones,
    },
    {
      key: "dateFormat",
      label: t("teacher.profile.preferences.dateFormat", "Date Format"),
      options: teacherProfilePreferenceDateFormats,
    },
  ];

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
              "teacher.profile.preferences.errorTitle",
              "Preferences unavailable",
            )}
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            {t(
              "teacher.profile.preferences.errorDescription",
              "Your teacher preferences could not be loaded right now.",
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
            <SlidersHorizontal className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("teacher.profile.preferences.title", "Preferences")}
            </h1>
            <p className="text-xs text-gray-400">
              {t(
                "teacher.profile.preferences.subtitle",
                "Customize your experience",
              )}
            </p>
          </div>
        </div>

        <div className="space-y-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {selectFields.map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  {field.label}
                </label>
                <select
                  value={prefs[field.key]}
                  onChange={(event) =>
                    setPrefs((current) => ({
                      ...current,
                      [field.key]: event.target
                        .value as TeacherProfilePreferences[typeof field.key],
                    }))
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                >
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            {toggleFields.map((field) => (
              <div
                key={field.key}
                className="flex items-center justify-between gap-4 border-t border-gray-50 py-2"
              >
                <div>
                  <div className="text-sm font-medium text-gray-800">
                    {t(field.labelKey, field.labelFallback)}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t(field.descKey, field.descFallback)}
                  </div>
                </div>
                <button
                  type="button"
                  aria-pressed={prefs[field.key]}
                  onClick={() =>
                    setPrefs((current) => ({
                      ...current,
                      [field.key]: !current[field.key],
                    }))
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${prefs[field.key] ? "bg-indigo-600" : "bg-gray-200"}`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${prefs[field.key] ? "translate-x-5" : "translate-x-0.5"}`}
                  />
                </button>
              </div>
            ))}
          </div>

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
                  "teacher.profile.preferences.save",
                  "Save Preferences",
                )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
