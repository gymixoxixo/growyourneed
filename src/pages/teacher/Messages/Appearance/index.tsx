import { Loader2, PieChart, RefreshCw, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useTeacherMessagesAppearance,
  useUpdateTeacherMessagesAppearance,
  type TeacherMessagesAppearanceDensity,
  type TeacherMessagesAppearanceFontSize,
  type TeacherMessagesAppearanceLayoutPrefs,
  type TeacherMessagesAppearancePreference,
  type TeacherMessagesAppearancePreviewMode,
  type TeacherMessagesAppearanceSignaturePrefs,
  type TeacherMessagesAppearanceSortOrder,
  type TeacherMessagesAppearanceThemePrefs,
} from "../../../../hooks/teacher";
import {
  teacherMessagesAppearanceDensities,
  teacherMessagesAppearanceFontSizes,
  teacherMessagesAppearancePreferenceDefaults,
  teacherMessagesAppearancePreviewModes,
  teacherMessagesAppearanceSignatureMaxLength,
  teacherMessagesAppearanceSortOrders,
} from "../../../../../shared/teacher-message-preferences";

type Tab = "theme" | "layout" | "signature";

const tabs: Tab[] = ["theme", "layout", "signature"];

const fontSizeLabels: Record<
  TeacherMessagesAppearanceFontSize,
  { labelKey: string; fallback: string }
> = {
  small: {
    labelKey: "teacher.messagesAppearance.fontSizes.small",
    fallback: "Small",
  },
  medium: {
    labelKey: "teacher.messagesAppearance.fontSizes.medium",
    fallback: "Medium",
  },
  large: {
    labelKey: "teacher.messagesAppearance.fontSizes.large",
    fallback: "Large",
  },
};

const densityLabels: Record<
  TeacherMessagesAppearanceDensity,
  { labelKey: string; fallback: string }
> = {
  compact: {
    labelKey: "teacher.messagesAppearance.densities.compact",
    fallback: "Compact",
  },
  comfortable: {
    labelKey: "teacher.messagesAppearance.densities.comfortable",
    fallback: "Comfortable",
  },
  spacious: {
    labelKey: "teacher.messagesAppearance.densities.spacious",
    fallback: "Spacious",
  },
};

const previewLabels: Record<
  TeacherMessagesAppearancePreviewMode,
  { labelKey: string; fallback: string }
> = {
  split: {
    labelKey: "teacher.messagesAppearance.preview.split",
    fallback: "Split",
  },
  full: {
    labelKey: "teacher.messagesAppearance.preview.full",
    fallback: "Full",
  },
  hidden: {
    labelKey: "teacher.messagesAppearance.preview.hidden",
    fallback: "Hidden",
  },
};

const sortOrderLabels: Record<
  TeacherMessagesAppearanceSortOrder,
  { labelKey: string; fallback: string }
> = {
  newest: {
    labelKey: "teacher.messagesAppearance.sort.newest",
    fallback: "Newest First",
  },
  oldest: {
    labelKey: "teacher.messagesAppearance.sort.oldest",
    fallback: "Oldest First",
  },
  unread: {
    labelKey: "teacher.messagesAppearance.sort.unread",
    fallback: "Unread First",
  },
};

const isFontSize = (
  value: string,
): value is TeacherMessagesAppearanceFontSize =>
  teacherMessagesAppearanceFontSizes.includes(
    value as TeacherMessagesAppearanceFontSize,
  );

const isDensity = (
  value: string,
): value is TeacherMessagesAppearanceDensity =>
  teacherMessagesAppearanceDensities.includes(
    value as TeacherMessagesAppearanceDensity,
  );

const isPreviewMode = (
  value: string,
): value is TeacherMessagesAppearancePreviewMode =>
  teacherMessagesAppearancePreviewModes.includes(
    value as TeacherMessagesAppearancePreviewMode,
  );

const isSortOrder = (
  value: string,
): value is TeacherMessagesAppearanceSortOrder =>
  teacherMessagesAppearanceSortOrders.includes(
    value as TeacherMessagesAppearanceSortOrder,
  );

