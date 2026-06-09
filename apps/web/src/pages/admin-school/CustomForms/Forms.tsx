import { zodResolver } from "@hookform/resolvers/zod";
import type { TFunction } from "i18next";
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
import {
  type FieldErrors,
  type UseFormHandleSubmit,
  type UseFormRegister,
  useForm,
} from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  type AdminCustomFormAnswerValue,
  type AdminCustomFormAudience,
  type AdminCustomFormField,
  type AdminCustomFormFieldType,
  type AdminCustomFormOption,
  type AdminCustomFormType,
  adminCustomFormAudienceLabels,
  adminCustomFormAudiences,
  adminCustomFormFieldTypeLabels,
  adminCustomFormFieldTypes,
  adminCustomFormTypeLabels,
  adminCustomFormTypes,
} from "../../../../shared/admin-custom-forms";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type CustomForm,
  type CustomFormDetail,
  type CustomFormField,
  useCreateCustomForm,
  useCustomForm,
  useCustomForms,
  useDeleteCustomForm,
  useUpdateCustomForm,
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

const FORM_EDITOR_IDS = {
  title: "custom-form-title",
  description: "custom-form-description",
  formType: "custom-form-type",
  targetAudience: "custom-form-target-audience",
  fields: "custom-form-fields",
  startsAt: "custom-form-starts-at",
  endsAt: "custom-form-ends-at",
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

function formatAnswerValue(value: AdminCustomFormAnswerValue, fallback: string): string {
  if (Array.isArray(value)) {
    return value.map((item) => (item === null ? fallback : String(item))).join(", ");
  }

  return value === null ? fallback : String(value);
}

function detailFieldKey(field: AdminCustomFormField): string {
  return (
    field.id ??
    [
      field.label,
      field.type,
      field.required ? "required" : "optional",
      field.options?.map(optionLabel).join("|"),
    ]
      .filter(Boolean)
      .join("-")
  );
}

function FormDetailSummary({ form, t }: { form: CustomFormDetail; t: TFunction }) {
  return (
    <div className="grid gap-3 rounded-2xl border border-gray-100 bg-gray-50/60 p-4 text-sm md:grid-cols-3">
      <div>
        <p className="text-xs font-semibold uppercase text-gray-400">
          {t("custom_forms.type", "Type")}
        </p>
        <p className="mt-1 text-gray-800">
          {t(`custom_forms.types.${form.form_type}`, adminCustomFormTypeLabels[form.form_type])}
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
          {form.is_active ? t("common.active", "Active") : t("common.inactive", "Inactive")}
        </p>
      </div>
    </div>
  );
}

function FormDetailFields({ form, t }: { form: CustomFormDetail; t: TFunction }) {
  return (
    <section>
      <h4 className="mb-3 font-semibold text-gray-900">
        {t("custom_forms.fields", "Form Fields")}
      </h4>
      <div className="space-y-2">
        {form.fields.map((field, index) => (
          <div key={detailFieldKey(field)} className="rounded-xl border border-gray-100 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-gray-900">{field.label}</p>
                <p className="text-xs text-gray-500">
                  {t(
                    `custom_forms.field_types.${field.type}`,
                    adminCustomFormFieldTypeLabels[field.type],
                  )}
                  {field.required ? ` ${t("custom_forms.required_suffix", "(required)")}` : ""}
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
  );
}

function FormResponseCard({
  response,
  notAvailable,
}: {
  response: CustomFormDetail["responses"][number];
  notAvailable: string;
}) {
  return (
    <div className="rounded-xl border border-gray-100 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-gray-900">
          {response.respondent_name || notAvailable}
        </p>
        <p className="text-xs text-gray-400">{new Date(response.submitted_at).toLocaleString()}</p>
      </div>
      <div className="mt-3 grid gap-2 text-xs text-gray-600 md:grid-cols-2">
        {Object.entries(response.answers).map(([key, value]) => (
          <div key={key} className="rounded-lg bg-gray-50 px-3 py-2">
            <span className="font-semibold">{key}: </span>
            <span>{formatAnswerValue(value, notAvailable)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FormDetailResponses({
  form,
  t,
  notAvailable,
}: {
  form: CustomFormDetail;
  t: TFunction;
  notAvailable: string;
}) {
  return (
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
            <FormResponseCard key={response.id} response={response} notAvailable={notAvailable} />
          ))}
        </div>
      )}
    </section>
  );
}

function FormDetailContent({
  form,
  t,
  notAvailable,
}: {
  form: CustomFormDetail;
  t: TFunction;
  notAvailable: string;
}) {
  return (
    <div className="space-y-6">
      <FormDetailSummary form={form} t={t} />
      <FormDetailFields form={form} t={t} />
      <FormDetailResponses form={form} t={t} notAvailable={notAvailable} />
    </div>
  );
}

function FormDetailModal({ formId, onClose }: { formId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { data: form, isLoading, isError, refetch } = useCustomForm(formId);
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
              onRetry={() => {
                refetch();
              }}
            />
          ) : form ? (
            <FormDetailContent form={form} t={t} notAvailable={notAvailable} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function fieldDraftInputId(fieldId: string, suffix: string) {
  return `custom-form-field-${fieldId}-${suffix}`;
}

function FieldOrderControls({
  index,
  total,
  t,
  onMove,
}: {
  index: number;
  total: number;
  t: TFunction;
  onMove: (index: number, direction: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-col gap-0.5 pt-1">
      <button
        type="button"
        onClick={() => onMove(index, -1)}
        disabled={index === 0}
        className="cursor-pointer rounded p-0.5 hover:bg-gray-200 disabled:cursor-default disabled:opacity-30"
        aria-label={t("custom_forms.move_field_up", "Move field up")}
      >
        <ChevronUp className="h-3 w-3 text-gray-500" />
      </button>
      <button
        type="button"
        onClick={() => onMove(index, 1)}
        disabled={index === total - 1}
        className="cursor-pointer rounded p-0.5 hover:bg-gray-200 disabled:cursor-default disabled:opacity-30"
        aria-label={t("custom_forms.move_field_down", "Move field down")}
      >
        <ChevronDown className="h-3 w-3 text-gray-500" />
      </button>
    </div>
  );
}

function FieldLabelAndTypeControls({
  field,
  fieldErrors,
  t,
  fieldTypeLabel,
  onUpdate,
}: {
  field: FormFieldDraft;
  fieldErrors: string | null;
  t: TFunction;
  fieldTypeLabel: (type: AdminCustomFormFieldType) => string;
  onUpdate: (id: string, patch: Partial<FormFieldDraft>) => void;
}) {
  return (
    <div className="flex gap-2">
      <input
        id={fieldDraftInputId(field.id, "label")}
        type="text"
        aria-label={t("custom_forms.field_label_placeholder", "Field label")}
        placeholder={t("custom_forms.field_label_placeholder", "Field label")}
        value={field.label}
        onChange={(event) => onUpdate(field.id, { label: event.target.value })}
        className={`flex-1 rounded-lg border px-2.5 py-1.5 text-sm ${
          !field.label.trim() && fieldErrors ? "border-red-300" : "border-gray-200"
        }`}
      />
      <select
        id={fieldDraftInputId(field.id, "type")}
        aria-label={t("custom_forms.type", "Type")}
        value={field.type}
        onChange={(event) => {
          const nextType = isFieldType(event.target.value) ? event.target.value : "text";
          onUpdate(field.id, {
            type: nextType,
            options: hasOptionsType(nextType) ? (field.options ?? ["Option 1"]) : undefined,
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
  );
}

function ChoiceOptionsEditor({
  field,
  t,
  onUpdate,
}: {
  field: FormFieldDraft;
  t: TFunction;
  onUpdate: (id: string, patch: Partial<FormFieldDraft>) => void;
}) {
  if (!hasOptionsType(field.type)) {
    return null;
  }

  return (
    <div className="ps-1">
      <label
        htmlFor={fieldDraftInputId(field.id, "options")}
        className="mb-1 block text-[10px] text-gray-400"
      >
        {t("custom_forms.options_one_per_line", "Options (one per line)")}
      </label>
      <textarea
        id={fieldDraftInputId(field.id, "options")}
        value={(field.options ?? []).map(optionLabel).join("\n")}
        onChange={(event) =>
          onUpdate(field.id, {
            options: event.target.value
              .split("\n")
              .map((option) => option.trim())
              .filter(Boolean),
          })
        }
        rows={2}
        className="w-full resize-none rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
        placeholder={t("custom_forms.options_placeholder", "Option 1\nOption 2")}
      />
    </div>
  );
}

function FieldPlaceholderInput({
  field,
  t,
  onUpdate,
}: {
  field: FormFieldDraft;
  t: TFunction;
  onUpdate: (id: string, patch: Partial<FormFieldDraft>) => void;
}) {
  return (
    <input
      id={fieldDraftInputId(field.id, "placeholder")}
      type="text"
      aria-label={t("custom_forms.placeholder_text", "Placeholder text (optional)")}
      placeholder={t("custom_forms.placeholder_text", "Placeholder text (optional)")}
      value={field.placeholder ?? ""}
      onChange={(event) => onUpdate(field.id, { placeholder: event.target.value || undefined })}
      className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-500"
    />
  );
}

function RequiredFieldToggle({
  field,
  t,
  onUpdate,
}: {
  field: FormFieldDraft;
  t: TFunction;
  onUpdate: (id: string, patch: Partial<FormFieldDraft>) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5">
      <input
        type="checkbox"
        checked={Boolean(field.required)}
        onChange={(event) => onUpdate(field.id, { required: event.target.checked })}
        className="rounded"
      />
      <span className="text-xs text-gray-600">{t("custom_forms.required", "Required")}</span>
    </label>
  );
}

function FormFieldDraftEditor({
  field,
  index,
  total,
  fieldErrors,
  t,
  fieldTypeLabel,
  onMove,
  onUpdate,
  onRemove,
}: {
  field: FormFieldDraft;
  index: number;
  total: number;
  fieldErrors: string | null;
  t: TFunction;
  fieldTypeLabel: (type: AdminCustomFormFieldType) => string;
  onMove: (index: number, direction: -1 | 1) => void;
  onUpdate: (id: string, patch: Partial<FormFieldDraft>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-3">
      <div className="flex items-start gap-2">
        <FieldOrderControls index={index} total={total} t={t} onMove={onMove} />
        <div className="flex-1 space-y-2">
          <FieldLabelAndTypeControls
            field={field}
            fieldErrors={fieldErrors}
            t={t}
            fieldTypeLabel={fieldTypeLabel}
            onUpdate={onUpdate}
          />
          <ChoiceOptionsEditor field={field} t={t} onUpdate={onUpdate} />
          <FieldPlaceholderInput field={field} t={t} onUpdate={onUpdate} />
          <RequiredFieldToggle field={field} t={t} onUpdate={onUpdate} />
        </div>
        <button
          type="button"
          onClick={() => onRemove(field.id)}
          disabled={total === 1}
          className="cursor-pointer rounded-lg p-1 hover:bg-red-50 disabled:cursor-default disabled:opacity-30"
          aria-label={t("custom_forms.remove_field", "Remove field")}
        >
          <Trash2 className="h-3.5 w-3.5 text-red-400" />
        </button>
      </div>
    </div>
  );
}

const EMPTY_FORM_VALUES: CustomFormFormData = {
  title: "",
  description: "",
  form_type: "survey",
  target_audience: "all",
  is_active: true,
  starts_at: "",
  ends_at: "",
};

type CreateCustomFormMutation = ReturnType<typeof useCreateCustomForm>;
type UpdateCustomFormMutation = ReturnType<typeof useUpdateCustomForm>;
type DeleteCustomFormMutation = ReturnType<typeof useDeleteCustomForm>;

interface CustomFormLabels {
  typeLabel: (type: AdminCustomFormType) => string;
  audienceLabel: (audience: AdminCustomFormAudience) => string;
  fieldTypeLabel: (type: AdminCustomFormFieldType) => string;
}

interface CustomFormFiltersState {
  search: string;
  setSearch: (value: string) => void;
  filterType: AdminCustomFormType | "";
  setFilterType: (value: AdminCustomFormType | "") => void;
  activeFilter: "" | "active" | "inactive";
  setActiveFilter: (value: "" | "active" | "inactive") => void;
  filters: {
    form_type?: AdminCustomFormType;
    is_active?: boolean;
  };
}

interface CustomFormEditorState {
  showModal: boolean;
  editing: CustomForm | null;
  formFields: FormFieldDraft[];
  fieldErrors: string | null;
  register: UseFormRegister<CustomFormFormData>;
  handleSubmit: UseFormHandleSubmit<CustomFormFormData>;
  errors: FieldErrors<CustomFormFormData>;
  isSaving: boolean;
  openCreate: () => void;
  openEdit: (form: CustomForm) => void;
  closeEditor: () => void;
  addField: () => void;
  removeField: (id: string) => void;
  updateField: (id: string, patch: Partial<FormFieldDraft>) => void;
  moveField: (index: number, direction: -1 | 1) => void;
  onFormSubmit: (formData: CustomFormFormData) => Promise<void>;
}

interface CustomFormDeleteState {
  deleteTarget: string | null;
  setDeleteTarget: (id: string | null) => void;
  confirmDelete: () => Promise<void>;
  isDeleting: boolean;
}

interface CustomFormSubmitActionOptions {
  t: TFunction;
  createForm: CreateCustomFormMutation;
  updateForm: UpdateCustomFormMutation;
  modal: ReturnType<typeof useCustomFormModalState>;
  fields: ReturnType<typeof useFormFieldDrafts>;
}

function useCustomFormLabels(t: TFunction): CustomFormLabels {
  return {
    typeLabel: (type) => t(`custom_forms.types.${type}`, adminCustomFormTypeLabels[type]),
    audienceLabel: (audience) =>
      t(`custom_forms.audiences.${audience}`, adminCustomFormAudienceLabels[audience]),
    fieldTypeLabel: (type) =>
      t(`custom_forms.field_types.${type}`, adminCustomFormFieldTypeLabels[type]),
  };
}

function useCustomFormFilters(): CustomFormFiltersState {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<AdminCustomFormType | "">("");
  const [activeFilter, setActiveFilter] = useState<"" | "active" | "inactive">("");
  const filters = useMemo(
    () => ({
      form_type: filterType || undefined,
      is_active: activeFilter === "" ? undefined : activeFilter === "active",
    }),
    [activeFilter, filterType],
  );

  return { search, setSearch, filterType, setFilterType, activeFilter, setActiveFilter, filters };
}

function useFilteredCustomForms(forms: CustomForm[], search: string): CustomForm[] {
  return useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return forms;
    }

    return forms.filter(
      (form) =>
        form.title.toLowerCase().includes(query) ||
        (form.description ?? "").toLowerCase().includes(query),
    );
  }, [forms, search]);
}

function useCustomFormSummaryItems(t: TFunction, forms: CustomForm[]): SummaryChipItem[] {
  const totalResponses = forms.reduce((total, form) => total + form.response_count, 0);
  const activeCount = forms.filter((form) => form.is_active).length;

  return [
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
}

function formValuesFromEditing(editing: CustomForm | null): CustomFormFormData {
  if (!editing) {
    return EMPTY_FORM_VALUES;
  }

  return {
    title: editing.title,
    description: editing.description ?? "",
    form_type: editing.form_type,
    target_audience: editing.target_audience,
    is_active: Boolean(editing.is_active),
    starts_at: dateInputValue(editing.starts_at),
    ends_at: dateInputValue(editing.ends_at),
  };
}

function fieldDraftsFromEditing(editing: CustomForm | null): FormFieldDraft[] {
  if (!editing) {
    return [makeField()];
  }

  return editing.fields.length > 0 ? editing.fields.map(draftFromField) : [makeField()];
}

function normalizeFormFieldDrafts(
  formFields: FormFieldDraft[],
  setFieldErrors: (value: string | null) => void,
  t: TFunction,
): AdminCustomFormField[] | null {
  if (formFields.length === 0) {
    setFieldErrors(t("custom_forms.add_field_error", "Add at least one field"));
    return null;
  }
  if (formFields.some((field) => !field.label.trim())) {
    setFieldErrors(t("custom_forms.field_label_error", "All fields must have a label"));
    return null;
  }
  if (formFields.some((field) => hasOptionsType(field.type) && !field.options?.length)) {
    setFieldErrors(t("custom_forms.choice_field_error", "Choice fields need at least one option"));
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
}

function useFormFieldDrafts(editing: CustomForm | null, showModal: boolean) {
  const [formFields, setFormFields] = useState<FormFieldDraft[]>([makeField()]);
  const [fieldErrors, setFieldErrors] = useState<string | null>(null);

  useEffect(() => {
    if (showModal) {
      setFieldErrors(null);
      setFormFields(fieldDraftsFromEditing(editing));
    }
  }, [editing, showModal]);

  const addField = () => setFormFields((previous) => [...previous, makeField()]);
  const removeField = (id: string) =>
    setFormFields((previous) =>
      previous.length === 1 ? previous : previous.filter((field) => field.id !== id),
    );
  const updateField = (id: string, patch: Partial<FormFieldDraft>) =>
    setFormFields((previous) =>
      previous.map((field) => (field.id === id ? { ...field, ...patch } : field)),
    );
  const moveField = (index: number, direction: -1 | 1) =>
    setFormFields((previous) => moveFormFieldDraft(previous, index, direction));

  return { formFields, fieldErrors, setFieldErrors, addField, removeField, updateField, moveField };
}

function moveFormFieldDraft(fields: FormFieldDraft[], index: number, direction: -1 | 1) {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= fields.length) {
    return fields;
  }

  const next = [...fields];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next;
}

function useCustomFormModalState() {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CustomForm | null>(null);
  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (form: CustomForm) => {
    setEditing(form);
    setShowModal(true);
  };
  const closeEditor = () => {
    setShowModal(false);
    setEditing(null);
  };

  return { showModal, editing, openCreate, openEdit, closeEditor };
}

function useCustomFormEditor(
  t: TFunction,
  createForm: CreateCustomFormMutation,
  updateForm: UpdateCustomFormMutation,
): CustomFormEditorState {
  const modal = useCustomFormModalState();
  const form = useForm<CustomFormFormData>({
    resolver: zodResolver(formEditorSchema),
    defaultValues: EMPTY_FORM_VALUES,
  });
  const fields = useFormFieldDrafts(modal.editing, modal.showModal);

  useEffect(() => {
    if (modal.showModal) {
      form.reset(formValuesFromEditing(modal.editing));
    }
  }, [form, modal.editing, modal.showModal]);

  const onFormSubmit = useCustomFormSubmitAction({ t, createForm, updateForm, modal, fields });

  return {
    ...modal,
    ...fields,
    register: form.register,
    handleSubmit: form.handleSubmit,
    errors: form.formState.errors,
    isSaving: createForm.isPending || updateForm.isPending,
    onFormSubmit,
  };
}

function useCustomFormSubmitAction({
  t,
  createForm,
  updateForm,
  modal,
  fields,
}: CustomFormSubmitActionOptions) {
  return async (formData: CustomFormFormData) => {
    const normalizedFields = normalizeFormFieldDrafts(fields.formFields, fields.setFieldErrors, t);
    if (!normalizedFields) {
      return;
    }

    const payload = buildCustomFormPayload(formData, normalizedFields);
    try {
      if (modal.editing) {
        await updateForm.mutateAsync({ id: modal.editing.id, ...payload });
        toast.success(t("custom_forms.updated", "Form updated"));
      } else {
        await createForm.mutateAsync(payload);
        toast.success(t("custom_forms.created", "Form created"));
      }
      modal.closeEditor();
    } catch (error) {
      toast.error(getErrorMessage(error, t("custom_forms.save_failed", "Failed to save form")));
    }
  };
}

function buildCustomFormPayload(formData: CustomFormFormData, fields: AdminCustomFormField[]) {
  return {
    title: formData.title.trim(),
    description: formData.description?.trim() || undefined,
    form_type: formData.form_type,
    target_audience: formData.target_audience,
    is_active: formData.is_active,
    starts_at: formData.starts_at || undefined,
    ends_at: formData.ends_at || undefined,
    fields,
  };
}

function useCustomFormDeleteAction(
  t: TFunction,
  deleteForm: DeleteCustomFormMutation,
): CustomFormDeleteState {
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteForm.mutateAsync(deleteTarget);
      toast.success(t("custom_forms.deleted", "Form deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error, t("custom_forms.delete_failed", "Failed to delete form")));
    }
  };

  return { deleteTarget, setDeleteTarget, confirmDelete, isDeleting: deleteForm.isPending };
}

function useCustomFormToggleAction(t: TFunction, updateForm: UpdateCustomFormMutation) {
  return async (form: CustomForm) => {
    try {
      await updateForm.mutateAsync({ id: form.id, is_active: form.is_active ? 0 : 1 });
      toast.success(
        form.is_active
          ? t("custom_forms.deactivated", "Form deactivated")
          : t("custom_forms.activated", "Form activated"),
      );
    } catch (error) {
      toast.error(getErrorMessage(error, t("custom_forms.toggle_failed", "Failed to update form")));
    }
  };
}

function CustomFormsHeader({
  t,
  summaryItems,
  onCreate,
}: {
  t: TFunction;
  summaryItems: SummaryChipItem[];
  onCreate: () => void;
}) {
  return (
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
            onClick={onCreate}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("custom_forms.new_form", "New Form")}
          </button>
        </>
      }
    />
  );
}

function CustomFormsFilterBar({
  t,
  filters,
  labels,
}: {
  t: TFunction;
  filters: CustomFormFiltersState;
  labels: CustomFormLabels;
}) {
  return (
    <div className="mb-6 flex shrink-0 flex-col gap-3 lg:flex-row">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder={t("custom_forms.search", "Search forms...")}
          value={filters.search}
          onChange={(event) => filters.setSearch(event.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pe-4 ps-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <CustomFormsTypeFilter t={t} filters={filters} labels={labels} />
      <CustomFormsStatusFilter t={t} filters={filters} />
    </div>
  );
}

function CustomFormsTypeFilter({
  t,
  filters,
  labels,
}: {
  t: TFunction;
  filters: CustomFormFiltersState;
  labels: CustomFormLabels;
}) {
  return (
    <select
      value={filters.filterType}
      onChange={(event) => {
        const value = event.target.value;
        filters.setFilterType(value && isFormType(value) ? value : "");
      }}
      className="cursor-pointer rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
    >
      <option value="">{t("custom_forms.all_types", "All Types")}</option>
      {adminCustomFormTypes.map((type) => (
        <option key={type} value={type}>
          {labels.typeLabel(type)}
        </option>
      ))}
    </select>
  );
}

function CustomFormsStatusFilter({
  t,
  filters,
}: {
  t: TFunction;
  filters: CustomFormFiltersState;
}) {
  return (
    <select
      value={filters.activeFilter}
      onChange={(event) => {
        const value = event.target.value;
        filters.setActiveFilter(value === "active" || value === "inactive" ? value : "");
      }}
      className="cursor-pointer rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
    >
      <option value="">{t("custom_forms.all_statuses", "All Statuses")}</option>
      <option value="active">{t("common.active", "Active")}</option>
      <option value="inactive">{t("common.inactive", "Inactive")}</option>
    </select>
  );
}

function CustomFormsTableHead({ t }: { t: TFunction }) {
  return (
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
  );
}

function CustomFormsTable({
  t,
  forms,
  labels,
  onView,
  onEdit,
  onDelete,
  onToggleActive,
  isUpdating,
}: {
  t: TFunction;
  forms: CustomForm[];
  labels: CustomFormLabels;
  onView: (id: string) => void;
  onEdit: (form: CustomForm) => void;
  onDelete: (id: string) => void;
  onToggleActive: (form: CustomForm) => void;
  isUpdating: boolean;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full text-start">
        <CustomFormsTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          {forms.map((form) => (
            <CustomFormsTableRow
              key={form.id}
              form={form}
              t={t}
              labels={labels}
              onView={onView}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggleActive={onToggleActive}
              isUpdating={isUpdating}
            />
          ))}
          {forms.length === 0 && (
            <tr>
              <td colSpan={6} className="py-12 text-center text-gray-400">
                {t("custom_forms.no_forms", "No forms found")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function CustomFormsTableRow({
  form,
  t,
  labels,
  onView,
  onEdit,
  onDelete,
  onToggleActive,
  isUpdating,
}: {
  form: CustomForm;
  t: TFunction;
  labels: CustomFormLabels;
  onView: (id: string) => void;
  onEdit: (form: CustomForm) => void;
  onDelete: (id: string) => void;
  onToggleActive: (form: CustomForm) => void;
  isUpdating: boolean;
}) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="px-6 py-3">
        <p className="text-sm font-medium text-gray-900">{form.title}</p>
        {form.description && (
          <p className="mt-0.5 max-w-xs truncate text-xs text-gray-400">{form.description}</p>
        )}
      </td>
      <td className="px-6 py-3">
        <span
          className={`rounded-full border px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[form.form_type]}`}
        >
          {labels.typeLabel(form.form_type)}
        </span>
      </td>
      <td className="px-6 py-3 text-sm text-gray-600">
        {labels.audienceLabel(form.target_audience)}
      </td>
      <td className="px-6 py-3 text-sm font-semibold text-gray-900">{form.response_count}</td>
      <td className="px-6 py-3">
        <CustomFormsActiveToggle
          form={form}
          t={t}
          isUpdating={isUpdating}
          onToggleActive={onToggleActive}
        />
      </td>
      <td className="px-6 py-3 text-end">
        <CustomFormsRowActions
          form={form}
          t={t}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </td>
    </tr>
  );
}

function CustomFormsActiveToggle({
  form,
  t,
  isUpdating,
  onToggleActive,
}: {
  form: CustomForm;
  t: TFunction;
  isUpdating: boolean;
  onToggleActive: (form: CustomForm) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onToggleActive(form)}
      disabled={isUpdating}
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
  );
}

function CustomFormsRowActions({
  form,
  t,
  onView,
  onEdit,
  onDelete,
}: {
  form: CustomForm;
  t: TFunction;
  onView: (id: string) => void;
  onEdit: (form: CustomForm) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => onView(form.id)}
        className="cursor-pointer rounded-lg p-1.5 hover:bg-indigo-50"
        aria-label={t("common.view", "View")}
        title={t("common.view", "View")}
      >
        <Eye className="h-4 w-4 text-indigo-500" />
      </button>
      <button
        type="button"
        onClick={() => onEdit(form)}
        className="cursor-pointer rounded-lg p-1.5 hover:bg-gray-100"
        aria-label={t("common.edit", "Edit")}
        title={t("common.edit", "Edit")}
      >
        <Edit2 className="h-4 w-4 text-gray-500" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(form.id)}
        className="cursor-pointer rounded-lg p-1.5 hover:bg-red-50"
        aria-label={t("common.delete", "Delete")}
        title={t("common.delete", "Delete")}
      >
        <Trash2 className="h-4 w-4 text-red-500" />
      </button>
    </div>
  );
}

function CustomFormsListPanel({
  t,
  filters,
  forms,
  labels,
  editor,
  onView,
  deleteState,
  onToggleActive,
  isUpdating,
}: {
  t: TFunction;
  filters: CustomFormFiltersState;
  forms: CustomForm[];
  labels: CustomFormLabels;
  editor: CustomFormEditorState;
  onView: (id: string | null) => void;
  deleteState: CustomFormDeleteState;
  onToggleActive: (form: CustomForm) => void;
  isUpdating: boolean;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <CustomFormsFilterBar t={t} filters={filters} labels={labels} />
      <CustomFormsTable
        t={t}
        forms={forms}
        labels={labels}
        onView={onView}
        onEdit={editor.openEdit}
        onDelete={deleteState.setDeleteTarget}
        onToggleActive={onToggleActive}
        isUpdating={isUpdating}
      />
    </div>
  );
}

function CustomFormBasicFields({
  t,
  register,
  errors,
  labels,
}: {
  t: TFunction;
  register: UseFormRegister<CustomFormFormData>;
  errors: FieldErrors<CustomFormFormData>;
  labels: CustomFormLabels;
}) {
  return (
    <>
      <div>
        <label
          htmlFor={FORM_EDITOR_IDS.title}
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          {t("custom_forms.title_required", "Title *")}
        </label>
        <input
          id={FORM_EDITOR_IDS.title}
          {...register("title")}
          className={`w-full rounded-xl border px-3 py-2 text-sm ${
            errors.title ? "border-red-500" : "border-gray-200"
          }`}
        />
        {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title.message}</p>}
      </div>
      <div>
        <label
          htmlFor={FORM_EDITOR_IDS.description}
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          {t("common.description", "Description")}
        </label>
        <textarea
          id={FORM_EDITOR_IDS.description}
          {...register("description")}
          rows={2}
          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm"
        />
      </div>
      <CustomFormTypeAudienceFields t={t} register={register} labels={labels} />
    </>
  );
}

function CustomFormTypeAudienceFields({
  t,
  register,
  labels,
}: {
  t: TFunction;
  register: UseFormRegister<CustomFormFormData>;
  labels: CustomFormLabels;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <label
          htmlFor={FORM_EDITOR_IDS.formType}
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          {t("custom_forms.type", "Type")}
        </label>
        <select
          id={FORM_EDITOR_IDS.formType}
          {...register("form_type")}
          className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
        >
          {adminCustomFormTypes.map((type) => (
            <option key={type} value={type}>
              {labels.typeLabel(type)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor={FORM_EDITOR_IDS.targetAudience}
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          {t("custom_forms.target_audience", "Target Audience")}
        </label>
        <select
          id={FORM_EDITOR_IDS.targetAudience}
          {...register("target_audience")}
          className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
        >
          {adminCustomFormAudiences.map((audience) => (
            <option key={audience} value={audience}>
              {labels.audienceLabel(audience)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function CustomFormEditorFieldList({
  editor,
  t,
  labels,
}: {
  editor: CustomFormEditorState;
  t: TFunction;
  labels: CustomFormLabels;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p id={FORM_EDITOR_IDS.fields} className="block text-xs font-medium text-gray-600">
          {t("custom_forms.fields_required", "Form Fields *")}
        </p>
        <button
          type="button"
          onClick={editor.addField}
          className="flex cursor-pointer items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {t("custom_forms.add_field", "Add Field")}
        </button>
      </div>
      {editor.fieldErrors && <p className="mb-2 text-xs text-red-500">{editor.fieldErrors}</p>}
      <fieldset
        className="max-h-72 space-y-3 overflow-y-auto pe-1"
        aria-labelledby={FORM_EDITOR_IDS.fields}
      >
        {editor.formFields.map((field, index) => (
          <FormFieldDraftEditor
            key={field.id}
            field={field}
            index={index}
            total={editor.formFields.length}
            fieldErrors={editor.fieldErrors}
            t={t}
            fieldTypeLabel={labels.fieldTypeLabel}
            onMove={editor.moveField}
            onUpdate={editor.updateField}
            onRemove={editor.removeField}
          />
        ))}
      </fieldset>
    </div>
  );
}

function CustomFormScheduleFields({
  t,
  register,
}: {
  t: TFunction;
  register: UseFormRegister<CustomFormFormData>;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <label
          htmlFor={FORM_EDITOR_IDS.startsAt}
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          {t("custom_forms.start_date", "Start Date")}
        </label>
        <input
          id={FORM_EDITOR_IDS.startsAt}
          {...register("starts_at")}
          type="date"
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label
          htmlFor={FORM_EDITOR_IDS.endsAt}
          className="mb-1 block text-xs font-medium text-gray-600"
        >
          {t("custom_forms.end_date", "End Date")}
        </label>
        <input
          id={FORM_EDITOR_IDS.endsAt}
          {...register("ends_at")}
          type="date"
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
        />
      </div>
    </div>
  );
}

function CustomFormEditorModal({
  editor,
  t,
  labels,
}: {
  editor: CustomFormEditorState;
  t: TFunction;
  labels: CustomFormLabels;
}) {
  if (!editor.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={editor.handleSubmit(editor.onFormSubmit)}
        className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white shadow-xl"
      >
        <CustomFormEditorHeader editor={editor} t={t} />
        <div className="space-y-4 p-5">
          <CustomFormBasicFields
            t={t}
            register={editor.register}
            errors={editor.errors}
            labels={labels}
          />
          <CustomFormEditorFieldList editor={editor} t={t} labels={labels} />
          <CustomFormScheduleFields t={t} register={editor.register} />
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" {...editor.register("is_active")} className="rounded" />
            <span className="text-sm text-gray-700">{t("common.active", "Active")}</span>
          </label>
        </div>
        <CustomFormEditorActions editor={editor} t={t} />
      </form>
    </div>
  );
}

function CustomFormEditorHeader({ editor, t }: { editor: CustomFormEditorState; t: TFunction }) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">
        {editor.editing
          ? t("custom_forms.edit_form", "Edit Form")
          : t("custom_forms.new_form", "New Form")}
      </h3>
      <button
        type="button"
        onClick={editor.closeEditor}
        className="cursor-pointer rounded-lg p-1 hover:bg-gray-100"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function CustomFormEditorActions({ editor, t }: { editor: CustomFormEditorState; t: TFunction }) {
  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={editor.closeEditor}
        className="cursor-pointer rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={editor.isSaving}
        className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {editor.isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
        {editor.editing ? t("common.save", "Save") : t("common.create", "Create")}
      </button>
    </div>
  );
}

function CustomFormsModals({
  editor,
  labels,
  t,
  viewFormId,
  setViewFormId,
  deleteState,
}: {
  editor: CustomFormEditorState;
  labels: CustomFormLabels;
  t: TFunction;
  viewFormId: string | null;
  setViewFormId: (id: string | null) => void;
  deleteState: CustomFormDeleteState;
}) {
  return (
    <>
      <CustomFormEditorModal editor={editor} t={t} labels={labels} />
      {viewFormId && <FormDetailModal formId={viewFormId} onClose={() => setViewFormId(null)} />}
      <ConfirmModal
        isOpen={Boolean(deleteState.deleteTarget)}
        title={t("custom_forms.delete_title", "Delete Form")}
        message={t(
          "custom_forms.delete_message",
          "Are you sure you want to delete this form and its responses?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        onConfirm={() => {
          deleteState.confirmDelete();
        }}
        onCancel={() => deleteState.setDeleteTarget(null)}
        loading={deleteState.isDeleting}
      />
    </>
  );
}

function CustomFormsLoadedPage({
  t,
  labels,
  filters,
  forms,
  summaryItems,
  editor,
  viewFormId,
  setViewFormId,
  deleteState,
  onToggleActive,
  isUpdating,
}: {
  t: TFunction;
  labels: CustomFormLabels;
  filters: CustomFormFiltersState;
  forms: CustomForm[];
  summaryItems: SummaryChipItem[];
  editor: CustomFormEditorState;
  viewFormId: string | null;
  setViewFormId: (id: string | null) => void;
  deleteState: CustomFormDeleteState;
  onToggleActive: (form: CustomForm) => void;
  isUpdating: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <CustomFormsHeader t={t} summaryItems={summaryItems} onCreate={editor.openCreate} />
      <CustomFormsListPanel
        t={t}
        filters={filters}
        forms={forms}
        labels={labels}
        editor={editor}
        onView={setViewFormId}
        deleteState={deleteState}
        onToggleActive={onToggleActive}
        isUpdating={isUpdating}
      />
      <CustomFormsModals
        editor={editor}
        labels={labels}
        t={t}
        viewFormId={viewFormId}
        setViewFormId={setViewFormId}
        deleteState={deleteState}
      />
    </motion.div>
  );
}

export default function Forms() {
  const { t } = useTranslation();
  const filters = useCustomFormFilters();
  const labels = useCustomFormLabels(t);
  const { data: forms = [], isLoading, isError, refetch } = useCustomForms(filters.filters);
  const createForm = useCreateCustomForm();
  const updateForm = useUpdateCustomForm();
  const deleteForm = useDeleteCustomForm();
  const [viewFormId, setViewFormId] = useState<string | null>(null);
  const filtered = useFilteredCustomForms(forms, filters.search);
  const summaryItems = useCustomFormSummaryItems(t, forms);
  const editor = useCustomFormEditor(t, createForm, updateForm);
  const deleteState = useCustomFormDeleteAction(t, deleteForm);
  const toggleActive = useCustomFormToggleAction(t, updateForm);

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
        onRetry={() => {
          refetch();
        }}
      />
    );
  }

  return (
    <CustomFormsLoadedPage
      t={t}
      labels={labels}
      filters={filters}
      forms={filtered}
      summaryItems={summaryItems}
      editor={editor}
      viewFormId={viewFormId}
      setViewFormId={setViewFormId}
      deleteState={deleteState}
      onToggleActive={(form) => {
        toggleActive(form);
      }}
      isUpdating={updateForm.isPending}
    />
  );
}
