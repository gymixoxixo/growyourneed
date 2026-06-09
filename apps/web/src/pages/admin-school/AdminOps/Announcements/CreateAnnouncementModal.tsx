import { isAxiosError } from "axios";
import { Loader2, Megaphone, X } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminAnnouncementAudience,
  type AdminAnnouncementPriority,
  adminAnnouncementAudiences,
  adminAnnouncementPriorities,
} from "../../../../../shared/admin-announcements";
import {
  type Announcement,
  type CreateAnnouncementPayload,
  useCreateAnnouncement,
  useUpdateAnnouncement,
} from "../../../../hooks/admin-school/useAdminOps";

interface CreateAnnouncementModalProps {
  isOpen: boolean;
  announcement?: Announcement | null;
  onClose: () => void;
}

type AnnouncementTextField = "title" | "content" | "expires_at";
type Translate = ReturnType<typeof useTranslation>["t"];

type AnnouncementFormState = {
  title: string;
  content: string;
  target_audience: AdminAnnouncementAudience;
  priority: AdminAnnouncementPriority;
  expires_at: string;
};

const audienceStyles: Record<AdminAnnouncementAudience, string> = {
  all: "bg-indigo-50 text-indigo-700 border-indigo-200",
  teachers: "bg-blue-50 text-blue-700 border-blue-200",
  parents: "bg-purple-50 text-purple-700 border-purple-200",
  students: "bg-emerald-50 text-emerald-700 border-emerald-200",
  staff: "bg-amber-50 text-amber-700 border-amber-200",
};

const priorityStyles: Record<AdminAnnouncementPriority, string> = {
  low: "bg-gray-50 text-gray-600 border-gray-200",
  normal: "bg-blue-50 text-blue-700 border-blue-200",
  high: "bg-amber-50 text-amber-700 border-amber-200",
  urgent: "bg-rose-50 text-rose-700 border-rose-200",
};

const initialForm: AnnouncementFormState = {
  title: "",
  content: "",
  target_audience: "all",
  priority: "normal",
  expires_at: "",
};

const inputClass =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
const labelClass = "block text-xs font-semibold text-gray-600 mb-1.5";

function toDateInputValue(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function CreateAnnouncementModal(props: CreateAnnouncementModalProps) {
  const model = useCreateAnnouncementModalModel(props);

  if (!props.isOpen) {
    return null;
  }

  return <AnnouncementModalView model={model} />;
}

function useCreateAnnouncementModalModel({
  announcement,
  isOpen,
  onClose,
}: CreateAnnouncementModalProps) {
  const { t } = useTranslation();
  const form = useAnnouncementFormState({ announcement, isOpen });
  const submit = useAnnouncementSubmit({ announcement, form: form.form, onClose, t });

  return {
    announcement,
    form,
    isEditing: Boolean(announcement),
    onClose,
    submit,
    t,
  };
}

function useAnnouncementFormState({
  announcement,
  isOpen,
}: {
  announcement?: Announcement | null;
  isOpen: boolean;
}) {
  const [form, setForm] = useState<AnnouncementFormState>(initialForm);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setForm(announcement ? toAnnouncementFormState(announcement) : initialForm);
    titleRef.current?.focus();
  }, [announcement, isOpen]);

  return {
    form,
    setAudience: (target_audience: AdminAnnouncementAudience) =>
      setForm((current) => ({ ...current, target_audience })),
    setPriority: (priority: AdminAnnouncementPriority) =>
      setForm((current) => ({ ...current, priority })),
    setTextField:
      (field: AnnouncementTextField) =>
      (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value })),
    titleRef,
  };
}

function useAnnouncementSubmit({
  announcement,
  form,
  onClose,
  t,
}: {
  announcement?: Announcement | null;
  form: AnnouncementFormState;
  onClose: () => void;
  t: Translate;
}) {
  const createAnnouncement = useCreateAnnouncement();
  const updateAnnouncement = useUpdateAnnouncement();
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = toAnnouncementPayload(form);
    const validationError = getAnnouncementValidationError(payload, t);

    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      await saveAnnouncement({ announcement, createAnnouncement, payload, updateAnnouncement });
      toast.success(getAnnouncementSuccessMessage(Boolean(announcement), t));
      onClose();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("announcements.save_failed", { defaultValue: "Failed to save announcement" }),
        ),
      );
    }
  };

  return {
    handleSubmit,
    isSaving: createAnnouncement.isPending || updateAnnouncement.isPending,
  };
}

