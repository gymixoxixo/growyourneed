import { isAxiosError } from "axios";
import { Award, Loader2, X } from "lucide-react";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type Badge,
  type CreateBadgePayload,
  type UpdateBadgePayload,
  useCreateBadge,
  useUpdateBadge,
} from "../../../../hooks/admin-school/useBadges";
import { badgeIconOptions } from "./badge-icons";

interface CreateBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  badge?: Badge | null;
}

interface BadgeForm {
  name: string;
  description: string;
  icon: string;
  criteria: string;
}

interface BadgeModalModel {
  t: Translate;
  form: BadgeForm;
  nameRef: React.RefObject<HTMLInputElement>;
  isEditing: boolean;
  saving: boolean;
  selectedIconKnown: boolean;
  onClose: () => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  setField: (
    field: keyof BadgeForm,
  ) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
}

interface BadgeSubmitOptions {
  t: Translate;
  form: BadgeForm;
  badge?: Badge | null;
  createBadge: ReturnType<typeof useCreateBadge>;
  updateBadge: ReturnType<typeof useUpdateBadge>;
  onClose: () => void;
}

type Translate = ReturnType<typeof useTranslation>["t"];

const FORM_ID = "create-badge-form";
const INPUT_CLASS_NAME =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
const LABEL_CLASS_NAME = "mb-1.5 block text-xs font-semibold text-gray-600";

const emptyForm: BadgeForm = {
  name: "",
  description: "",
  icon: "",
  criteria: "",
};

function initialForm(badge?: Badge | null): BadgeForm {
  if (!badge) {
    return { ...emptyForm };
  }
  return {
    name: badge.name,
    description: badge.description ?? "",
    icon: badge.icon ?? "",
    criteria: badge.criteria ?? "",
  };
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function buildUpdatePayload(badge: Badge, form: BadgeForm): UpdateBadgePayload {
  return {
    id: badge.id,
    name: form.name.trim(),
    description: form.description.trim(),
    icon: form.icon.trim(),
    criteria: form.criteria.trim(),
  };
}

function buildCreatePayload(form: BadgeForm): CreateBadgePayload {
  const payload: CreateBadgePayload = { name: form.name.trim() };
  const description = form.description.trim();
  const icon = form.icon.trim();
  const criteria = form.criteria.trim();
  if (description) payload.description = description;
  if (icon) payload.icon = icon;
  if (criteria) payload.criteria = criteria;
  return payload;
}

function submitBadgeForm({
  t,
  form,
  badge,
  createBadge,
  updateBadge,
  onClose,
}: BadgeSubmitOptions) {
  if (!form.name.trim()) {
    toast.error(t("credentials.badge_name_required", "Badge name is required"));
    return;
  }
  if (badge) {
    updateBadge.mutate(buildUpdatePayload(badge, form), {
      onSuccess: () => {
        toast.success(t("credentials.badge_updated", "Badge updated successfully"));
        onClose();
      },
      onError: (error) =>
        toast.error(
          errorMessage(error, t("credentials.badge_update_failed", "Failed to update badge")),
        ),
    });
    return;
  }
  createBadge.mutate(buildCreatePayload(form), {
    onSuccess: () => {
      toast.success(t("credentials.badge_created", "Badge created successfully"));
      onClose();
    },
    onError: (error) =>
      toast.error(
        errorMessage(error, t("credentials.badge_create_failed", "Failed to create badge")),
      ),
  });
}

function useBadgeModalModel({ isOpen, onClose, badge }: CreateBadgeModalProps): BadgeModalModel {
  const { t } = useTranslation();
  const [form, setForm] = useState<BadgeForm>(() => initialForm(badge));
  const createBadge = useCreateBadge();
  const updateBadge = useUpdateBadge();
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm(badge));
      nameRef.current?.focus();
    }
  }, [badge, isOpen]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitBadgeForm({ t, form, badge, createBadge, updateBadge, onClose });
  };
  const setField =
    (field: keyof BadgeForm) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((previous) => ({ ...previous, [field]: event.target.value }));
  const selectedIconKnown =
    !form.icon || badgeIconOptions.some((option) => option.value === form.icon.trim());

  return {
    t,
    form,
    nameRef,
    isEditing: Boolean(badge),
    saving: createBadge.isPending || updateBadge.isPending,
    selectedIconKnown,
    onClose,
    handleSubmit,
    setField,
  };
}

