import {
  Edit3,
  FileCheck,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { v4 as uuidv4 } from "uuid";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useTeacherLegalTemplates,
  useUpdateTeacherLegalTemplates,
  type TeacherLegalTemplate,
  type TeacherLegalTemplateCategory,
} from "../../../../hooks/teacher";
import {
  teacherLegalTemplateCategories,
  teacherLegalTemplateContentMaxLength,
  teacherLegalTemplateMaxItems,
  teacherLegalTemplateNameMaxLength,
  teacherLegalTemplateSubjectMaxLength,
} from "../../../../../shared/teacher-message-preferences";

type Tab = "all" | "create" | "categories";

interface TemplateForm {
  name: string;
  subject: string;
  content: string;
  category: TeacherLegalTemplateCategory;
}

const emptyForm: TemplateForm = {
  name: "",
  subject: "",
  content: "",
  category: "general",
};

const cloneTemplates = (templates: TeacherLegalTemplate[]) =>
  templates.map((template) => ({ ...template }));

const isLegalTemplateCategory = (
  value: string,
): value is TeacherLegalTemplateCategory =>
  teacherLegalTemplateCategories.includes(
    value as TeacherLegalTemplateCategory,
  );

const categoryLabelFallbacks: Record<TeacherLegalTemplateCategory, string> = {
  general: "General",
  privacy: "Privacy",
  consent: "Consent",
  policy: "Policy",
  compliance: "Compliance",
};

