import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Edit2,
  Eye,
  Loader2,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  adminCustomFormAudienceLabels,
  adminCustomFormAudiences,
  adminCustomFormFieldTypeLabels,
  adminCustomFormFieldTypes,
  adminCustomFormTypeLabels,
  adminCustomFormTypes,
  type AdminCustomFormAudience,
  type AdminCustomFormAnswerValue,
  type AdminCustomFormField,
  type AdminCustomFormFieldType,
  type AdminCustomFormOption,
  type AdminCustomFormType,
} from "../../../../shared/admin-custom-forms";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  useCreateCustomForm,
  useCustomForm,
  useCustomForms,
  useDeleteCustomForm,
  useUpdateCustomForm,
  type CustomForm,
  type CustomFormField,
} from "../../../hooks/admin-school/useCustomForms";

interface FormFieldDraft extends CustomFormField {
  id: string;
}

const formEditorSchema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  description: z.string().optional(),
  form_type: z.enum(adminCustomFormTypes),
  target_audience: z.enum(adminCustomFormAudiences),
  is_active: z.boolean(),
  starts_at: z.string().optional(),
  ends_at: z.string().optional(),
});

type CustomFormFormData = z.infer<typeof formEditorSchema>;

const TYPE_BADGE: Record<AdminCustomFormType, string> = {
  survey: "bg-blue-50 text-blue-700 border-blue-200",
  feedback: "bg-purple-50 text-purple-700 border-purple-200",
  rsvp: "bg-amber-50 text-amber-700 border-amber-200",
  registration: "bg-emerald-50 text-emerald-700 border-emerald-100",
  other: "bg-gray-50 text-gray-600 border-gray-200",
};

function isFormType(value: string): value is AdminCustomFormType {
  return adminCustomFormTypes.some((type) => type === value);
}

function isFieldType(value: string): value is AdminCustomFormFieldType {
  return adminCustomFormFieldTypes.some((type) => type === value);
}

function hasOptionsType(type: AdminCustomFormFieldType) {
  return type === "select" || type === "radio" || type === "checkbox";
}

function optionLabel(option: AdminCustomFormOption): string {
  return typeof option === "string" ? option : option.label;
}

function makeField(): FormFieldDraft {
  return {
    id: crypto.randomUUID(),
    label: "",
    type: "text",
    required: false,
  };
}

