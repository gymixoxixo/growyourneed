import { isAxiosError } from "axios";
import { Loader2, Megaphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, MouseEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminAnnouncementAudiences,
  adminAnnouncementPriorities,
  type AdminAnnouncementAudience,
  type AdminAnnouncementPriority,
} from "../../../../../shared/admin-announcements";
import {
  useCreateAnnouncement,
  useUpdateAnnouncement,
  type Announcement,
  type CreateAnnouncementPayload,
} from "../../../../hooks/admin-school/useAdminOps";

interface CreateAnnouncementModalProps {
  isOpen: boolean;
  announcement?: Announcement | null;
  onClose: () => void;
}

type AnnouncementFormState = {
  title: string;
  content: string;
  target_audience: AdminAnnouncementAudience;
  priority: AdminAnnouncementPriority;
  expires_at: string;
};

type SubmitEventLike = {
  preventDefault: () => void;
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

function toDateInputValue(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

function getErrorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

export default function CreateAnnouncementModal({
  isOpen,
  announcement,
  onClose,
}: CreateAnnouncementModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<AnnouncementFormState>(initialForm);
  const createAnnouncement = useCreateAnnouncement();
  const updateAnnouncement = useUpdateAnnouncement();
  const overlayRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const isEditing = Boolean(announcement);
  const isSaving = createAnnouncement.isPending || updateAnnouncement.isPending;

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      announcement
        ? {
            title: announcement.title,
            content: announcement.content,
            target_audience: announcement.target_audience ?? "all",
            priority: announcement.priority,
            expires_at: toDateInputValue(announcement.expires_at),
          }
        : initialForm,
    );
    titleRef.current?.focus();
  }, [announcement, isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === overlayRef.current) onClose();
  };

  const setTextField =
    (field: "title" | "content" | "expires_at") =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event: SubmitEventLike) => {
    event.preventDefault();

    const payload: CreateAnnouncementPayload = {
      title: form.title.trim(),
      content: form.content.trim(),
      target_audience: form.target_audience,
      priority: form.priority,
      expires_at: form.expires_at,
    };

    if (!payload.title) {
      toast.error(
        t("announcements.title_required", {
          defaultValue: "Title is required",
        }),
      );
      return;
    }

    if (!payload.content) {
      toast.error(
        t("announcements.content_required", {
          defaultValue: "Content is required",
        }),
      );
      return;
    }

    try {
      if (announcement) {
        await updateAnnouncement.mutateAsync({
          id: announcement.id,
          ...payload,
        });
        toast.success(
          t("announcements.updated", {
            defaultValue: "Announcement updated",
          }),
        );
      } else {
        await createAnnouncement.mutateAsync(payload);
        toast.success(
          t("announcements.created", {
            defaultValue: "Announcement created successfully",
          }),
        );
      }
      onClose();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error instanceof Error ? error : new Error(),
          t("announcements.save_failed", {
            defaultValue: "Failed to save announcement",
          }),
        ),
      );
    }
  };

  const inputClass =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-1.5";

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {isEditing
                  ? t("announcements.edit_title", {
                      defaultValue: "Edit Announcement",
                    })
                  : t("announcements.create_title", {
                      defaultValue: "Create Announcement",
                    })}
              </h2>
              <p className="text-xs text-gray-500">
                {t("announcements.broadcast_hint", {
                  defaultValue: "Broadcast a school notification",
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            title={t("common.close", { defaultValue: "Close" })}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div>
              <label className={labelClass}>
                {t("announcements.title", { defaultValue: "Title" })} *
              </label>
              <input
                ref={titleRef}
                type="text"
                value={form.title}
                onChange={setTextField("title")}
                placeholder={t("announcements.title_placeholder", {
                  defaultValue: "Parent-Teacher Conference",
                })}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className={labelClass}>
                {t("announcements.content", { defaultValue: "Content" })} *
              </label>
              <textarea
                value={form.content}
                onChange={setTextField("content")}
                placeholder={t("announcements.content_placeholder", {
                  defaultValue: "Write your announcement message...",
                })}
                rows={4}
                className={`${inputClass} resize-none`}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  {t("announcements.target_audience", {
                    defaultValue: "Target Audience",
                  })}
                </label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {adminAnnouncementAudiences.map((audience) => (
                    <button
                      key={audience}
                      type="button"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          target_audience: audience,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        form.target_audience === audience
                          ? `${audienceStyles[audience]} ring-2 ring-offset-1 ring-indigo-300`
                          : "bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {t(`announcements.audience_${audience}`, {
                        defaultValue:
                          audience === "all"
                            ? "All"
                            : audience.charAt(0).toUpperCase() +
                              audience.slice(1),
                      })}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass}>
                  {t("announcements.priority", { defaultValue: "Priority" })}
                </label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {adminAnnouncementPriorities.map((priority) => (
                    <button
                      key={priority}
                      type="button"
                      onClick={() =>
                        setForm((current) => ({ ...current, priority }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        form.priority === priority
                          ? `${priorityStyles[priority]} ring-2 ring-offset-1 ring-indigo-300`
                          : "bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {t(`announcements.priority_${priority}`, {
                        defaultValue:
                          priority.charAt(0).toUpperCase() +
                          priority.slice(1),
                      })}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sm:w-1/2">
              <label className={labelClass}>
                {t("announcements.expires_at", {
                  defaultValue: "Expires At",
                })}
              </label>
              <input
                type="date"
                value={form.expires_at}
                onChange={setTextField("expires_at")}
                className={inputClass}
              />
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {t("common.cancel", { defaultValue: "Cancel" })}
          </button>
          <button
            type="button"
            onClick={(event) => void handleSubmit(event)}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEditing
              ? t("common.update", { defaultValue: "Update" })
              : t("announcements.create_action", {
                  defaultValue: "Create Announcement",
                })}
          </button>
        </div>
      </div>
    </div>
  );
}
