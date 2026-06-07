import { zodResolver } from "@hookform/resolvers/zod";
import {
  Compass,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCreateStudentCareerGoal,
  useDeleteStudentCareerGoal,
  useStudentCareerGoals,
  useUpdateStudentCareerGoal,
} from "../../../hooks/student/useStudentCareer";
import type {
  StudentCareerGoal,
  StudentCareerGoalCreatePayload,
  StudentCareerStatus,
  StudentCareerGoalUpdatePayload,
} from "../../../hooks/student/useStudentCareer";
import {
  studentCareerDescriptionMaxLength,
  studentCareerMaxSteps,
  studentCareerStatuses,
  studentCareerStepMaxLength,
  studentCareerTargetYearMax,
  studentCareerTargetYearMin,
  studentCareerTitleMaxLength,
} from "../../../../shared/student-career";

const careerFormSchema = z
  .object({
    career_title: z
      .string()
      .trim()
      .min(1, "Career title is required")
      .max(studentCareerTitleMaxLength),
    description: z.string().max(studentCareerDescriptionMaxLength),
    steps_text: z.string(),
    target_year: z.string(),
    status: z.enum(studentCareerStatuses),
  })
  .superRefine((values, context) => {
    const targetYear = values.target_year.trim();
    if (targetYear.length > 0) {
      const parsed = Number(targetYear);
      if (
        !/^\d{4}$/.test(targetYear) ||
        !Number.isInteger(parsed) ||
        parsed < studentCareerTargetYearMin ||
        parsed > studentCareerTargetYearMax
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["target_year"],
          message: `Enter a year from ${studentCareerTargetYearMin} to ${studentCareerTargetYearMax}`,
        });
      }
    }

    const steps = stepsTextToSteps(values.steps_text);
    if (steps.length > studentCareerMaxSteps) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["steps_text"],
        message: `Add ${studentCareerMaxSteps} steps or fewer`,
      });
    }

    for (const step of steps) {
      if (step.length > studentCareerStepMaxLength) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["steps_text"],
          message: `Each step must be ${studentCareerStepMaxLength} characters or fewer`,
        });
        break;
      }
    }
  });

type CareerFormValues = z.infer<typeof careerFormSchema>;

type CareerModalState =
  | { mode: "create" }
  | { mode: "edit"; goal: StudentCareerGoal }
  | null;

const statusStyles: Record<
  StudentCareerStatus,
  {
    badge: string;
    panel: string;
    accent: string;
    icon: string;
  }
> = {
  exploring: {
    badge: "bg-purple-100 text-purple-700",
    panel: "from-purple-50",
    accent: "bg-purple-500",
    icon: "text-purple-500",
  },
  planning: {
    badge: "bg-amber-100 text-amber-700",
    panel: "from-amber-50",
    accent: "bg-amber-500",
    icon: "text-amber-500",
  },
  active: {
    badge: "bg-emerald-100 text-emerald-700",
    panel: "from-emerald-50",
    accent: "bg-emerald-500",
    icon: "text-emerald-500",
  },
};

function careerStatusLabel(status: StudentCareerStatus, t: TFunction) {
  const labels: Record<StudentCareerStatus, string> = {
    exploring: t("student.career.status.exploring", "Exploring"),
    planning: t("student.career.status.planning", "Planning"),
    active: t("student.career.status.active", "Active"),
  };
  return labels[status];
}

function stepsTextToSteps(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((step) => step.trim())
    .filter((step) => step.length > 0);
}

function parseTargetYear(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return Number(trimmed);
}

function emptyCareerDefaults(): CareerFormValues {
  return {
    career_title: "",
    description: "",
    steps_text: "",
    target_year: "",
    status: "exploring",
  };
}

function goalToDefaults(goal: StudentCareerGoal): CareerFormValues {
  return {
    career_title: goal.career_title,
    description: goal.description ?? "",
    steps_text: goal.steps.join("\n"),
    target_year: goal.target_year ? String(goal.target_year) : "",
    status: goal.status,
  };
}

function toCreatePayload(
  values: CareerFormValues,
): StudentCareerGoalCreatePayload {
  const payload: StudentCareerGoalCreatePayload = {
    career_title: values.career_title.trim(),
    status: values.status,
  };
  const description = values.description.trim();
  const steps = stepsTextToSteps(values.steps_text);
  const targetYear = parseTargetYear(values.target_year);

  if (description) {
    payload.description = description;
  }
  if (steps.length > 0) {
    payload.steps = steps;
  }
  if (targetYear !== null) {
    payload.target_year = targetYear;
  }

  return payload;
}