export default function LegalTemplates() {
  const { t } = useTranslation();
  const {
    data: preference,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherLegalTemplates();
  const updateTemplates = useUpdateTeacherLegalTemplates();

  const [tab, setTab] = useState<Tab>("all");
  const [templates, setTemplates] = useState<TeacherLegalTemplate[]>([]);
  const [form, setForm] = useState<TemplateForm>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [templateToDelete, setTemplateToDelete] =
    useState<TeacherLegalTemplate | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (preference) {
      setTemplates(cloneTemplates(preference.templates));
    }
  }, [preference]);

  const categoryCounts = useMemo(
    () =>
      teacherLegalTemplateCategories.map((category) => ({
        category,
        count: templates.filter((template) => template.category === category)
          .length,
      })),
    [templates],
  );

  const isMutating = updateTemplates.isPending;
  const isSavingForm = isMutating && pendingDeleteId === null;
  const deleteIsPending = isMutating && pendingDeleteId !== null;
  const hasReachedLimit = templates.length >= teacherLegalTemplateMaxItems;

  const getCategoryLabel = (category: TeacherLegalTemplateCategory) =>
    t(
      `teacher.legalTemplates.categories.${category}`,
      categoryLabelFallbacks[category],
    );

  const resetForm = () => {
    setForm(emptyForm);
    setEditId(null);
  };

  const openCreateTab = () => {
    if (hasReachedLimit) {
      toast.error(
        t("teacher.legalTemplates.limitReached", {
          defaultValue: "Legal templates support up to {{count}} entries.",
          count: teacherLegalTemplateMaxItems,
        }),
      );
      return;
    }

    resetForm();
    setTab("create");
  };

  const handleTabChange = (nextTab: Tab) => {
    if (nextTab === "create") {
      openCreateTab();
      return;
    }

    resetForm();
    setTab(nextTab);
  };

  const startEdit = (template: TeacherLegalTemplate) => {
    setEditId(template.id);
    setForm({
      name: template.name,
      subject: template.subject,
      content: template.content,
      category: template.category,
    });
    setTab("create");
  };

  const getValidatedForm = (): TemplateForm | null => {
    const nextForm = {
      name: form.name.trim(),
      subject: form.subject.trim(),
      content: form.content.trim(),
      category: form.category,
    };

    if (!nextForm.name) {
      toast.error(
        t("teacher.legalTemplates.nameRequired", "Template name is required."),
      );
      return null;
    }

    if (!nextForm.subject) {
      toast.error(
        t(
          "teacher.legalTemplates.subjectRequired",
          "Template subject is required.",
        ),
      );
      return null;
    }

    if (!nextForm.content) {
      toast.error(
        t(
          "teacher.legalTemplates.contentRequired",
          "Template content is required.",
        ),
      );
      return null;
    }

    return nextForm;
  };

  const persistTemplates = (
    updatedTemplates: TeacherLegalTemplate[],
    successMessage: string,
    onSuccess?: () => void,
  ) => {
    updateTemplates.mutate(
      { templates: updatedTemplates },
      {
        onSuccess: (savedPreference) => {
          setTemplates(cloneTemplates(savedPreference.templates));
          toast.success(successMessage);
          onSuccess?.();
        },
        onError: (error) => {
          toast.error(
            error.message ||
              t(
                "teacher.legalTemplates.saveFailed",
                "Failed to save legal templates.",
              ),
          );
        },
        onSettled: () => {
          setPendingDeleteId(null);
        },
      },
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextForm = getValidatedForm();
    if (!nextForm) {
      return;
    }

    if (editId && !templates.some((template) => template.id === editId)) {
      toast.error(
        t(
          "teacher.legalTemplates.missingTemplate",
          "This template no longer exists.",
        ),
      );
      resetForm();
      setTab("all");
      return;
    }

    if (!editId && hasReachedLimit) {
      toast.error(
        t("teacher.legalTemplates.limitReached", {
          defaultValue: "Legal templates support up to {{count}} entries.",
          count: teacherLegalTemplateMaxItems,
        }),
      );
      return;
    }

    const updated = editId
      ? templates.map((template) =>
          template.id === editId ? { id: template.id, ...nextForm } : template,
        )
      : [...templates, { id: uuidv4(), ...nextForm }];

    persistTemplates(
      updated,
      editId
        ? t("teacher.legalTemplates.updated", "Template updated.")
        : t("teacher.legalTemplates.created", "Template saved."),
      () => {
        resetForm();
        setTab("all");
      },
    );
  };

  const confirmDeleteTemplate = () => {
    if (!templateToDelete) {
      return;
    }

    const updated = templates.filter(
      (template) => template.id !== templateToDelete.id,
    );
    setPendingDeleteId(templateToDelete.id);
    persistTemplates(
      updated,
      t("teacher.legalTemplates.deleted", "Template deleted."),
      () => setTemplateToDelete(null),
    );
  };

  const closeDeleteModal = () => {
    if (!deleteIsPending) {
      setTemplateToDelete(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2
          className="h-6 w-6 animate-spin text-indigo-500"
          aria-hidden="true"
        />
        <span className="sr-only">
          {t("teacher.legalTemplates.loading", "Loading legal templates")}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <FileCheck className="mx-auto h-10 w-10 text-red-300" />
          <h1 className="mt-3 text-base font-black text-gray-900">
            {t(
              "teacher.legalTemplates.unavailable",
              "Legal templates are unavailable",
            )}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t(
              "teacher.legalTemplates.retryHelp",
              "Refresh the page section to try loading your saved templates again.",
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
    <>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
        className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
      >
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 shadow-sm">
                <FileCheck className="h-5 w-5 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black text-gray-900">
                  {t("teacher.legalTemplates.title", "Legal Templates")}
                </h1>
                <p className="text-xs text-gray-400">
                  {t(
                    "teacher.legalTemplates.subtitle",
                    "Compliance document templates",
                  )}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs font-semibold text-gray-500 shadow-sm">
              {t("teacher.legalTemplates.count", {
                defaultValue: "{{count}}/{{limit}} saved",
                count: templates.length,
                limit: teacherLegalTemplateMaxItems,
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["all", "create", "categories"] as Tab[]).map((item) => {
              const label =
                item === "all"
                  ? t("teacher.legalTemplates.tabs.all", "All Templates")
                  : item === "create"
                    ? editId
                      ? t("teacher.legalTemplates.tabs.edit", "Edit Template")
                      : t(
                          "teacher.legalTemplates.tabs.create",
                          "Create Template",
                        )
                    : t(
                        "teacher.legalTemplates.tabs.categories",
                        "Categories",
                      );

              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleTabChange(item)}
                  disabled={isMutating}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                    tab === item
                      ? "bg-indigo-600 text-white"
                      : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            {tab === "all" ? (
              <div className="space-y-3">
                {templates.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-center">
                    <FileCheck className="h-10 w-10 text-gray-200" />
                    <p className="text-sm font-semibold text-gray-500">
                      {t(
                        "teacher.legalTemplates.empty",
                        "No templates saved yet",
                      )}
                    </p>
                  </div>
                ) : (
                  templates.map((template) => {
                    const contentPreview =
                      template.content.length > 120
                        ? `${template.content.slice(0, 120)}...`
                        : template.content;
                    const deletingThisTemplate =
                      pendingDeleteId === template.id && deleteIsPending;

                    return (
                      <div
                        key={template.id}
                        className="group rounded-xl border border-gray-100 p-4 transition-colors hover:bg-gray-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-gray-800">
                              {template.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-gray-500">
                              {template.subject}
                            </p>
                            <p className="mt-2 line-clamp-2 text-xs text-gray-500">
                              {contentPreview}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-medium capitalize text-indigo-700">
                              {getCategoryLabel(template.category)}
                            </span>
                            <button
                              type="button"
                              onClick={() => startEdit(template)}
                              disabled={isMutating}
                              aria-label={t(
                                "teacher.legalTemplates.editTemplate",
                                {
                                  defaultValue: "Edit {{name}}",
                                  name: template.name,
                                },
                              )}
                              className="rounded-lg p-1.5 text-gray-400 opacity-100 transition-all hover:bg-white hover:text-amber-600 disabled:cursor-wait disabled:opacity-60 md:opacity-0 md:group-hover:opacity-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTemplateToDelete(template)}
                              disabled={isMutating}
                              aria-label={t(
                                "teacher.legalTemplates.deleteTemplate",
                                {
                                  defaultValue: "Delete {{name}}",
                                  name: template.name,
                                },
                              )}
                              className="rounded-lg p-1.5 text-gray-400 opacity-100 transition-all hover:bg-red-50 hover:text-red-600 disabled:cursor-wait disabled:opacity-60 md:opacity-0 md:group-hover:opacity-100"
                            >
                              {deletingThisTemplate ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                <button
                  type="button"
                  onClick={openCreateTab}
                  disabled={isMutating || hasReachedLimit}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 py-2.5 text-sm font-semibold text-gray-400 transition-colors hover:border-indigo-300 hover:text-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t("teacher.legalTemplates.new", "New Template")}
                </button>
              </div>
            ) : null}

            {tab === "create" ? (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div>
                  <label
                    htmlFor="teacher-legal-template-name"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t("teacher.legalTemplates.name", "Template Name")}
                  </label>
                  <input
                    id="teacher-legal-template-name"
                    type="text"
                    value={form.name}
                    maxLength={teacherLegalTemplateNameMaxLength}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    disabled={isMutating}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-legal-template-subject"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t("teacher.legalTemplates.subject", "Subject Line")}
                  </label>
                  <input
                    id="teacher-legal-template-subject"
                    type="text"
                    value={form.subject}
                    maxLength={teacherLegalTemplateSubjectMaxLength}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        subject: event.target.value,
                      }))
                    }
                    disabled={isMutating}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-legal-template-category"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t("teacher.legalTemplates.category", "Category")}
                  </label>
                  <select
                    id="teacher-legal-template-category"
                    value={form.category}
                    onChange={(event) => {
                      const nextCategory = event.target.value;
                      if (isLegalTemplateCategory(nextCategory)) {
                        setForm((current) => ({
                          ...current,
                          category: nextCategory,
                        }));
                      }
                    }}
                    disabled={isMutating}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                  >
                    {teacherLegalTemplateCategories.map((category) => (
                      <option key={category} value={category}>
                        {getCategoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <label
                      htmlFor="teacher-legal-template-content"
                      className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
                    >
                      {t(
                        "teacher.legalTemplates.content",
                        "Template Content",
                      )}
                    </label>
                    <span className="text-[11px] font-medium text-gray-400">
                      {form.content.length}/{teacherLegalTemplateContentMaxLength}
                    </span>
                  </div>
                  <textarea
                    id="teacher-legal-template-content"
                    value={form.content}
                    maxLength={teacherLegalTemplateContentMaxLength}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        content: event.target.value,
                      }))
                    }
                    rows={7}
                    disabled={isMutating}
                    className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-wait disabled:bg-gray-50"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={isMutating}
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isSavingForm ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : editId ? (
                      <Save className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {editId
                      ? t(
                          "teacher.legalTemplates.updateTemplate",
                          "Update Template",
                        )
                      : t("teacher.legalTemplates.saveTemplate", "Save Template")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setTab("all");
                    }}
                    disabled={isMutating}
                    className="rounded-xl border border-gray-200 bg-white px-5 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    {t("common.cancel", "Cancel")}
                  </button>
                </div>
              </form>
            ) : null}

            {tab === "categories" ? (
              <div className="space-y-2">
                {categoryCounts.map(({ category, count }) => (
                  <div
                    key={category}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3"
                  >
                    <span className="text-sm font-medium text-gray-700">
                      {getCategoryLabel(category)}
                    </span>
                    <span className="text-xs text-gray-400">
                      {t("teacher.legalTemplates.categoryCount", {
                        defaultValue: "{{count}} templates",
                        count,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </motion.div>

      <ConfirmModal
        isOpen={Boolean(templateToDelete)}
        title={t("teacher.legalTemplates.deleteTitle", "Delete template")}
        message={t("teacher.legalTemplates.deleteMessage", {
          defaultValue:
            "Delete {{name}}? This removes it from your saved legal templates.",
          name: templateToDelete?.name ?? "",
        })}
        confirmLabel={t(
          "teacher.legalTemplates.deleteConfirm",
          "Delete template",
        )}
        loading={deleteIsPending}
        onConfirm={confirmDeleteTemplate}
        onCancel={closeDeleteModal}
      />
    </>
  );
}
