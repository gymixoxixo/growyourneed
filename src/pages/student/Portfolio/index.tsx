import { zodResolver } from "@hookform/resolvers/zod";
import {
  Briefcase,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useAddPortfolioItem,
  useDeletePortfolioItem,
  usePortfolioItems,
  useUpdatePortfolioItem,
} from "../../../hooks/student/useStudentPortfolio";
import type {
  StudentPortfolioCategory,
  StudentPortfolioCreatePayload,
  StudentPortfolioItem,
  StudentPortfolioUpdatePayload,
} from "../../../hooks/student/useStudentPortfolio";
import {
  getSafeStudentPortfolioFileUrl,
  studentPortfolioCategories,
  studentPortfolioDescriptionMaxLength,
  studentPortfolioFileUrlMaxLength,
  studentPortfolioTitleMaxLength,
} from "../../../../shared/student-portfolio";

const categoryColors: Record<StudentPortfolioCategory, string> = {
  essay: "bg-blue-100 text-blue-700",
  project: "bg-green-100 text-green-700",
  artwork: "bg-purple-100 text-purple-700",
  certificate: "bg-amber-100 text-amber-700",
  other: "bg-gray-100 text-gray-700",
};

const optionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const portfolioFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(studentPortfolioTitleMaxLength),
  description: optionalTextSchema(studentPortfolioDescriptionMaxLength),
  category: z.enum(studentPortfolioCategories),
  file_url: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z
      .string()
      .trim()
      .max(studentPortfolioFileUrlMaxLength)
      .refine((value) => getSafeStudentPortfolioFileUrl(value) !== null, {
        message: "Enter an http(s) URL or internal file path",
      })
      .optional(),
  ),
  achievement_date: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z
      .string()
      .trim()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "Enter a valid date",
      })
      .optional(),
  ),
});

type PortfolioFormValues = z.infer<typeof portfolioFormSchema>;

function categoryLabel(
  category: StudentPortfolioCategory,
  t: (key: string, fallback: string) => string,
) {
  return t(`student.portfolio.category.${category}`, category);
}

function emptyPortfolioDefaults(): PortfolioFormValues {
  return {
    title: "",
    description: "",
    category: "project",
    file_url: "",
    achievement_date: "",
  };
}

function portfolioDefaults(item?: StudentPortfolioItem): PortfolioFormValues {
  if (!item) {
    return emptyPortfolioDefaults();
  }

  return {
    title: item.title,
    description: item.description ?? "",
    category: item.category,
    file_url: getSafeStudentPortfolioFileUrl(item.file_url) ?? "",
    achievement_date: item.achievement_date ?? "",
  };
}

function toCreatePayload(values: PortfolioFormValues): StudentPortfolioCreatePayload {
  const payload: StudentPortfolioCreatePayload = {
    title: values.title.trim(),
    category: values.category,
  };
  const description = values.description?.trim();
  const fileUrl = values.file_url?.trim();
  const achievementDate = values.achievement_date?.trim();

  if (description) {
    payload.description = description;
  }
  if (fileUrl) {
    const safeFileUrl = getSafeStudentPortfolioFileUrl(fileUrl);
    if (safeFileUrl) {
      payload.file_url = safeFileUrl;
    }
  }
  if (achievementDate) {
    payload.achievement_date = achievementDate;
  }

  return payload;
}

function toUpdatePayload(values: PortfolioFormValues): StudentPortfolioUpdatePayload {
  const payload: StudentPortfolioUpdatePayload = {
    title: values.title.trim(),
    category: values.category,
  };
  const description = values.description?.trim() ?? "";
  const fileUrl = values.file_url?.trim() ?? "";
  const achievementDate = values.achievement_date?.trim() ?? "";

  payload.description = description ? description : null;
  payload.file_url = fileUrl
    ? getSafeStudentPortfolioFileUrl(fileUrl)
    : null;
  payload.achievement_date = achievementDate ? achievementDate : null;

  return payload;
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{message}</p>;
}

interface PortfolioFormProps {
  item?: StudentPortfolioItem;
  onCancel?: () => void;
  onSaved?: () => void;
  submitLabel: string;
}

