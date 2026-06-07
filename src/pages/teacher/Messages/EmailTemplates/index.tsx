import {
  BookOpen,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { v4 as uuidv4 } from "uuid";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useTeacherEmailTemplates,
  useUpdateTeacherEmailTemplates,
  type TeacherEmailTemplate,
} from "../../../../hooks/teacher";
import {
  teacherEmailTemplateBodyMaxLength,
  teacherEmailTemplateMaxItems,
  teacherEmailTemplateNameMaxLength,
  teacherEmailTemplateSubjectMaxLength,
  teacherEmailTemplateVariables,
} from "../../../../../shared/teacher-message-preferences";

type Tab = "all" | "create" | "variables";

interface TemplateForm {
  name: string;
  subject: string;
  body: string;
}

const emptyForm: TemplateForm = {
  name: "",
  subject: "",
  body: "",
};

const cloneTemplates = (templates: TeacherEmailTemplate[]) =>
  templates.map((template) => ({ ...template }));

const getVariableDescriptionKey = (variable: string) =>
  `teacher.emailTemplates.variableDescriptions.${variable
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")}`;

export default function EmailTemplates() {
  const { t } = useTranslation();
  const {
    data: preference,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherEmailTemplates();
  const updateTemplates = useUpdateTeacherEmailTemplates();

  const [tab, setTab] = useState<Tab>("all");
  const [templates, setTemplates] = useState<TeacherEmailTemplate[]>([]);
  const [form, setForm] = useState<TemplateForm>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [templateToDelete, setTemplateToDelete] =
    useState<TeacherEmailTemplate | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (preference) {
      setTemplates(cloneTemplates(preference.templates));
    }
  }, [preference]);

  const isMutating = updateTemplates.isPending;
  const isSavingForm = isMutating && pendingDeleteId === null;
  const deleteIsPending = isMutating && pendingDeleteId !== null;
  const hasReachedLimit = templates.length >= teacherEmailTemplateMaxItems;

  const resetForm = () => {
    setForm(emptyForm);
    setEditId(null);
  };

  const openCreateTab = () => {
    if (hasReachedLimit) {
      toast.error(
        t("teacher.emailTemplates.limitReached", {
          defaultValue: "Email templates support up to {{count}} entries.",
          count: teacherEmailTemplateMaxItems,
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

  const startEdit = (template: TeacherEmailTemplate) => {
    setEditId(template.id);
    setForm({
      name: template.name,
      subject: template.subject,
      body: template.body,
    });
    setTab("create");
  };

  const getValidatedForm = (): TemplateForm | null => {
    const nextForm = {
      name: form.name.trim(),
      subject: form.subject.trim(),
      body: form.body.trim(),
    };

    if (!nextForm.name) {
      toast.error(
        t("teacher.emailTemplates.nameRequired", "Template name is required."),
      );
      return null;
    }

    if (!nextForm.subject) {
      toast.error(
        t(
          "teacher.emailTemplates.subjectRequired",
          "Template subject is required.",
        ),
      );
      return null;
    }

    if (!nextForm.body) {
      toast.error(
        t("teacher.emailTemplates.bodyRequired", "Template body is required."),
      );
      return null;
    }

    return nextForm;
  };

  const persistTemplates = (
    updatedTemplates: TeacherEmailTemplate[],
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
                "teacher.emailTemplates.saveFailed",
                "Failed to save email templates.",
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
          "teacher.emailTemplates.missingTemplate",
          "This template no longer exists.",
        ),
      );
      resetForm();
      setTab("all");
      return;
    }

    if (!editId && hasReachedLimit) {
      toast.error(
        t("teacher.emailTemplates.limitReached", {
          defaultValue: "Email templates support up to {{count}} entries.",
          count: teacherEmailTemplateMaxItems,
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
        ? t("teacher.emailTemplates.updated", "Template updated.")
        : t("teacher.emailTemplates.created", "Template saved."),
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
      t("teacher.emailTemplates.deleted", "Template deleted."),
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
          {t("teacher.emailTemplates.loading", "Loading email templates")}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <BookOpen className="mx-auto h-10 w-10 text-red-300" />
          <h1 className="mt-3 text-base font-black text-gray-900">
            {t(
              "teacher.emailTemplates.unavailable",
              "Email templates are unavailable",
            )}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t(
              "teacher.emailTemplates.retryHelp",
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
                <BookOpen className="h-5 w-5 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black text-gray-900">
                  {t("teacher.emailTemplates.title", "Email Templates")}
                </h1>
                <p className="text-xs text-gray-400">
                  {t(
                    "teacher.emailTemplates.subtitle",
                    "Reusable message templates",
                  )}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs font-semibold text-gray-500 shadow-sm">
              {t("teacher.emailTemplates.count", {
                defaultValue: "{{count}}/{{limit}} saved",
                count: templates.length,
                limit: teacherEmailTemplateMaxItems,
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["all", "create", "variables"] as Tab[]).map((item) => {
              const label =
                item === "all"
                  ? t("teacher.emailTemplates.tabs.all", "All Templates")
                  : item === "create"
                    ? editId
                      ? t("teacher.emailTemplates.tabs.edit", "Edit Template")
                      : t(
                          "teacher.emailTemplates.tabs.create",
                          "Create Template",
                        )
                    : t("teacher.emailTemplates.tabs.variables", "Variables");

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
                    <BookOpen className="h-10 w-10 text-gray-200" />
                    <p className="text-sm font-semibold text-gray-500">
                      {t(
                        "teacher.emailTemplates.empty",
                        "No templates saved yet",
                      )}
                    </p>
                  </div>
                ) : (
                  templates.map((template) => {
                    const bodyPreview =
                      template.body.length > 100
                        ? `${template.body.slice(0, 100)}...`
                        : template.body;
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
                            <p className="mt-0.5 truncate text-xs text-indigo-600">
                              {template.subject}
                            </p>
                            <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs text-gray-400">
                              {bodyPreview}
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => startEdit(template)}
                              disabled={isMutating}
                              aria-label={t(
                                "teacher.emailTemplates.editTemplate",
                                {
                                  defaultValue: "Edit {{name}}",
                                  name: template.name,
                                },
                              )}
                              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white hover:text-amber-600 disabled:cursor-wait disabled:opacity-60"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTemplateToDelete(template)}
                              disabled={isMutating}
                              aria-label={t(
                                "teacher.emailTemplates.deleteTemplate",
                                {
                                  defaultValue: "Delete {{name}}",
                                  name: template.name,
                                },
                              )}
                              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-wait disabled:opacity-60"
                            >
                              {deletingThisTemplate ? (
                                <Loader2
                                  className="h-4 w-4 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="h-4 w-4"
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
                  {t("teacher.emailTemplates.new", "New Template")}
                </button>
              </div>
            ) : null}

            {tab === "create" ? (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div>
                  <label
                    htmlFor="teacher-email-template-name"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t("teacher.emailTemplates.name", "Template Name")}
                  </label>
                  <input
                    id="teacher-email-template-name"
                    type="text"
                    value={form.name}
                    maxLength={teacherEmailTemplateNameMaxLength}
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
                    htmlFor="teacher-email-template-subject"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
                  >
                    {t("teacher.emailTemplates.subject", "Subject")}
                  </label>
                  <input
                    id="teacher-email-template-subject"
                    type="text"
                    value={form.subject}
                    maxLength={teacherEmailTemplateSubjectMaxLength}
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
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <label
                      htmlFor="teacher-email-template-body"
                      className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
                    >
                      {t(
                        "teacher.emailTemplates.body",
                        "Body (use merge variables)",
                      )}
                    </label>
                    <span className="text-[11px] font-medium text-gray-400">
                      {form.body.length}/{teacherEmailTemplateBodyMaxLength}
                    </span>
                  </div>
                  <textarea
                    id="teacher-email-template-body"
                    value={form.body}
                    maxLength={teacherEmailTemplateBodyMaxLength}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        body: event.target.value,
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
                          "teacher.emailTemplates.updateTemplate",
                          "Update Template",
                        )
                      : t("teacher.emailTemplates.saveTemplate", "Save Template")}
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

            {tab === "variables" ? (
              <div className="space-y-2">
                <p className="mb-3 text-xs text-gray-500">
                  {t(
                    "teacher.emailTemplates.variablesHelp",
                    "Use these variables in your templates; they are automatically replaced.",
                  )}
                </p>
                {teacherEmailTemplateVariables.map(
                  ({ variable, description }) => (
                    <div
                      key={variable}
                      className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3"
                    >
                      <code className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs text-indigo-600">
                        {variable}
                      </code>
                      <span className="text-end text-xs text-gray-500">
                        {t(getVariableDescriptionKey(variable), description)}
                      </span>
                    </div>
                  ),
                )}
              </div>
            ) : null}
          </div>
        </div>
      </motion.div>

      <ConfirmModal
        isOpen={Boolean(templateToDelete)}
        title={t("teacher.emailTemplates.deleteTitle", "Delete template")}
        message={t("teacher.emailTemplates.deleteMessage", {
          defaultValue:
            "Delete {{name}}? This removes it from your saved email templates.",
          name: templateToDelete?.name ?? "",
        })}
        confirmLabel={t(
          "teacher.emailTemplates.deleteConfirm",
          "Delete template",
        )}
        loading={deleteIsPending}
        onConfirm={confirmDeleteTemplate}
        onCancel={closeDeleteModal}
      />
    </>
  );
}
