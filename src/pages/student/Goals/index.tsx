import { zodResolver } from "@hookform/resolvers/zod";
import {
  BarChart2,
  CalendarDays,
  Flag,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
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
  useCreateStudentGoal,
  useDeleteStudentGoal,
  useStudentGoals,
  useUpdateStudentGoal,
} from "../../../hooks/student/useStudentGoals";
import type {
  StudentGoal,
  StudentGoalCreatePayload,
  StudentGoalStatus,
  StudentGoalUpdatePayload,
} from "../../../hooks/student/useStudentGoals";
import {
  studentGoalDescriptionMaxLength,
  studentGoalStatuses,
  studentGoalTitleMaxLength,
} from "../../../../shared/student-goals";

const optionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const optionalDateSchema = z.preprocess(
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
);

const goalFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(studentGoalTitleMaxLength),
  description: optionalTextSchema(studentGoalDescriptionMaxLength),
  target_date: optionalDateSchema,
});

type GoalFormValues = z.infer<typeof goalFormSchema>;

function emptyGoalDefaults(): GoalFormValues {
  return {
    title: "",
    description: "",
    target_date: "",
  };
}

function goalDefaults(goal: StudentGoal): GoalFormValues {
  return {
    title: goal.title,
    description: goal.description ?? "",
    target_date: goal.target_date ?? "",
  };
}

function toGoalPayload(values: GoalFormValues): StudentGoalCreatePayload {
  const payload: StudentGoalCreatePayload = {
    title: values.title.trim(),
  };
  const description = values.description?.trim();
  const targetDate = values.target_date?.trim();

  if (description) {
    payload.description = description;
  }
  if (targetDate) {
    payload.target_date = targetDate;
  }

  return payload;
}

function toGoalUpdatePayload(values: GoalFormValues): StudentGoalUpdatePayload {
  const payload: StudentGoalUpdatePayload = {
    title: values.title.trim(),
  };
  const description = values.description?.trim() ?? "";
  const targetDate = values.target_date?.trim() ?? "";

  payload.description = description ? description : null;
  payload.target_date = targetDate ? targetDate : null;

  return payload;
}

function statusLabel(
  status: StudentGoalStatus,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<StudentGoalStatus, string> = {
    active: t("student.goals.status.active", "Active"),
    completed: t("student.goals.status.completed", "Completed"),
    paused: t("student.goals.status.paused", "Paused"),
  };
  return labels[status];
}