const clonePreference = (
  preference: TeacherMessagesAppearancePreference,
): TeacherMessagesAppearancePreference => ({
  theme: { ...preference.theme },
  layout: { ...preference.layout },
  signature: { ...preference.signature },
});

export default function MessagesAppearance() {
  const { t } = useTranslation();
  const {
    data: preference,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherMessagesAppearance();
  const updateAppearance = useUpdateTeacherMessagesAppearance();

  const [tab, setTab] = useState<Tab>("theme");
  const [theme, setTheme] = useState<TeacherMessagesAppearanceThemePrefs>(
    () => ({ ...teacherMessagesAppearancePreferenceDefaults.theme }),
  );
  const [layout, setLayout] = useState<TeacherMessagesAppearanceLayoutPrefs>(
    () => ({ ...teacherMessagesAppearancePreferenceDefaults.layout }),
  );
  const [signature, setSignature] =
    useState<TeacherMessagesAppearanceSignaturePrefs>(() => ({
      ...teacherMessagesAppearancePreferenceDefaults.signature,
    }));
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (preference) {
      const nextPreference = clonePreference(preference);
      setTheme(nextPreference.theme);
      setLayout(nextPreference.layout);
      setSignature(nextPreference.signature);
      setDirty(false);
    }
  }, [preference]);

  const setThemeValue = (
    patch: Partial<TeacherMessagesAppearanceThemePrefs>,
  ) => {
    setTheme((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const setLayoutValue = (
    patch: Partial<TeacherMessagesAppearanceLayoutPrefs>,
  ) => {
    setLayout((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const setSignatureValue = (
    patch: Partial<TeacherMessagesAppearanceSignaturePrefs>,
  ) => {
    setSignature((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const getTabLabel = (item: Tab) => {
    if (item === "theme") {
      return t("teacher.messagesAppearance.tabs.theme", "Theme");
    }

    if (item === "layout") {
      return t("teacher.messagesAppearance.tabs.layout", "Layout");
    }

    return t("teacher.messagesAppearance.tabs.signature", "Signature");
  };

  const save = () => {
    const payload: TeacherMessagesAppearancePreference = {
      theme,
      layout,
      signature: {
        text: signature.text.trim(),
        showAvatar: signature.showAvatar,
      },
    };

    updateAppearance.mutate(payload, {
      onSuccess: (savedPreference) => {
        const nextPreference = clonePreference(savedPreference);
        setTheme(nextPreference.theme);
        setLayout(nextPreference.layout);
        setSignature(nextPreference.signature);
        setDirty(false);
        toast.success(
          t(
            "teacher.messagesAppearance.saved",
            "Appearance settings saved.",
          ),
        );
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "teacher.messagesAppearance.saveFailed",
              "Failed to save appearance settings.",
            ),
        );
      },
    });
  };

  const isSaving = updateAppearance.isPending;

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2
          className="h-6 w-6 animate-spin text-indigo-500"
          aria-hidden="true"
        />
        <span className="sr-only">
          {t(
            "teacher.messagesAppearance.loading",
            "Loading appearance settings",
          )}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <PieChart className="mx-auto h-10 w-10 text-red-300" />
          <h1 className="mt-3 text-base font-black text-gray-900">
            {t(
              "teacher.messagesAppearance.unavailable",
              "Appearance settings are unavailable",
            )}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t(
              "teacher.messagesAppearance.retryHelp",
              "Refresh the page section to try loading your saved appearance again.",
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
              <PieChart className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black text-gray-900">
                {t(
                  "teacher.messagesAppearance.title",
                  "Messages Appearance",
                )}
              </h1>
              <p className="text-xs text-gray-400">
                {t(
                  "teacher.messagesAppearance.subtitle",
                  "Customize look and feel",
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
          {tab === "theme" ? (
            <>
              <div>
                <label
                  htmlFor="teacher-messages-appearance-accent"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                >
                  {t(
                    "teacher.messagesAppearance.accentColor",
                    "Accent Color",
                  )}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="teacher-messages-appearance-accent"
                    type="color"
                    value={theme.accentColor}
                    onChange={(event) =>
                      setThemeValue({ accentColor: event.target.value })
                    }
                    disabled={isSaving}
                    className="h-10 w-10 cursor-pointer rounded-lg border border-gray-200 disabled:cursor-wait"
                  />
                  <span className="text-sm font-mono text-gray-600">
                    {theme.accentColor}
                  </span>
                </div>
              </div>

              <div>
                <p className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {t("teacher.messagesAppearance.fontSize", "Font Size")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {teacherMessagesAppearanceFontSizes.map((fontSize) => (
                    <button
                      key={fontSize}
                      type="button"
                      onClick={() => {
                        if (isFontSize(fontSize)) {
                          setThemeValue({ fontSize });
                        }
                      }}
                      disabled={isSaving}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                        theme.fontSize === fontSize
                          ? "bg-indigo-600 text-white"
                          : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {t(
                        fontSizeLabels[fontSize].labelKey,
                        fontSizeLabels[fontSize].fallback,
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {t("teacher.messagesAppearance.density", "Density")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {teacherMessagesAppearanceDensities.map((density) => (
                    <button
                      key={density}
                      type="button"
                      onClick={() => {
                        if (isDensity(density)) {
                          setThemeValue({ density });
                        }
                      }}
                      disabled={isSaving}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                        theme.density === density
                          ? "bg-indigo-600 text-white"
                          : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {t(
                        densityLabels[density].labelKey,
                        densityLabels[density].fallback,
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {tab === "layout" ? (
            <>
              <div>
                <p className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {t("teacher.messagesAppearance.previewPane", "Preview Pane")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {teacherMessagesAppearancePreviewModes.map((preview) => (
                    <button
                      key={preview}
                      type="button"
                      onClick={() => {
                        if (isPreviewMode(preview)) {
                          setLayoutValue({ preview });
                        }
                      }}
                      disabled={isSaving}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                        layout.preview === preview
                          ? "bg-indigo-600 text-white"
                          : "border border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {t(
                        previewLabels[preview].labelKey,
                        previewLabels[preview].fallback,
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label
                  htmlFor="teacher-messages-appearance-sort"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                >
                  {t(
                    "teacher.messagesAppearance.sortBy",
                    "Sort Messages By",
                  )}
                </label>
                <select
                  id="teacher-messages-appearance-sort"
                  value={layout.sortBy}
                  onChange={(event) => {
                    const nextSort = event.target.value;
                    if (isSortOrder(nextSort)) {
                      setLayoutValue({ sortBy: nextSort });
                    }
                  }}
                  disabled={isSaving}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                >
                  {teacherMessagesAppearanceSortOrders.map((sortOrder) => (
                    <option key={sortOrder} value={sortOrder}>
                      {t(
                        sortOrderLabels[sortOrder].labelKey,
                        sortOrderLabels[sortOrder].fallback,
                      )}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : null}

          {tab === "signature" ? (
            <>
              <div>
                <div className="mb-1 flex items-center justify-between gap-3">
                  <label
                    htmlFor="teacher-messages-appearance-signature"
                    className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t(
                      "teacher.messagesAppearance.signature",
                      "Email Signature",
                    )}
                  </label>
                  <span className="text-[11px] font-medium text-gray-400">
                    {signature.text.length}/
                    {teacherMessagesAppearanceSignatureMaxLength}
                  </span>
                </div>
                <textarea
                  id="teacher-messages-appearance-signature"
                  value={signature.text}
                  maxLength={teacherMessagesAppearanceSignatureMaxLength}
                  onChange={(event) =>
                    setSignatureValue({ text: event.target.value })
                  }
                  rows={5}
                  disabled={isSaving}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 p-3 hover:bg-gray-50">
                <span className="text-sm text-gray-700">
                  {t(
                    "teacher.messagesAppearance.showAvatar",
                    "Show profile picture in signature",
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={signature.showAvatar}
                  onChange={(event) =>
                    setSignatureValue({ showAvatar: event.target.checked })
                  }
                  disabled={isSaving}
                  className="h-4 w-4 rounded text-indigo-600 disabled:cursor-wait"
                />
              </label>
            </>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
