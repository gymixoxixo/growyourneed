import { isAxiosError } from "axios";
import { Award, Loader2, X } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useCreateBadge,
  useUpdateBadge,
  type Badge,
  type CreateBadgePayload,
  type UpdateBadgePayload,
} from "../../../../hooks/admin-school/useBadges";
import { badgeIconOptions } from "./badge-icons";

interface CreateBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  badge?: Badge | null;
}

const formId = "create-badge-form";

interface BadgeForm {
  name: string;
  description: string;
  icon: string;
  criteria: string;
}

const emptyForm: BadgeForm = {
  name: "",
  description: "",
  icon: "",
  criteria: "",
};

function initialForm(badge?: Badge | null): BadgeForm {
  if (!badge) return emptyForm;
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

export default function CreateBadgeModal({
  isOpen,
  onClose,
  badge,
}: CreateBadgeModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<BadgeForm>(() => initialForm(badge));
  const createBadge = useCreateBadge();
  const updateBadge = useUpdateBadge();
  const overlayRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm(badge));
      nameRef.current?.focus();
    }
    return undefined;
  }, [badge, isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  const set =
    (field: keyof BadgeForm) =>
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error(t("credentials.badge_name_required", "Badge name is required"));
      return;
    }

    if (badge) {
      const payload: UpdateBadgePayload = {
        id: badge.id,
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon.trim(),
        criteria: form.criteria.trim(),
      };
      updateBadge.mutate(payload, {
        onSuccess: () => {
          toast.success(
            t("credentials.badge_updated", "Badge updated successfully"),
          );
          onClose();
        },
        onError: (error) =>
          toast.error(
            errorMessage(
              error,
              t("credentials.badge_update_failed", "Failed to update badge"),
            ),
          ),
      });
      return;
    }

    const payload: CreateBadgePayload = { name: form.name.trim() };
    const description = form.description.trim();
    const icon = form.icon.trim();
    const criteria = form.criteria.trim();
    if (description) payload.description = description;
    if (icon) payload.icon = icon;
    if (criteria) payload.criteria = criteria;

    createBadge.mutate(payload, {
      onSuccess: () => {
        toast.success(
          t("credentials.badge_created", "Badge created successfully"),
        );
        onClose();
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t("credentials.badge_create_failed", "Failed to create badge"),
          ),
        ),
    });
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5";
  const isEditing = Boolean(badge);
  const saving = createBadge.isPending || updateBadge.isPending;
  const selectedIconKnown =
    !form.icon ||
    badgeIconOptions.some((option) => option.value === form.icon.trim());

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {isEditing
                  ? t("credentials.edit_badge", "Edit Badge")
                  : t("credentials.create_badge", "Create Badge")}
              </h2>
              <p className="text-xs text-gray-500">
                {isEditing
                  ? t(
                      "credentials.edit_badge_hint",
                      "Update this digital badge",
                    )
                  : t(
                      "credentials.create_badge_hint",
                      "Design a new digital badge",
                    )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form id={formId} onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  {t("credentials.badge_name", "Badge Name")} *
                </label>
                <input
                  ref={nameRef}
                  type="text"
                  value={form.name}
                  onChange={set("name")}
                  placeholder={t(
                    "credentials.badge_name_placeholder",
                    "e.g. Perfect Attendance",
                  )}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("credentials.badge_icon", "Icon")}
                </label>
                <select
                  value={selectedIconKnown ? form.icon.trim() : form.icon}
                  onChange={set("icon")}
                  className={inputCls}
                >
                  <option value="">
                    {t("credentials.badge_icon_default", "Default")}
                  </option>
                  {!selectedIconKnown && (
                    <option value={form.icon}>
                      {form.icon}
                    </option>
                  )}
                  {badgeIconOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.labelKey, option.fallbackLabel)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>
                {t("credentials.description", "Description")}
              </label>
              <textarea
                value={form.description}
                onChange={set("description")}
                placeholder={t(
                  "credentials.badge_description_placeholder",
                  "Describe what this badge represents...",
                )}
                rows={3}
                className={`${inputCls} resize-none`}
              />
            </div>

            <div>
              <label className={labelCls}>
                {t("credentials.criteria", "Criteria")}
              </label>
              <textarea
                value={form.criteria}
                onChange={set("criteria")}
                placeholder={t(
                  "credentials.badge_criteria_placeholder",
                  "How can this badge be earned?",
                )}
                rows={3}
                className={`${inputCls} resize-none`}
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
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEditing
              ? t("common.save", "Save")
              : t("credentials.create_badge", "Create Badge")}
          </button>
        </div>
      </div>
    </div>
  );
}