function statusClass(status: StudentGoalStatus) {
  switch (status) {
    case "active":
      return "bg-sky-100 text-sky-700";
    case "completed":
      return "bg-green-100 text-green-700";
    case "paused":
      return "bg-gray-100 text-gray-600";
  }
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

function NewGoalModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const createGoal = useCreateStudentGoal();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: emptyGoalDefaults(),
  });
  const isSaving = createGoal.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createGoal.mutateAsync(toGoalPayload(values));
      toast.success(t("student.goals.created", "Goal created"));
      reset(emptyGoalDefaults());
      onClose();
    } catch {
      toast.error(t("student.goals.create_failed", "Could not create goal"));
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">
            {t("student.goals.new_goal", "New goal")}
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

        <form className="flex flex-col gap-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.goals.form.title", "Title")}
            </label>
            <input
              {...register("title")}
              placeholder={t(
                "student.goals.form.title_placeholder",
                "Improve math score, finish reading plan",
              )}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.title?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.goals.form.description", "Description")}
            </label>
            <textarea
              {...register("description")}
              placeholder={t(
                "student.goals.form.description_placeholder",
                "Describe what success looks like",
              )}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.goals.form.target_date", "Target date")}
            </label>
            <input
              type="date"
              {...register("target_date")}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.target_date?.message} />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700 disabled:opacity-60"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving
                ? t("common.saving", "Saving")
                : t("student.goals.create", "Create")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditGoalModal({
  goal,
  onClose,
}: {
  goal: StudentGoal;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const updateGoal = useUpdateStudentGoal();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: goalDefaults(goal),
  });
  const isSaving = updateGoal.isPending || isSubmitting;

  useEffect(() => {
    reset(goalDefaults(goal));
  }, [goal, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateGoal.mutateAsync({
        id: goal.id,
        ...toGoalUpdatePayload(values),
      });
      toast.success(t("student.goals.updated", "Goal updated"));
      onClose();
    } catch {
      toast.error(t("student.goals.update_failed", "Could not update goal"));
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">
            {t("student.goals.edit_goal", "Edit goal")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label={t("common.close", "Close")}
            className="text-gray-400 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form className="flex flex-col gap-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.goals.form.title", "Title")}
            </label>
            <input
              {...register("title")}
              placeholder={t(
                "student.goals.form.title_placeholder",
                "Improve math score, finish reading plan",
              )}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.title?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.goals.form.description", "Description")}
            </label>
            <textarea
              {...register("description")}
              placeholder={t(
                "student.goals.form.description_placeholder",
                "Describe what success looks like",
              )}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.goals.form.target_date", "Target date")}
            </label>
            <input
              type="date"
              {...register("target_date")}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.target_date?.message} />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700 disabled:opacity-60"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSaving ? t("common.saving", "Saving") : t("common.save", "Save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function GoalCard({
  goal,
  onEdit,
  onDelete,
}: {
  goal: StudentGoal;
  onEdit: (goal: StudentGoal) => void;
  onDelete: (goal: StudentGoal) => void;
}) {
  const { t } = useTranslation();
  const updateGoal = useUpdateStudentGoal();
  const [editing, setEditing] = useState(false);
  const [progress, setProgress] = useState(goal.progress);
  const dueDate = formatDate(goal.target_date);

  useEffect(() => {
    setProgress(goal.progress);
  }, [goal.progress]);

  const handleProgressSave = async () => {
    try {
      await updateGoal.mutateAsync({ id: goal.id, progress });
      toast.success(t("student.goals.progress_updated", "Progress updated"));
      setEditing(false);
    } catch {
      toast.error(t("student.goals.update_failed", "Could not update goal"));
    }
  };

  const handleStatusChange = async (status: StudentGoalStatus) => {
    try {
      await updateGoal.mutateAsync({ id: goal.id, status });
      toast.success(t("student.goals.status_updated", "Status updated"));
    } catch {
      toast.error(t("student.goals.update_failed", "Could not update goal"));
    }
  };

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 transition-shadow hover:shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-gray-800">{goal.title}</h3>
          {goal.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
              {goal.description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClass(
              goal.status,
            )}`}
          >
            {statusLabel(goal.status, t)}
          </span>
          <button
            type="button"
            onClick={() => onEdit(goal)}
            aria-label={t("student.goals.edit_goal", "Edit goal")}
            className="rounded-lg p-1 text-gray-300 transition-colors hover:bg-sky-50 hover:text-sky-500"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(goal)}
            aria-label={t("student.goals.delete_goal", "Delete goal")}
            className="rounded-lg p-1 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-gray-500">
            {t("student.goals.progress", "Progress")}
          </span>
          <button
            type="button"
            onClick={() => setEditing((value) => !value)}
            className="text-xs font-semibold text-sky-500 hover:text-sky-700"
          >
            {editing ? t("common.cancel", "Cancel") : t("common.edit", "Edit")}
          </button>
        </div>
        {editing ? (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(event) => setProgress(Number(event.target.value))}
              className="h-2 flex-1 accent-sky-500"
              aria-label={t("student.goals.progress", "Progress")}
            />
            <span className="w-9 text-xs font-bold text-sky-600">
              {progress}%
            </span>
            <button
              type="button"
              onClick={() => void handleProgressSave()}
              disabled={updateGoal.isPending}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2 py-1 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
            >
              {updateGoal.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Save className="h-3 w-3" />
              )}
              {t("common.save", "Save")}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-sky-500 transition-all duration-300"
                style={{ width: `${goal.progress}%` }}
              />
            </div>
            <span className="w-9 text-xs font-bold text-sky-600">
              {goal.progress}%
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {studentGoalStatuses
          .filter((status) => status !== goal.status)
          .map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => void handleStatusChange(status)}
              disabled={updateGoal.isPending}
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold opacity-70 transition-opacity hover:opacity-100 disabled:opacity-50 ${statusClass(
                status,
              )}`}
            >
              {t("student.goals.mark_status", "Mark {{status}}", {
                status: statusLabel(status, t),
              })}
            </button>
          ))}
        {dueDate && (
          <span className="ms-auto inline-flex items-center gap-1 text-[11px] text-gray-400">
            <CalendarDays className="h-3 w-3" />
            {t("student.goals.due", "Due {{date}}", { date: dueDate })}
          </span>
        )}
      </div>
    </div>
  );
}

function GoalsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-gray-100 bg-white p-4"
        >
          <div className="h-4 w-2/3 animate-pulse rounded bg-gray-100" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-gray-100" />
          <div className="mt-4 h-2 w-full animate-pulse rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