async function saveAnnouncement({
  announcement,
  createAnnouncement,
  payload,
  updateAnnouncement,
}: {
  announcement?: Announcement | null;
  createAnnouncement: ReturnType<typeof useCreateAnnouncement>;
  payload: CreateAnnouncementPayload;
  updateAnnouncement: ReturnType<typeof useUpdateAnnouncement>;
}) {
  if (announcement) {
    await updateAnnouncement.mutateAsync({ id: announcement.id, ...payload });
    return;
  }

  await createAnnouncement.mutateAsync(payload);
}

function toAnnouncementFormState(announcement: Announcement): AnnouncementFormState {
  return {
    title: announcement.title,
    content: announcement.content,
    target_audience: announcement.target_audience ?? "all",
    priority: announcement.priority,
    expires_at: toDateInputValue(announcement.expires_at),
  };
}

function toAnnouncementPayload(form: AnnouncementFormState): CreateAnnouncementPayload {
  return {
    title: form.title.trim(),
    content: form.content.trim(),
    target_audience: form.target_audience,
    priority: form.priority,
    expires_at: form.expires_at,
  };
}

function getAnnouncementValidationError(payload: CreateAnnouncementPayload, t: Translate) {
  if (!payload.title) {
    return t("announcements.title_required", { defaultValue: "Title is required" });
  }

  if (!payload.content) {
    return t("announcements.content_required", { defaultValue: "Content is required" });
  }

  return null;
}

function getAnnouncementSuccessMessage(isEditing: boolean, t: Translate) {
  return isEditing
    ? t("announcements.updated", { defaultValue: "Announcement updated" })
    : t("announcements.created", { defaultValue: "Announcement created successfully" });
}

function AnnouncementModalView({
  model,
}: {
  model: ReturnType<typeof useCreateAnnouncementModalModel>;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", { defaultValue: "Close" })}
        onClick={model.onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-modal-title"
        className="relative flex max-h-[90vh] w-full max-w-2xl animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl fade-in zoom-in-95 duration-200"
      >
        <AnnouncementHeader isEditing={model.isEditing} onClose={model.onClose} t={model.t} />
        <AnnouncementForm model={model} />
      </div>
    </div>
  );
}

function AnnouncementHeader({
  isEditing,
  onClose,
  t,
}: {
  isEditing: boolean;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between border-gray-100 border-b px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Megaphone className="h-5 w-5" />
        </div>
        <div>
          <h2 id="announcement-modal-title" className="font-bold text-gray-900 text-lg">
            {isEditing
              ? t("announcements.edit_title", { defaultValue: "Edit Announcement" })
              : t("announcements.create_title", { defaultValue: "Create Announcement" })}
          </h2>
          <p className="text-gray-500 text-xs">
            {t("announcements.broadcast_hint", { defaultValue: "Broadcast a school notification" })}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        aria-label={t("common.close", { defaultValue: "Close" })}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function AnnouncementForm({
  model,
}: {
  model: ReturnType<typeof useCreateAnnouncementModalModel>;
}) {
  return (
    <form onSubmit={model.submit.handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <AnnouncementFields form={model.form} t={model.t} />
      </div>
      <AnnouncementFooter
        isEditing={model.isEditing}
        isSaving={model.submit.isSaving}
        onClose={model.onClose}
        t={model.t}
      />
    </form>
  );
}

function AnnouncementFields({
  form,
  t,
}: {
  form: ReturnType<typeof useAnnouncementFormState>;
  t: Translate;
}) {
  return (
    <div className="space-y-5">
      <AnnouncementTitleField form={form} t={t} />
      <AnnouncementContentField form={form} t={t} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AudienceSelector form={form} t={t} />
        <PrioritySelector form={form} t={t} />
      </div>
      <AnnouncementExpiryField form={form} t={t} />
    </div>
  );
}

function AnnouncementTitleField({
  form,
  t,
}: {
  form: ReturnType<typeof useAnnouncementFormState>;
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="announcement-title" className={labelClass}>
        {t("announcements.title", { defaultValue: "Title" })} *
      </label>
      <input
        id="announcement-title"
        ref={form.titleRef}
        type="text"
        value={form.form.title}
        onChange={form.setTextField("title")}
        placeholder={t("announcements.title_placeholder", {
          defaultValue: "Parent-Teacher Conference",
        })}
        className={inputClass}
        required
      />
    </div>
  );
}

function AnnouncementContentField({
  form,
  t,
}: {
  form: ReturnType<typeof useAnnouncementFormState>;
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="announcement-content" className={labelClass}>
        {t("announcements.content", { defaultValue: "Content" })} *
      </label>
      <textarea
        id="announcement-content"
        value={form.form.content}
        onChange={form.setTextField("content")}
        placeholder={t("announcements.content_placeholder", {
          defaultValue: "Write your announcement message...",
        })}
        rows={4}
        className={`${inputClass} resize-none`}
        required
      />
    </div>
  );
}

function AudienceSelector({
  form,
  t,
}: {
  form: ReturnType<typeof useAnnouncementFormState>;
  t: Translate;
}) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className={labelClass}>
        {t("announcements.target_audience", { defaultValue: "Target Audience" })}
      </legend>
      <div className="mt-0.5 flex flex-wrap gap-2">
        {adminAnnouncementAudiences.map((audience) => (
          <AudienceButton
            key={audience}
            audience={audience}
            isSelected={form.form.target_audience === audience}
            onSelect={form.setAudience}
            t={t}
          />
        ))}
      </div>
    </fieldset>
  );
}

function AudienceButton({
  audience,
  isSelected,
  onSelect,
  t,
}: {
  audience: AdminAnnouncementAudience;
  isSelected: boolean;
  onSelect: (audience: AdminAnnouncementAudience) => void;
  t: Translate;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(audience)}
      className={`rounded-lg border px-3 py-1.5 font-medium text-xs transition-all ${
        isSelected
          ? `${audienceStyles[audience]} ring-2 ring-indigo-300 ring-offset-1`
          : "border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300"
      }`}
    >
      {t(`announcements.audience_${audience}`, { defaultValue: getAudienceFallback(audience) })}
    </button>
  );
}

function PrioritySelector({
  form,
  t,
}: {
  form: ReturnType<typeof useAnnouncementFormState>;
  t: Translate;
}) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className={labelClass}>
        {t("announcements.priority", { defaultValue: "Priority" })}
      </legend>
      <div className="mt-0.5 flex flex-wrap gap-2">
        {adminAnnouncementPriorities.map((priority) => (
          <PriorityButton
            key={priority}
            isSelected={form.form.priority === priority}
            onSelect={form.setPriority}
            priority={priority}
            t={t}
          />
        ))}
      </div>
    </fieldset>
  );
}