function PortfolioForm({
  item,
  onCancel,
  onSaved,
  submitLabel,
}: PortfolioFormProps) {
  const { t } = useTranslation();
  const addItem = useAddPortfolioItem();
  const updateItem = useUpdatePortfolioItem();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PortfolioFormValues>({
    resolver: zodResolver(portfolioFormSchema),
    defaultValues: portfolioDefaults(item),
  });

  useEffect(() => {
    reset(portfolioDefaults(item));
  }, [item, reset]);

  const isSaving = addItem.isPending || updateItem.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (item) {
        await updateItem.mutateAsync({
          id: item.id,
          ...toUpdatePayload(values),
        });
        toast.success(t("student.portfolio.updated", "Portfolio item updated"));
      } else {
        await addItem.mutateAsync(toCreatePayload(values));
        toast.success(t("student.portfolio.saved", "Portfolio item saved"));
        reset(emptyPortfolioDefaults());
      }
      onSaved?.();
    } catch {
      toast.error(
        t("student.portfolio.save_failed", "Could not save portfolio item"),
      );
    }
  });

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600">
          {t("student.portfolio.form.title", "Title")}
        </label>
        <input
          {...register("title")}
          placeholder={t(
            "student.portfolio.form.title_placeholder",
            "Science fair project",
          )}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
        />
        <FieldError message={errors.title?.message} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600">
          {t("student.portfolio.form.category", "Category")}
        </label>
        <select
          {...register("category")}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
        >
          {studentPortfolioCategories.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category, t)}
            </option>
          ))}
        </select>
        <FieldError message={errors.category?.message} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600">
          {t("student.portfolio.form.description", "Description")}
        </label>
        <textarea
          {...register("description")}
          rows={3}
          placeholder={t(
            "student.portfolio.form.description_placeholder",
            "Describe this work",
          )}
          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
        />
        <FieldError message={errors.description?.message} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600">
          {t("student.portfolio.form.file_url", "File or link URL")}
        </label>
        <input
          {...register("file_url")}
          placeholder={t(
            "student.portfolio.form.file_url_placeholder",
            "https://example.com/project",
          )}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
        />
        <FieldError message={errors.file_url?.message} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600">
          {t("student.portfolio.form.achievement_date", "Achievement date")}
        </label>
        <input
          type="date"
          {...register("achievement_date")}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
        />
        <FieldError message={errors.achievement_date?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700"
          >
            {t("common.cancel", "Cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-60"
        >
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSaving ? t("common.saving", "Saving") : submitLabel}
        </button>
      </div>
    </form>
  );
}

function AddItemModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">
            {t("student.portfolio.add_item", "Add portfolio item")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <PortfolioForm
          onCancel={onClose}
          onSaved={onClose}
          submitLabel={t("student.portfolio.add_item", "Add portfolio item")}
        />
      </div>
    </div>
  );
}