function toUpdatePayload(
  values: CareerFormValues,
): StudentCareerGoalUpdatePayload {
  const steps = stepsTextToSteps(values.steps_text);
  return {
    career_title: values.career_title.trim(),
    description: values.description.trim() || null,
    steps: steps.length > 0 ? steps : null,
    target_year: parseTargetYear(values.target_year),
    status: values.status,
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-red-600">{message}</p>;
}

type CareerGoalModalProps =
  | { mode: "create"; onClose: () => void }
  | { mode: "edit"; goal: StudentCareerGoal; onClose: () => void };

function CareerGoalModal(props: CareerGoalModalProps) {
  const { t } = useTranslation();
  const createGoal = useCreateStudentCareerGoal();
  const updateGoal = useUpdateStudentCareerGoal();
  const isEdit = props.mode === "edit";
  const goal = isEdit ? props.goal : null;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CareerFormValues>({
    resolver: zodResolver(careerFormSchema),
    defaultValues: goal ? goalToDefaults(goal) : emptyCareerDefaults(),
  });
  const isSaving = createGoal.isPending || updateGoal.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (goal) {
        await updateGoal.mutateAsync({
          id: goal.id,
          ...toUpdatePayload(values),
        });
        toast.success(t("student.career.updated", "Career goal updated"));
      } else {
        await createGoal.mutateAsync(toCreatePayload(values));
        toast.success(t("student.career.created", "Career goal added"));
      }
      props.onClose();
    } catch {
      toast.error(
        goal
          ? t("student.career.update_failed", "Could not update career goal")
          : t("student.career.create_failed", "Could not add career goal"),
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-gray-800">
            {goal
              ? t("student.career.edit_goal", "Edit career goal")
              : t("student.career.new_goal", "New career goal")}
          </h3>
          <button
            type="button"
            onClick={props.onClose}
            disabled={isSaving}
            aria-label={t("common.close", "Close")}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-50 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form className="flex flex-col gap-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.career.form.title", "Career title")}
            </label>
            <input
              {...register("career_title")}
              placeholder={t(
                "student.career.form.title_placeholder",
                "Software engineer, nurse, architect",
              )}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <FieldError message={errors.career_title?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.career.form.description", "Plan notes")}
            </label>
            <textarea
              {...register("description")}
              placeholder={t(
                "student.career.form.description_placeholder",
                "Why does this path fit you?",
              )}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.career.form.steps", "Steps")}
            </label>
            <textarea
              {...register("steps_text")}
              placeholder={t(
                "student.career.form.steps_placeholder",
                "One step per line",
              )}
              rows={4}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <FieldError message={errors.steps_text?.message} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                {t("student.career.form.target_year", "Target year")}
              </label>
              <input
                {...register("target_year")}
                inputMode="numeric"
                placeholder={String(new Date().getFullYear() + 4)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <FieldError message={errors.target_year?.message} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                {t("student.career.form.status", "Status")}
              </label>
              <select
                {...register("status")}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                {studentCareerStatuses.map((status) => (
                  <option key={status} value={status}>
                    {careerStatusLabel(status, t)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={props.onClose}
              disabled={isSaving}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700 disabled:opacity-60"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving
                ? t("common.saving", "Saving")
                : goal
                  ? t("common.save", "Save")
                  : t("student.career.create", "Create")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CareerSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-gray-100 bg-white p-5"
        >
          <div className="h-3 w-20 animate-pulse rounded bg-gray-100" />
          <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-gray-100" />
          <div className="mt-2 h-3 w-full animate-pulse rounded bg-gray-100" />
          <div className="mt-5 h-2 w-1/2 animate-pulse rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

function ErrorState({
  title,
  onRetry,
}: {
  title: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-14 text-center">
      <Compass className="h-10 w-10 text-red-300" />
      <p className="text-sm font-semibold text-red-800">{title}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
      >
        <RefreshCw className="h-4 w-4" />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function CareerGoalCard({
  goal,
  onEdit,
  onDelete,
}: {
  goal: StudentCareerGoal;
  onEdit: (goal: StudentCareerGoal) => void;
  onDelete: (goal: StudentCareerGoal) => void;
}) {
  const { t } = useTranslation();
  const styles = statusStyles[goal.status];

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-gray-100 bg-linear-to-br ${styles.panel} to-white transition-shadow hover:shadow-md`}
    >
      <div className={`h-1 ${styles.accent}`} />
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles.badge}`}
          >
            {careerStatusLabel(goal.status, t)}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(goal)}
              aria-label={t("student.career.edit_goal", "Edit career goal")}
              className="rounded-lg p-1 text-gray-300 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
            >
              <Edit3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(goal)}
              aria-label={t("student.career.delete_goal", "Delete career goal")}
              className="rounded-lg p-1 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h3 className="text-sm font-bold text-gray-800">
          {goal.career_title}
        </h3>
        {goal.target_year && (
          <p className="mt-0.5 text-xs font-semibold text-sky-600">
            {t("student.career.target_year", "Target: {{year}}", {
              year: goal.target_year,
            })}
          </p>
        )}
        {goal.description && (
          <p className="mt-2 line-clamp-3 text-xs text-gray-500">
            {goal.description}
          </p>
        )}

        {goal.steps.length > 0 && (
          <div className="mt-4">
            <p className="mb-1 text-xs font-semibold text-gray-600">
              {t("student.career.steps", "Steps")}
            </p>
            <ol className="flex flex-col gap-1">
              {goal.steps.slice(0, 4).map((step, index) => (
                <li
                  key={`${goal.id}-${index}`}
                  className="flex items-start gap-1.5 text-xs text-gray-500"
                >
                  <span className="shrink-0 font-bold text-sky-500">
                    {index + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
              {goal.steps.length > 4 && (
                <li className="text-xs text-gray-400">
                  {t("student.career.more_steps", "+{{count}} more", {
                    count: goal.steps.length - 4,
                  })}
                </li>
              )}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function ExploreView({
  onCreate,
  onEdit,
}: {
  onCreate: () => void;
  onEdit: (goal: StudentCareerGoal) => void;
}) {
  const { t } = useTranslation();
  const {
    data: goals = [],
    isLoading,
    isError,
    refetch,
  } = useStudentCareerGoals();
  const deleteGoal = useDeleteStudentCareerGoal();
  const [deleteTarget, setDeleteTarget] = useState<StudentCareerGoal | null>(
    null,
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteGoal.mutateAsync(deleteTarget.id);
      toast.success(t("student.career.deleted", "Career goal deleted"));
      setDeleteTarget(null);
    } catch {
      toast.error(t("student.career.delete_failed", "Could not delete goal"));
    }
  };

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
            <Compass className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              {t("student.career.title", "Career goals")}
            </h2>
            <p className="text-xs text-gray-400">
              {t("student.career.count", "{{count}} goal(s) tracked", {
                count: goals.length,
              })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {t("student.career.add_goal", "Add goal")}
        </button>
      </div>

      {isLoading ? (
        <CareerSkeleton />
      ) : isError ? (
        <ErrorState
          title={t("student.career.load_failed", "Could not load career goals")}
          onRetry={() => void refetch()}
        />
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50">
            <Compass className="h-7 w-7 text-indigo-300" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-600">
              {t("student.career.empty_title", "No career goals yet")}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {t(
                "student.career.empty_hint",
                "Add a career path and track the steps you want to take.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("student.career.create_first", "Create first goal")}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <CareerGoalCard
              key={goal.id}
              goal={goal}
              onEdit={onEdit}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.career.confirm_delete_title", "Delete career goal")}
        message={t(
          "student.career.confirm_delete_message",
          "This career goal and its steps will be removed.",
        )}
        confirmLabel={t("student.career.confirm_delete", "Delete goal")}
        loading={deleteGoal.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function TrackerView({ onCreate }: { onCreate: () => void }) {
  const { t } = useTranslation();
  const {
    data: goals = [],
    isLoading,
    isError,
    refetch,
  } = useStudentCareerGoals();
  const updateGoal = useUpdateStudentCareerGoal();
  const columns: StudentCareerStatus[] = [
    "exploring",
    "planning",
    "active",
  ];

  const handleStatusChange = async (
    goal: StudentCareerGoal,
    status: StudentCareerStatus,
  ) => {
    try {
      await updateGoal.mutateAsync({ id: goal.id, status });
      toast.success(t("student.career.status_updated", "Status updated"));
    } catch {
      toast.error(t("student.career.update_failed", "Could not update goal"));
    }
  };

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 shadow-sm">
            <TrendingUp className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              {t("student.career.tracker_title", "Career tracker")}
            </h2>
            <p className="text-xs text-gray-400">
              {t(
                "student.career.tracker_hint",
                "Move goals between exploration, planning, and active work.",
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-600"
        >
          <Plus className="h-4 w-4" />
          {t("student.career.add_goal", "Add goal")}
        </button>
      </div>

      {isLoading ? (
        <CareerSkeleton />
      ) : isError ? (
        <ErrorState
          title={t("student.career.load_failed", "Could not load career goals")}
          onRetry={() => void refetch()}
        />
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
          <TrendingUp className="h-10 w-10 text-sky-200" />
          <div>
            <p className="text-sm font-semibold text-gray-600">
              {t("student.career.tracker_empty", "No goals to track yet")}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {t(
                "student.career.tracker_empty_hint",
                "Create a goal before moving it through stages.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
          >
            <Plus className="h-4 w-4" />
            {t("student.career.create_first", "Create first goal")}
          </button>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {columns.map((column) => {
            const styles = statusStyles[column];
            const columnGoals = goals.filter((goal) => goal.status === column);
            return (
              <section
                key={column}
                className={`rounded-2xl border border-gray-100 bg-linear-to-b ${styles.panel} to-gray-50/50 p-3`}
              >
                <div
                  className={`mb-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${styles.badge}`}
                >
                  {careerStatusLabel(column, t)}
                  <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                    {columnGoals.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {columnGoals.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 bg-white/50 py-5 text-center text-xs text-gray-400">
                      {t("student.career.empty_column", "Empty")}
                    </p>
                  ) : (
                    columnGoals.map((goal) => (
                      <article
                        key={goal.id}
                        className="rounded-xl border border-white bg-white p-3 shadow-xs"
                      >
                        <p className="text-sm font-semibold text-gray-800">
                          {goal.career_title}
                        </p>
                        {goal.target_year && (
                          <p className="mt-0.5 text-[11px] text-sky-500">
                            {t("student.career.target_year", "Target: {{year}}", {
                              year: goal.target_year,
                            })}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-1">
                          {columns
                            .filter((status) => status !== goal.status)
                            .map((status) => (
                              <button
                                key={status}
                                type="button"
                                onClick={() =>
                                  void handleStatusChange(goal, status)
                                }
                                disabled={updateGoal.isPending}
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold opacity-75 transition-opacity hover:opacity-100 disabled:opacity-50 ${statusStyles[status].badge}`}
                              >
                                {t(
                                  "student.career.move_to_status",
                                  "Move to {{status}}",
                                  {
                                    status: careerStatusLabel(status, t),
                                  },
                                )}
                              </button>
                            ))}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const studentCareerViewKeys = ["explore", "tracker"] as const;
type StudentCareerViewKey = (typeof studentCareerViewKeys)[number];

const studentCareerViewKeySet: ReadonlySet<string> = new Set(
  studentCareerViewKeys,
);

function isStudentCareerViewKey(value: string): value is StudentCareerViewKey {
  return studentCareerViewKeySet.has(value);
}

export default function StudentCareer() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const activeView = isStudentCareerViewKey(slug) ? slug : null;
  const [modal, setModal] = useState<CareerModalState>(null);

  useEffect(() => {
    if (!isStudentCareerViewKey(slug)) {
      navigate("/s/career/explore", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {activeView === "tracker" ? (
        <TrackerView onCreate={() => setModal({ mode: "create" })} />
      ) : activeView === "explore" ? (
        <ExploreView
          onCreate={() => setModal({ mode: "create" })}
          onEdit={(goal) => setModal({ mode: "edit", goal })}
        />
      ) : null}

      {modal?.mode === "create" && (
        <CareerGoalModal mode="create" onClose={() => setModal(null)} />
      )}
      {modal?.mode === "edit" && (
        <CareerGoalModal
          mode="edit"
          goal={modal.goal}
          onClose={() => setModal(null)}
        />
      )}
    </motion.div>
  );
}