function PriorityButton({
  isSelected,
  onSelect,
  priority,
  t,
}: {
  isSelected: boolean;
  onSelect: (priority: AdminAnnouncementPriority) => void;
  priority: AdminAnnouncementPriority;
  t: Translate;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(priority)}
      className={`rounded-lg border px-3 py-1.5 font-medium text-xs transition-all ${
        isSelected
          ? `${priorityStyles[priority]} ring-2 ring-indigo-300 ring-offset-1`
          : "border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300"
      }`}
    >
      {t(`announcements.priority_${priority}`, { defaultValue: formatLabel(priority) })}
    </button>
  );
}

function AnnouncementExpiryField({
  form,
  t,
}: {
  form: ReturnType<typeof useAnnouncementFormState>;
  t: Translate;
}) {
  return (
    <div className="sm:w-1/2">
      <label htmlFor="announcement-expires-at" className={labelClass}>
        {t("announcements.expires_at", { defaultValue: "Expires At" })}
      </label>
      <input
        id="announcement-expires-at"
        type="date"
        value={form.form.expires_at}
        onChange={form.setTextField("expires_at")}
        className={inputClass}
      />
    </div>
  );
}

function AnnouncementFooter({
  isEditing,
  isSaving,
  onClose,
  t,
}: {
  isEditing: boolean;
  isSaving: boolean;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-gray-100 border-t px-6 py-4">
      <button
        type="button"
        onClick={onClose}
        className="rounded-xl px-4 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-100"
      >
        {t("common.cancel", { defaultValue: "Cancel" })}
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {isEditing
          ? t("common.update", { defaultValue: "Update" })
          : t("announcements.create_action", { defaultValue: "Create Announcement" })}
      </button>
    </div>
  );
}

function getAudienceFallback(audience: AdminAnnouncementAudience) {
  return audience === "all" ? "All" : formatLabel(audience);
}

function formatLabel(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