function EditItemModal({
  item,
  onClose,
}: {
  item: StudentPortfolioItem;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">
            {t("student.portfolio.edit_item", "Edit portfolio item")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <PortfolioForm
          item={item}
          onCancel={onClose}
          onSaved={onClose}
          submitLabel={t("common.save", "Save")}
        />
      </div>
    </div>
  );
}

function PortfolioCard({
  item,
  onEdit,
  onDelete,
  deleting,
}: {
  item: StudentPortfolioItem;
  onEdit: (item: StudentPortfolioItem) => void;
  onDelete: (item: StudentPortfolioItem) => void;
  deleting: boolean;
}) {
  const { t } = useTranslation();
  const dateLabel = formatDate(item.achievement_date);
  const safeFileUrl = getSafeStudentPortfolioFileUrl(item.file_url);

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            categoryColors[item.category] ?? categoryColors.other
          }`}
        >
          {categoryLabel(item.category, t)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(item)}
            disabled={deleting}
            aria-label={t("student.portfolio.edit_item", "Edit item")}
            className="rounded-lg p-1 text-gray-300 transition-colors hover:bg-sky-50 hover:text-sky-500 disabled:opacity-50"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            disabled={deleting}
            aria-label={t("student.portfolio.delete_item", "Delete item")}
            className="rounded-lg p-1 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <h3 className="mt-3 text-sm font-semibold text-gray-800">
        {item.title}
      </h3>
      {item.description && (
        <p className="mt-1 line-clamp-3 text-xs leading-5 text-gray-500">
          {item.description}
        </p>
      )}
      {dateLabel && (
        <p className="mt-3 text-xs font-semibold text-sky-600">{dateLabel}</p>
      )}
      {safeFileUrl && (
        <a
          href={safeFileUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="student-portfolio-file-link"
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
        >
          {t("student.portfolio.view_file", "View file")}
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

function PortfolioSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-gray-100 bg-white p-4"
        >
          <div className="h-5 w-20 animate-pulse rounded-full bg-gray-100" />
          <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-gray-100" />
          <div className="mt-2 h-3 w-full animate-pulse rounded bg-gray-100" />
          <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

function MyWorkView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    data: items = [],
    isLoading,
    isError,
    refetch,
  } = usePortfolioItems();
  const deleteItem = useDeletePortfolioItem();
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<StudentPortfolioItem | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<StudentPortfolioItem | null>(
    null,
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteItem.mutateAsync(deleteTarget.id);
      toast.success(t("student.portfolio.deleted", "Portfolio item removed"));
      setDeleteTarget(null);
    } catch {
      toast.error(
        t(
          "student.portfolio.delete_failed",
          "Could not remove portfolio item",
        ),
      );
    }
  };

  const header = (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Briefcase className="h-5 w-5 text-sky-500" />
        <div>
          <h2 className="font-semibold text-gray-800">
            {t("student.portfolio.title", "My portfolio")}
          </h2>
          <p className="text-xs text-gray-400">
            {t("student.portfolio.item_count", "{{count}} item(s)", {
              count: items.length,
            })}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-600"
      >
        <Plus className="h-4 w-4" />
        {t("student.portfolio.add", "Add item")}
      </button>
    </div>
  );

  return (
    <div className="p-4">
      {header}

      {isLoading ? (
        <PortfolioSkeleton />
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-12 text-center">
          <Briefcase className="h-10 w-10 text-red-300" />
          <div>
            <p className="text-sm font-semibold text-red-800">
              {t(
                "student.portfolio.load_failed",
                "Could not load your portfolio",
              )}
            </p>
            <p className="mt-1 text-xs text-red-600">
              {t(
                "student.portfolio.load_failed_hint",
                "Try again when the connection is available.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
          <Briefcase className="h-10 w-10 text-sky-200" />
          <div>
            <p className="text-sm font-semibold text-gray-600">
              {t("student.portfolio.empty_title", "Your portfolio is empty")}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {t(
                "student.portfolio.empty_hint",
                "Add work, certificates, artwork, or projects you want to keep.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/s/portfolio/add")}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
          >
            <Plus className="h-4 w-4" />
            {t("student.portfolio.add_first", "Add first item")}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <PortfolioCard
              key={item.id}
              item={item}
              onEdit={setEditTarget}
              onDelete={setDeleteTarget}
              deleting={deleteItem.isPending && deleteTarget?.id === item.id}
            />
          ))}
        </div>
      )}

      {showModal && <AddItemModal onClose={() => setShowModal(false)} />}
      {editTarget ? (
        <EditItemModal item={editTarget} onClose={() => setEditTarget(null)} />
      ) : null}
      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.portfolio.confirm_delete_title", "Delete item")}
        message={t(
          "student.portfolio.confirm_delete_message",
          "This portfolio item will be removed from your student portfolio.",
        )}
        confirmLabel={t("student.portfolio.confirm_delete", "Delete item")}
        loading={deleteItem.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function AddView() {
  const { t } = useTranslation();
  const [submitted, setSubmitted] = useState(false);

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-4 p-4 py-16">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
          <Briefcase className="h-7 w-7 text-green-600" />
        </div>
        <p className="font-semibold text-gray-800">
          {t("student.portfolio.added", "Portfolio item added")}
        </p>
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
        >
          {t("student.portfolio.add_another", "Add another")}
        </button>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center gap-2">
        <Plus className="h-5 w-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">
          {t("student.portfolio.add_item", "Add portfolio item")}
        </h2>
      </div>
      <div className="max-w-lg rounded-2xl border border-gray-100 bg-white p-6">
        <PortfolioForm
          onSaved={() => setSubmitted(true)}
          submitLabel={t("student.portfolio.add_to_portfolio", "Add to portfolio")}
        />
      </div>
    </div>
  );
}

export const studentPortfolioViewKeys = ["my-work", "add"] as const;
type StudentPortfolioViewKey = (typeof studentPortfolioViewKeys)[number];

const studentPortfolioViewKeySet: ReadonlySet<string> = new Set(
  studentPortfolioViewKeys,
);

function isStudentPortfolioViewKey(
  value: string,
): value is StudentPortfolioViewKey {
  return studentPortfolioViewKeySet.has(value);
}

export default function StudentPortfolio() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = useMemo(
    () => location.pathname.split("/").pop() ?? "",
    [location.pathname],
  );
  const activeView = isStudentPortfolioViewKey(slug) ? slug : null;

  useEffect(() => {
    if (!isStudentPortfolioViewKey(slug)) {
      navigate("/s/portfolio/my-work", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {activeView === "add" ? (
        <AddView />
      ) : activeView === "my-work" ? (
        <MyWorkView />
      ) : null}
    </motion.div>
  );
}