function MyGoalsView() {
  const { t } = useTranslation();
  const {
    data: goals = [],
    isLoading,
    isError,
    refetch,
  } = useStudentGoals();
  const deleteGoal = useDeleteStudentGoal();
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<StudentGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentGoal | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteGoal.mutateAsync(deleteTarget.id);
      toast.success(t("student.goals.deleted", "Goal deleted"));
      setDeleteTarget(null);
    } catch {
      toast.error(t("student.goals.delete_failed", "Could not delete goal"));
    }
  };

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flag className="h-5 w-5 text-sky-500" />
          <div>
            <h2 className="font-semibold text-gray-800">
              {t("student.goals.title", "My goals")}
            </h2>
            <p className="text-xs text-gray-400">
              {t("student.goals.count", "{{count}} goal(s)", {
                count: goals.length,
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
          {t("student.goals.new_goal", "New goal")}
        </button>
      </div>

      {isLoading ? (
        <GoalsSkeleton />
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-14 text-center">
          <Flag className="h-10 w-10 text-red-300" />
          <p className="text-sm font-semibold text-red-800">
            {t("student.goals.load_failed", "Could not load goals")}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
          <Flag className="h-10 w-10 text-sky-200" />
          <div>
            <p className="text-sm font-semibold text-gray-600">
              {t("student.goals.empty_title", "No goals yet")}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {t(
                "student.goals.empty_hint",
                "Set a goal and start tracking progress.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
          >
            <Plus className="h-4 w-4" />
            {t("student.goals.create_first", "Create first goal")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={setEditTarget}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {showModal && <NewGoalModal onClose={() => setShowModal(false)} />}
      {editTarget ? (
        <EditGoalModal
          goal={editTarget}
          onClose={() => setEditTarget(null)}
        />
      ) : null}
      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.goals.confirm_delete_title", "Delete goal")}
        message={t(
          "student.goals.confirm_delete_message",
          "This goal and its progress will be removed.",
        )}
        confirmLabel={t("student.goals.confirm_delete", "Delete goal")}
        loading={deleteGoal.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function ProgressView() {
  const { t } = useTranslation();
  const {
    data: goals = [],
    isLoading,
    isError,
    refetch,
  } = useStudentGoals();

  const byStatus = useMemo(
    () =>
      studentGoalStatuses.reduce(
        (acc, status) => ({
          ...acc,
          [status]: goals.filter((goal) => goal.status === status).length,
        }),
        { active: 0, completed: 0, paused: 0 } as Record<
          StudentGoalStatus,
          number
        >,
      ),
    [goals],
  );

  const avgProgress =
    goals.length > 0
      ? Math.round(
          goals.reduce((acc, goal) => acc + goal.progress, 0) / goals.length,
        )
      : 0;

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center gap-2">
        <BarChart2 className="h-5 w-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">
          {t("student.goals.progress_overview", "Goals progress overview")}
        </h2>
      </div>

      {isLoading ? (
        <GoalsSkeleton />
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-14 text-center">
          <BarChart2 className="h-10 w-10 text-red-300" />
          <p className="text-sm font-semibold text-red-800">
            {t("student.goals.load_failed", "Could not load goals")}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              {
                label: t("student.goals.summary.total", "Total"),
                value: goals.length,
                color: "text-gray-800",
                bg: "bg-white",
              },
              {
                label: t("student.goals.summary.active", "Active"),
                value: byStatus.active,
                color: "text-sky-700",
                bg: "bg-sky-50",
              },
              {
                label: t("student.goals.summary.completed", "Completed"),
                value: byStatus.completed,
                color: "text-green-700",
                bg: "bg-green-50",
              },
              {
                label: t("student.goals.summary.avg_progress", "Average"),
                value: `${avgProgress}%`,
                color: "text-purple-700",
                bg: "bg-purple-50",
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`${item.bg} rounded-2xl border border-gray-100 p-4 text-center`}
              >
                <p className={`text-xl font-bold ${item.color}`}>
                  {item.value}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
            <div className="border-b border-gray-50 px-5 py-3">
              <p className="text-sm font-semibold text-gray-700">
                {t("student.goals.all_goals", "All goals")}
              </p>
            </div>
            {goals.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <Flag className="mx-auto mb-3 h-10 w-10 text-sky-200" />
                <p className="text-sm font-semibold text-gray-600">
                  {t("student.goals.empty_title", "No goals yet")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {goals.map((goal) => (
                  <li key={goal.id} className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-gray-800">
                            {goal.title}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(
                              goal.status,
                            )}`}
                          >
                            {statusLabel(goal.status, t)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                            <div
                              className="h-full rounded-full bg-sky-500"
                              style={{ width: `${goal.progress}%` }}
                            />
                          </div>
                          <span className="w-9 text-xs font-bold text-sky-600">
                            {goal.progress}%
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export const studentGoalsViewKeys = ["my-goals", "progress"] as const;
type StudentGoalsViewKey = (typeof studentGoalsViewKeys)[number];

const studentGoalsViewKeySet: ReadonlySet<string> = new Set(
  studentGoalsViewKeys,
);

function isStudentGoalsViewKey(value: string): value is StudentGoalsViewKey {
  return studentGoalsViewKeySet.has(value);
}

export default function StudentGoals() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const activeView = isStudentGoalsViewKey(slug) ? slug : null;

  useEffect(() => {
    if (!isStudentGoalsViewKey(slug)) {
      navigate("/s/goals/my-goals", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {activeView === "progress" ? (
        <ProgressView />
      ) : activeView === "my-goals" ? (
        <MyGoalsView />
      ) : null}
    </motion.div>
  );
}