function draftFromField(field: AdminCustomFormField): FormFieldDraft {
  return {
    ...field,
    id: field.id || crypto.randomUUID(),
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function dateInputValue(value: string | null | undefined) {
  return value ? value.split("T")[0] : "";
}

function formatAnswerValue(
  value: AdminCustomFormAnswerValue,
  fallback: string,
): string {
  if (Array.isArray(value)) {
    return value
      .map((item) => (item === null ? fallback : String(item)))
      .join(", ");
  }

  return value === null ? fallback : String(value);
}

function FormDetailModal({
  formId,
  onClose,
}: {
  formId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const {
    data: form,
    isLoading,
    isError,
    refetch,
  } = useCustomForm(formId);
  const notAvailable = t("common.not_available", "-");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <h3 className="font-semibold text-gray-900">
              {form?.title ?? t("custom_forms.details", "Form details")}
            </h3>
            {form && (
              <p className="text-xs text-gray-500">
                {t("custom_forms.response_count", {
                  defaultValue: "{{count}} responses",
                  count: form.response_count,
                })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-gray-100"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2
                className="h-8 w-8 animate-spin text-indigo-500"
                aria-label={t("common.loading", "Loading")}
              />
            </div>
          ) : isError ? (
            <ErrorState
              message={t("custom_forms.load_detail_failed", "Failed to load form")}
              onRetry={() => void refetch()}
            />
          ) : form ? (
            <div className="space-y-6">
              <div className="grid gap-3 rounded-2xl border border-gray-100 bg-gray-50/60 p-4 text-sm md:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    {t("custom_forms.type", "Type")}
                  </p>
                  <p className="mt-1 text-gray-800">
                    {t(
                      `custom_forms.types.${form.form_type}`,
                      adminCustomFormTypeLabels[form.form_type],
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    {t("custom_forms.audience", "Audience")}
                  </p>
                  <p className="mt-1 text-gray-800">
                    {t(
                      `custom_forms.audiences.${form.target_audience}`,
                      adminCustomFormAudienceLabels[form.target_audience],
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    {t("custom_forms.status", "Status")}
                  </p>
                  <p className="mt-1 text-gray-800">
                    {form.is_active
                      ? t("common.active", "Active")
                      : t("common.inactive", "Inactive")}
                  </p>
                </div>
              </div>

              <section>
                <h4 className="mb-3 font-semibold text-gray-900">
                  {t("custom_forms.fields", "Form Fields")}
                </h4>
                <div className="space-y-2">
                  {form.fields.map((field, index) => (
                    <div
                      key={`${field.id ?? field.label}-${index}`}
                      className="rounded-xl border border-gray-100 p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-gray-900">
                            {field.label}
                          </p>
                          <p className="text-xs text-gray-500">
                            {t(
                              `custom_forms.field_types.${field.type}`,
                              adminCustomFormFieldTypeLabels[field.type],
                            )}
                            {field.required
                              ? ` ${t("custom_forms.required_suffix", "(required)")}`
                              : ""}
                          </p>
                        </div>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                          {index + 1}
                        </span>
                      </div>
                      {field.options && field.options.length > 0 && (
                        <p className="mt-2 text-xs text-gray-500">
                          {field.options.map(optionLabel).join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h4 className="mb-3 font-semibold text-gray-900">
                  {t("custom_forms.responses", "Responses")}
                </h4>
                {form.responses.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-gray-200 py-10 text-center text-sm text-gray-400">
                    {t("custom_forms.no_responses", "No responses yet")}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {form.responses.map((response) => (
                      <div
                        key={response.id}
                        className="rounded-xl border border-gray-100 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-gray-900">
                            {response.respondent_name || notAvailable}
                          </p>
                          <p className="text-xs text-gray-400">
                            {new Date(response.submitted_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="mt-3 grid gap-2 text-xs text-gray-600 md:grid-cols-2">
                          {Object.entries(response.answers).map(([key, value]) => (
                            <div
                              key={key}
                              className="rounded-lg bg-gray-50 px-3 py-2"
                            >
                              <span className="font-semibold">{key}: </span>
                              <span>{formatAnswerValue(value, notAvailable)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function Forms() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<AdminCustomFormType | "">("");
  const [activeFilter, setActiveFilter] = useState<"" | "active" | "inactive">(
    "",
  );
  const filters = useMemo(
    () => ({
      form_type: filterType || undefined,
      is_active:
        activeFilter === ""
          ? undefined
          : activeFilter === "active",
    }),
    [activeFilter, filterType],
  );
  const {
    data: forms = [],
    isLoading,
    isError,
    refetch,
  } = useCustomForms(filters);
  const createForm = useCreateCustomForm();
  const updateForm = useUpdateCustomForm();
  const deleteForm = useDeleteCustomForm();

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CustomForm | null>(null);
  const [viewFormId, setViewFormId] = useState<string | null>(null);
  const [formFields, setFormFields] = useState<FormFieldDraft[]>([makeField()]);
  const [fieldErrors, setFieldErrors] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomFormFormData>({
    resolver: zodResolver(formEditorSchema),
    defaultValues: {
      title: "",
      description: "",
      form_type: "survey",
      target_audience: "all",
      is_active: true,
      starts_at: "",
      ends_at: "",
    },
  });

  useEffect(() => {
    if (!showModal) {
      return;
    }

    setFieldErrors(null);
    if (editing) {
      reset({
        title: editing.title,
        description: editing.description ?? "",
        form_type: editing.form_type,
        target_audience: editing.target_audience,
        is_active: Boolean(editing.is_active),
        starts_at: dateInputValue(editing.starts_at),
        ends_at: dateInputValue(editing.ends_at),
      });
      setFormFields(
        editing.fields.length > 0
          ? editing.fields.map(draftFromField)
          : [makeField()],
      );
      return;
    }

    reset({
      title: "",
      description: "",
      form_type: "survey",
      target_audience: "all",
      is_active: true,
      starts_at: "",
      ends_at: "",
    });
    setFormFields([makeField()]);
  }, [editing, reset, showModal]);

  const typeLabel = (type: AdminCustomFormType) =>
    t(`custom_forms.types.${type}`, adminCustomFormTypeLabels[type]);
  const audienceLabel = (audience: AdminCustomFormAudience) =>
    t(
      `custom_forms.audiences.${audience}`,
      adminCustomFormAudienceLabels[audience],
    );
  const fieldTypeLabel = (type: AdminCustomFormFieldType) =>
    t(`custom_forms.field_types.${type}`, adminCustomFormFieldTypeLabels[type]);

  const filtered = forms.filter((form) => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return (
      form.title.toLowerCase().includes(query) ||
      (form.description ?? "").toLowerCase().includes(query)
    );
  });

  const totalResponses = forms.reduce(
    (total, form) => total + form.response_count,
    0,
  );
  const activeCount = forms.filter((form) => form.is_active).length;
  const summaryItems = [
    {
      key: "forms",
      label: t("custom_forms.total_forms", "Total Forms"),
      value: forms.length,
      icon: ClipboardList,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("custom_forms.active_forms", "Active"),
      value: activeCount,
      icon: ToggleRight,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "responses",
      label: t("custom_forms.total_responses", "Total Responses"),
      value: totalResponses,
      icon: Eye,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };

  const openEdit = (form: CustomForm) => {
    setEditing(form);
    setShowModal(true);
  };

  const addField = () => setFormFields((previous) => [...previous, makeField()]);

  const removeField = (id: string) =>
    setFormFields((previous) =>
      previous.length === 1 ? previous : previous.filter((field) => field.id !== id),
    );

  const updateField = (id: string, patch: Partial<FormFieldDraft>) =>
    setFormFields((previous) =>
      previous.map((field) =>
        field.id === id
          ? {
              ...field,
              ...patch,
            }
          : field,
      ),
    );

  const moveField = (index: number, direction: -1 | 1) =>
    setFormFields((previous) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= previous.length) {
        return previous;
      }
      const next = [...previous];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });

  const normalizeFieldsForSubmit = (): AdminCustomFormField[] | null => {
    if (formFields.length === 0) {
      setFieldErrors(t("custom_forms.add_field_error", "Add at least one field"));
      return null;
    }
    if (formFields.some((field) => !field.label.trim())) {
      setFieldErrors(
        t("custom_forms.field_label_error", "All fields must have a label"),
      );
      return null;
    }
    const invalidChoiceField = formFields.find(
      (field) =>
        hasOptionsType(field.type) &&
        (!field.options || field.options.length === 0),
    );
    if (invalidChoiceField) {
      setFieldErrors(
        t(
          "custom_forms.choice_field_error",
          "Choice fields need at least one option",
        ),
      );
      return null;
    }

    setFieldErrors(null);
    return formFields.map((field) => ({
      id: field.id,
      label: field.label.trim(),
      type: field.type,
      required: field.required,
      placeholder: field.placeholder?.trim() || undefined,
      help_text: field.help_text?.trim() || undefined,
      options: field.options?.filter((option) => optionLabel(option).trim()),
      validation: field.validation,
      metadata: field.metadata,
    }));
  };

  const onFormSubmit = async (formData: CustomFormFormData) => {
    const fields = normalizeFieldsForSubmit();
    if (!fields) {
      return;
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description?.trim() || undefined,
      form_type: formData.form_type,
      target_audience: formData.target_audience,
      is_active: formData.is_active,
      starts_at: formData.starts_at || undefined,
      ends_at: formData.ends_at || undefined,
      fields,
    };

    try {
      if (editing) {
        await updateForm.mutateAsync({ id: editing.id, ...payload });
        toast.success(t("custom_forms.updated", "Form updated"));
      } else {
        await createForm.mutateAsync(payload);
        toast.success(t("custom_forms.created", "Form created"));
      }
      setShowModal(false);
      setEditing(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("custom_forms.save_failed", "Failed to save form"),
        ),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteForm.mutateAsync(deleteTarget);
      toast.success(t("custom_forms.deleted", "Form deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("custom_forms.delete_failed", "Failed to delete form"),
        ),
      );
    }
  };

  const toggleActive = async (form: CustomForm) => {
    try {
      await updateForm.mutateAsync({
        id: form.id,
        is_active: form.is_active ? 0 : 1,
      });
      toast.success(
        form.is_active
          ? t("custom_forms.deactivated", "Form deactivated")
          : t("custom_forms.activated", "Form activated"),
      );
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("custom_forms.toggle_failed", "Failed to update form"),
        ),
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2
          className="h-8 w-8 animate-spin text-indigo-500"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t("custom_forms.load_failed", "Failed to load custom forms")}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems}
        leading={
          <>
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900">
                <ClipboardList className="h-5 w-5 text-indigo-500" />
                {t("custom_forms.title", "Custom Forms & Surveys")}
              </h2>
              <p className="mt-0.5 text-sm text-gray-500">
                {t(
                  "custom_forms.subtitle",
                  "Create, publish, and review school form activity in one place.",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              {t("custom_forms.new_form", "New Form")}
            </button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
        <div className="mb-6 flex shrink-0 flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t("custom_forms.search", "Search forms...")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pe-4 ps-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={filterType}
            onChange={(event) => {
              const value = event.target.value;
              setFilterType(value && isFormType(value) ? value : "");
            }}
            className="cursor-pointer rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
          >
            <option value="">{t("custom_forms.all_types", "All Types")}</option>
            {adminCustomFormTypes.map((type) => (
              <option key={type} value={type}>
                {typeLabel(type)}
              </option>
            ))}
          </select>
          <select
            value={activeFilter}
            onChange={(event) => {
              const value = event.target.value;
              setActiveFilter(
                value === "active" || value === "inactive" ? value : "",
              );
            }}
            className="cursor-pointer rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
          >
            <option value="">{t("custom_forms.all_statuses", "All Statuses")}</option>
            <option value="active">{t("common.active", "Active")}</option>
            <option value="inactive">{t("common.inactive", "Inactive")}</option>
          </select>
        </div>

        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
          <table className="w-full text-start">
            <thead className="sticky top-0 bg-gray-50/90">
              <tr>
                <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                  {t("custom_forms.form_title", "Title")}
                </th>
                <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                  {t("custom_forms.type", "Type")}
                </th>
                <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                  {t("custom_forms.audience", "Audience")}
                </th>
                <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                  {t("custom_forms.responses", "Responses")}
                </th>
                <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                  {t("custom_forms.active", "Active")}
                </th>
                <th className="border-b px-6 py-3 text-end text-xs font-semibold uppercase text-gray-500">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((form) => (
                <tr key={form.id} className="hover:bg-gray-50/50">
                  <td className="px-6 py-3">
                    <p className="text-sm font-medium text-gray-900">
                      {form.title}
                    </p>
                    {form.description && (
                      <p className="mt-0.5 max-w-xs truncate text-xs text-gray-400">
                        {form.description}
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[form.form_type]}`}
                    >
                      {typeLabel(form.form_type)}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-sm text-gray-600">
                    {audienceLabel(form.target_audience)}
                  </td>
                  <td className="px-6 py-3 text-sm font-semibold text-gray-900">
                    {form.response_count}
                  </td>
                  <td className="px-6 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleActive(form)}
                      disabled={updateForm.isPending}
                      className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={
                        form.is_active
                          ? t("custom_forms.deactivate", "Deactivate")
                          : t("custom_forms.activate", "Activate")
                      }
                    >
                      {form.is_active ? (
                        <ToggleRight className="h-6 w-6 text-emerald-500" />
                      ) : (
                        <ToggleLeft className="h-6 w-6 text-gray-400" />
                      )}
                    </button>
                  </td>
                  <td className="px-6 py-3 text-end">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setViewFormId(form.id)}
                        className="cursor-pointer rounded-lg p-1.5 hover:bg-indigo-50"
                        aria-label={t("common.view", "View")}
                        title={t("common.view", "View")}
                      >
                        <Eye className="h-4 w-4 text-indigo-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(form)}
                        className="cursor-pointer rounded-lg p-1.5 hover:bg-gray-100"
                        aria-label={t("common.edit", "Edit")}
                        title={t("common.edit", "Edit")}
                      >
                        <Edit2 className="h-4 w-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(form.id)}
                        className="cursor-pointer rounded-lg p-1.5 hover:bg-red-50"
                        aria-label={t("common.delete", "Delete")}
                        title={t("common.delete", "Delete")}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    {t("custom_forms.no_forms", "No forms found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmit(onFormSubmit)}
            className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b p-5">
              <h3 className="text-lg font-bold">
                {editing
                  ? t("custom_forms.edit_form", "Edit Form")
                  : t("custom_forms.new_form", "New Form")}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="cursor-pointer rounded-lg p-1 hover:bg-gray-100"
                aria-label={t("common.close", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  {t("custom_forms.title_required", "Title *")}
                </label>
                <input
                  {...register("title")}
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${
                    errors.title ? "border-red-500" : "border-gray-200"
                  }`}
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-red-500">
                    {errors.title.message}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  {t("common.description", "Description")}
                </label>
                <textarea
                  {...register("description")}
                  rows={2}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    {t("custom_forms.type", "Type")}
                  </label>
                  <select
                    {...register("form_type")}
                    className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  >
                    {adminCustomFormTypes.map((type) => (
                      <option key={type} value={type}>
                        {typeLabel(type)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    {t("custom_forms.target_audience", "Target Audience")}
                  </label>
                  <select
                    {...register("target_audience")}
                    className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  >
                    {adminCustomFormAudiences.map((audience) => (
                      <option key={audience} value={audience}>
                        {audienceLabel(audience)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="block text-xs font-medium text-gray-600">
                    {t("custom_forms.fields_required", "Form Fields *")}
                  </label>
                  <button
                    type="button"
                    onClick={addField}
                    className="flex cursor-pointer items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("custom_forms.add_field", "Add Field")}
                  </button>
                </div>
                {fieldErrors && (
                  <p className="mb-2 text-xs text-red-500">{fieldErrors}</p>
                )}
                <div className="max-h-72 space-y-3 overflow-y-auto pe-1">
                  {formFields.map((field, index) => (
                    <div
                      key={field.id}
                      className="rounded-xl border border-gray-200 bg-gray-50/50 p-3"
                    >
                      <div className="flex items-start gap-2">
                        <div className="flex flex-col gap-0.5 pt-1">
                          <button
                            type="button"
                            onClick={() => moveField(index, -1)}
                            disabled={index === 0}
                            className="cursor-pointer rounded p-0.5 hover:bg-gray-200 disabled:cursor-default disabled:opacity-30"
                            aria-label={t("custom_forms.move_field_up", "Move field up")}
                          >
                            <ChevronUp className="h-3 w-3 text-gray-500" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveField(index, 1)}
                            disabled={index === formFields.length - 1}
                            className="cursor-pointer rounded p-0.5 hover:bg-gray-200 disabled:cursor-default disabled:opacity-30"
                            aria-label={t(
                              "custom_forms.move_field_down",
                              "Move field down",
                            )}
                          >
                            <ChevronDown className="h-3 w-3 text-gray-500" />
                          </button>
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder={t(
                                "custom_forms.field_label_placeholder",
                                "Field label",
                              )}
                              value={field.label}
                              onChange={(event) =>
                                updateField(field.id, {
                                  label: event.target.value,
                                })
                              }
                              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-sm ${
                                !field.label.trim() && fieldErrors
                                  ? "border-red-300"
                                  : "border-gray-200"
                              }`}
                            />
                            <select
                              value={field.type}
                              onChange={(event) => {
                                const nextType = isFieldType(event.target.value)
                                  ? event.target.value
                                  : "text";
                                updateField(field.id, {
                                  type: nextType,
                                  options: hasOptionsType(nextType)
                                    ? field.options ?? ["Option 1"]
                                    : undefined,
                                });
                              }}
                              className="cursor-pointer rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm"
                            >
                              {adminCustomFormFieldTypes.map((type) => (
                                <option key={type} value={type}>
                                  {fieldTypeLabel(type)}
                                </option>
                              ))}
                            </select>
                          </div>

                          {hasOptionsType(field.type) && (
                            <div className="ps-1">
                              <p className="mb-1 text-[10px] text-gray-400">
                                {t(
                                  "custom_forms.options_one_per_line",
                                  "Options (one per line)",
                                )}
                              </p>
                              <textarea
                                value={(field.options ?? []).map(optionLabel).join("\n")}
                                onChange={(event) =>
                                  updateField(field.id, {
                                    options: event.target.value
                                      .split("\n")
                                      .map((option) => option.trim())
                                      .filter(Boolean),
                                  })
                                }
                                rows={2}
                                className="w-full resize-none rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
                                placeholder={t(
                                  "custom_forms.options_placeholder",
                                  "Option 1\nOption 2",
                                )}
                              />
                            </div>
                          )}

                          <input
                            type="text"
                            placeholder={t(
                              "custom_forms.placeholder_text",
                              "Placeholder text (optional)",
                            )}
                            value={field.placeholder ?? ""}
                            onChange={(event) =>
                              updateField(field.id, {
                                placeholder: event.target.value || undefined,
                              })
                            }
                            className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-500"
                          />
                          <label className="flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={Boolean(field.required)}
                              onChange={(event) =>
                                updateField(field.id, {
                                  required: event.target.checked,
                                })
                              }
                              className="rounded"
                            />
                            <span className="text-xs text-gray-600">
                              {t("custom_forms.required", "Required")}
                            </span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeField(field.id)}
                          disabled={formFields.length === 1}
                          className="cursor-pointer rounded-lg p-1 hover:bg-red-50 disabled:cursor-default disabled:opacity-30"
                          aria-label={t("custom_forms.remove_field", "Remove field")}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-400" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    {t("custom_forms.start_date", "Start Date")}
                  </label>
                  <input
                    {...register("starts_at")}
                    type="date"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    {t("custom_forms.end_date", "End Date")}
                  </label>
                  <input
                    {...register("ends_at")}
                    type="date"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  {...register("is_active")}
                  className="rounded"
                />
                <span className="text-sm text-gray-700">
                  {t("common.active", "Active")}
                </span>
              </label>
            </div>
            <div className="flex justify-end gap-3 border-t p-5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="cursor-pointer rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={createForm.isPending || updateForm.isPending}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {(createForm.isPending || updateForm.isPending) && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {editing
                  ? t("common.save", "Save")
                  : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      {viewFormId && (
        <FormDetailModal
          formId={viewFormId}
          onClose={() => setViewFormId(null)}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("custom_forms.delete_title", "Delete Form")}
        message={t(
          "custom_forms.delete_message",
          "Are you sure you want to delete this form and its responses?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteForm.isPending}
      />
    </motion.div>
  );
}