export default function CreateBadgeModal({ isOpen, onClose, badge }: CreateBadgeModalProps) {
  const model = useBadgeModalModel({ isOpen, onClose, badge });

  if (!isOpen) {
    return null;
  }

  return <CreateBadgeDialog model={model} />;
}

function CreateBadgeDialog({ model }: { model: BadgeModalModel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        onClick={model.onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/40 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-badge-title"
        className="relative flex max-h-[90vh] w-full max-w-lg animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl duration-200 fade-in zoom-in-95"
      >
        <BadgeModalHeader model={model} />
        <BadgeFormContent model={model} />
        <BadgeModalFooter model={model} />
      </div>
    </div>
  );
}

function BadgeModalHeader({ model }: { model: BadgeModalModel }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Award className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 id="create-badge-title" className="text-lg font-bold text-gray-900">
            {model.isEditing
              ? model.t("credentials.edit_badge", "Edit Badge")
              : model.t("credentials.create_badge", "Create Badge")}
          </h2>
          <p className="text-xs text-gray-500">
            {model.isEditing
              ? model.t("credentials.edit_badge_hint", "Update this digital badge")
              : model.t("credentials.create_badge_hint", "Design a new digital badge")}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={model.onClose}
        aria-label={model.t("common.close", "Close")}
        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function BadgeFormContent({ model }: { model: BadgeModalModel }) {
  return (
    <form id={FORM_ID} onSubmit={model.handleSubmit} className="flex-1 overflow-y-auto">
      <div className="space-y-5 px-6 py-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <BadgeNameField model={model} />
          <BadgeIconField model={model} />
        </div>
        <BadgeTextAreaField
          id="badge-description"
          label={model.t("credentials.description", "Description")}
          value={model.form.description}
          onChange={model.setField("description")}
          placeholder={model.t(
            "credentials.badge_description_placeholder",
            "Describe what this badge represents...",
          )}
        />
        <BadgeTextAreaField
          id="badge-criteria"
          label={model.t("credentials.criteria", "Criteria")}
          value={model.form.criteria}
          onChange={model.setField("criteria")}
          placeholder={model.t(
            "credentials.badge_criteria_placeholder",
            "How can this badge be earned?",
          )}
        />
      </div>
    </form>
  );
}

function BadgeNameField({ model }: { model: BadgeModalModel }) {
  return (
    <div>
      <label htmlFor="badge-name" className={LABEL_CLASS_NAME}>
        {model.t("credentials.badge_name", "Badge Name")} *
      </label>
      <input
        id="badge-name"
        ref={model.nameRef}
        type="text"
        value={model.form.name}
        onChange={model.setField("name")}
        placeholder={model.t("credentials.badge_name_placeholder", "e.g. Perfect Attendance")}
        className={INPUT_CLASS_NAME}
        required
      />
    </div>
  );
}

function BadgeIconField({ model }: { model: BadgeModalModel }) {
  return (
    <div>
      <label htmlFor="badge-icon" className={LABEL_CLASS_NAME}>
        {model.t("credentials.badge_icon", "Icon")}
      </label>
      <select
        id="badge-icon"
        value={model.selectedIconKnown ? model.form.icon.trim() : model.form.icon}
        onChange={model.setField("icon")}
        className={INPUT_CLASS_NAME}
      >
        <option value="">{model.t("credentials.badge_icon_default", "Default")}</option>
        {!model.selectedIconKnown ? (
          <option value={model.form.icon}>{model.form.icon}</option>
        ) : null}
        {badgeIconOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {model.t(option.labelKey, option.fallbackLabel)}
          </option>
        ))}
      </select>
    </div>
  );
}

function BadgeTextAreaField({
  id,
  label,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS_NAME}>
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={3}
        className={`${INPUT_CLASS_NAME} resize-none`}
      />
    </div>
  );
}

function BadgeModalFooter({ model }: { model: BadgeModalModel }) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-100 px-6 py-4">
      <button
        type="button"
        onClick={model.onClose}
        className="rounded-xl px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        form={FORM_ID}
        disabled={model.saving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {model.saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {model.isEditing
          ? model.t("common.save", "Save")
          : model.t("credentials.create_badge", "Create Badge")}
      </button>
    </div>
  );
}
