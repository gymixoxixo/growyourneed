import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarDays,
  CheckSquare,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type ComponentType, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCreateStudentCollaborationGroup,
  useCreateStudentCollaborationTask,
  useDeleteStudentCollaborationGroup,
  useDeleteStudentCollaborationTask,
  useJoinStudentCollaborationGroup,
  useStudentAvailableCollaborationGroups,
  useStudentCollaborationGroups,
  useStudentCollaborationTasks,
  useUpdateStudentCollaborationGroup,
  useUpdateStudentCollaborationTask,
  useUpdateStudentCollaborationTaskStatus,
} from "../../../hooks/student/useStudentCollaboration";
import type {
  StudentCollaborationGroup,
  StudentCollaborationGroupCreatePayload,
  StudentCollaborationGroupUpdatePayload,
  StudentCollaborationTask,
  StudentCollaborationTaskCreatePayload,
  StudentCollaborationTaskStatus,
  StudentCollaborationTaskUpdatePayload,
} from "../../../hooks/student/useStudentCollaboration";
import {
  studentCollaborationGroupDescriptionMaxLength,
  studentCollaborationGroupNameMaxLength,
  studentCollaborationTaskDescriptionMaxLength,
  studentCollaborationTaskStatuses,
  studentCollaborationTaskTitleMaxLength,
} from "../../../../shared/student-collaboration";

const groupFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Group name is required")
    .max(studentCollaborationGroupNameMaxLength),
  description: z.string().max(studentCollaborationGroupDescriptionMaxLength),
});

const taskFormBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(studentCollaborationTaskTitleMaxLength),
  description: z.string().max(studentCollaborationTaskDescriptionMaxLength),
  due_date: z.string(),
});

function refineTaskDueDate<
  TValues extends {
    due_date: string;
  },
>(values: TValues, context: z.RefinementCtx) {
  const dueDate = values.due_date.trim();
  if (dueDate && Number.isNaN(Date.parse(dueDate))) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["due_date"],
      message: "Enter a valid due date",
    });
  }
}

const taskFormSchema = taskFormBaseSchema.superRefine(refineTaskDueDate);

const editTaskFormSchema = taskFormBaseSchema
  .extend({
    status: z.enum(studentCollaborationTaskStatuses),
  })
  .superRefine(refineTaskDueDate);

type GroupFormValues = z.infer<typeof groupFormSchema>;
type TaskFormValues = z.infer<typeof taskFormSchema>;
type EditTaskFormValues = z.infer<typeof editTaskFormSchema>;

const taskStatusStyles: Record<
  StudentCollaborationTaskStatus,
  { badge: string; column: string }
> = {
  todo: {
    badge: "bg-gray-100 text-gray-600",
    column: "from-gray-50",
  },
  "in-progress": {
    badge: "bg-amber-100 text-amber-700",
    column: "from-amber-50",
  },
  done: {
    badge: "bg-green-100 text-green-700",
    column: "from-green-50",
  },
};

function taskStatusLabel(
  status: StudentCollaborationTaskStatus,
  t: TFunction,
) {
  const labels: Record<StudentCollaborationTaskStatus, string> = {
    todo: t("student.collaboration.status.todo", "To do"),
    "in-progress": t(
      "student.collaboration.status.in_progress",
      "In progress",
    ),
    done: t("student.collaboration.status.done", "Done"),
  };
  return labels[status];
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

function emptyGroupDefaults(): GroupFormValues {
  return {
    name: "",
    description: "",
  };
}

function groupDefaults(group: StudentCollaborationGroup): GroupFormValues {
  return {
    name: group.name,
    description: group.description ?? "",
  };
}

function emptyTaskDefaults(): TaskFormValues {
  return {
    title: "",
    description: "",
    due_date: "",
  };
}

function taskDateInputValue(value: string | null): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return trimmed;
  return date.toISOString().slice(0, 10);
}

function editTaskDefaults(
  task: StudentCollaborationTask,
): EditTaskFormValues {
  return {
    title: task.title,
    description: task.description ?? "",
    due_date: taskDateInputValue(task.due_date),
    status: task.status,
  };
}

function toGroupPayload(
  values: GroupFormValues,
): StudentCollaborationGroupCreatePayload {
  const payload: StudentCollaborationGroupCreatePayload = {
    name: values.name.trim(),
  };
  const description = values.description.trim();
  if (description) {
    payload.description = description;
  }
  return payload;
}

function toGroupUpdatePayload(
  values: GroupFormValues,
): StudentCollaborationGroupUpdatePayload {
  return {
    name: values.name.trim(),
    description: values.description.trim() || null,
  };
}

function toTaskPayload(
  values: TaskFormValues,
): StudentCollaborationTaskCreatePayload {
  const payload: StudentCollaborationTaskCreatePayload = {
    title: values.title.trim(),
  };
  const description = values.description.trim();
  const dueDate = values.due_date.trim();
  if (description) {
    payload.description = description;
  }
  if (dueDate) {
    payload.due_date = dueDate;
  }
  return payload;
}

function toTaskUpdatePayload(
  values: EditTaskFormValues,
): StudentCollaborationTaskUpdatePayload {
  return {
    title: values.title.trim(),
    description: values.description.trim() || null,
    due_date: values.due_date.trim() || null,
    status: values.status,
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-red-600">{message}</p>;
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
      <Users className="h-10 w-10 text-red-300" />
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

function GroupsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-gray-100 bg-white p-4"
        >
          <div className="h-4 w-1/3 animate-pulse rounded bg-gray-100" />
          <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-gray-100" />
          <div className="mt-4 h-8 w-28 animate-pulse rounded-xl bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

function TasksSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-gray-100 bg-white p-3"
        >
          <div className="h-5 w-24 animate-pulse rounded-full bg-gray-100" />
          <div className="mt-3 h-16 animate-pulse rounded-xl bg-gray-100" />
          <div className="mt-2 h-16 animate-pulse rounded-xl bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

function NewGroupModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const createGroup = useCreateStudentCollaborationGroup();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: emptyGroupDefaults(),
  });
  const isSaving = createGroup.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createGroup.mutateAsync(toGroupPayload(values));
      toast.success(t("student.collaboration.group_created", "Group created"));
      reset(emptyGroupDefaults());
      onClose();
    } catch {
      toast.error(
        t("student.collaboration.group_create_failed", "Could not create group"),
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="font-semibold text-gray-800">
            {t(
              "student.collaboration.new_group",
              "New collaboration group",
            )}
          </h3>
          <button
            type="button"
            onClick={onClose}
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
              {t("student.collaboration.form.group_name", "Group name")}
            </label>
            <input
              {...register("name")}
              placeholder={t(
                "student.collaboration.form.group_name_placeholder",
                "Science project team",
              )}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.name?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.collaboration.form.description", "Description")}
            </label>
            <textarea
              {...register("description")}
              placeholder={t(
                "student.collaboration.form.description_placeholder",
                "What is this group working on?",
              )}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.description?.message} />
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
                : t("student.collaboration.create_group", "Create group")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditGroupModal({
  group,
  onClose,
}: {
  group: StudentCollaborationGroup;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const updateGroup = useUpdateStudentCollaborationGroup();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: groupDefaults(group),
  });
  const isSaving = updateGroup.isPending || isSubmitting;

  useEffect(() => {
    reset(groupDefaults(group));
  }, [group, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateGroup.mutateAsync({
        groupId: group.id,
        ...toGroupUpdatePayload(values),
      });
      toast.success(t("student.collaboration.group_updated", "Group updated"));
      onClose();
    } catch {
      toast.error(
        t("student.collaboration.group_update_failed", "Could not update group"),
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-gray-800">
              {t("student.collaboration.edit_group", "Edit group")}
            </h3>
            {group.course_name && (
              <p className="mt-1 text-xs text-gray-500">{group.course_name}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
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
              {t("student.collaboration.form.group_name", "Group name")}
            </label>
            <input
              {...register("name")}
              maxLength={studentCollaborationGroupNameMaxLength}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.name?.message} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.collaboration.form.description", "Description")}
            </label>
            <textarea
              {...register("description")}
              maxLength={studentCollaborationGroupDescriptionMaxLength}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.description?.message} />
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
                : t("student.collaboration.save_group", "Save group")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewTaskForm({
  groupId,
  onCancel,
}: {
  groupId: string;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const createTask = useCreateStudentCollaborationTask();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: emptyTaskDefaults(),
  });
  const isSaving = createTask.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createTask.mutateAsync({
        groupId,
        ...toTaskPayload(values),
      });
      toast.success(t("student.collaboration.task_added", "Task added"));
      reset(emptyTaskDefaults());
      onCancel();
    } catch {
      toast.error(
        t("student.collaboration.task_create_failed", "Could not add task"),
      );
    }
  });

  return (
    <form
      className="mb-3 rounded-2xl border border-sky-100 bg-sky-50/60 p-3"
      onSubmit={onSubmit}
    >
      <div className="grid gap-3 md:grid-cols-[1fr_160px]">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-600">
            {t("student.collaboration.form.task_title", "Task title")}
          </label>
          <input
            {...register("title")}
            placeholder={t(
              "student.collaboration.form.task_title_placeholder",
              "Prepare lab notes",
            )}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <FieldError message={errors.title?.message} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-600">
            {t("student.collaboration.form.due_date", "Due date")}
          </label>
          <input
            type="date"
            {...register("due_date")}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <FieldError message={errors.due_date?.message} />
        </div>
      </div>

      <div className="mt-3">
        <label className="mb-1 block text-xs font-semibold text-gray-600">
          {t("student.collaboration.form.task_description", "Description")}
        </label>
        <textarea
          {...register("description")}
          placeholder={t(
            "student.collaboration.form.task_description_placeholder",
            "Add context for your group",
          )}
          rows={2}
          className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
        />
        <FieldError message={errors.description?.message} />
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="rounded-xl px-3 py-1.5 text-sm font-semibold text-gray-500 hover:text-gray-700 disabled:opacity-60"
        >
          {t("common.cancel", "Cancel")}
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
        >
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSaving
            ? t("common.saving", "Saving")
            : t("student.collaboration.add_task", "Add task")}
        </button>
      </div>
    </form>
  );
}

function EditTaskModal({
  task,
  onClose,
}: {
  task: StudentCollaborationTask;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const updateTask = useUpdateStudentCollaborationTask();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EditTaskFormValues>({
    resolver: zodResolver(editTaskFormSchema),
    defaultValues: editTaskDefaults(task),
  });
  const isSaving = updateTask.isPending || isSubmitting;

  useEffect(() => {
    reset(editTaskDefaults(task));
  }, [task, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateTask.mutateAsync({
        taskId: task.id,
        ...toTaskUpdatePayload(values),
      });
      toast.success(t("student.collaboration.task_updated", "Task updated"));
      onClose();
    } catch {
      toast.error(
        t("student.collaboration.task_update_failed", "Could not update task"),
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
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-gray-800">
              {t("student.collaboration.edit_task", "Edit task")}
            </h3>
            {task.assigned_name && (
              <p className="mt-1 text-xs text-gray-500">
                {t(
                  "student.collaboration.assigned_to",
                  "Assigned to {{name}}",
                  { name: task.assigned_name },
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label={t("common.close", "Close")}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-50 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form className="space-y-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.collaboration.form.task_title", "Task title")}
            </label>
            <input
              {...register("title")}
              maxLength={studentCollaborationTaskTitleMaxLength}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.title?.message} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                {t("student.collaboration.form.due_date", "Due date")}
              </label>
              <input
                type="date"
                {...register("due_date")}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <FieldError message={errors.due_date?.message} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                {t("student.collaboration.form.status", "Status")}
              </label>
              <select
                {...register("status")}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {studentCollaborationTaskStatuses.map((status) => (
                  <option key={status} value={status}>
                    {taskStatusLabel(status, t)}
                  </option>
                ))}
              </select>
              <FieldError message={errors.status?.message} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("student.collaboration.form.task_description", "Description")}
            </label>
            <textarea
              {...register("description")}
              maxLength={studentCollaborationTaskDescriptionMaxLength}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
                : t("student.collaboration.save_task", "Save task")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TaskCard({
  task,
  onMove,
  onEdit,
  onDelete,
  moving,
  editing,
  deleting,
}: {
  task: StudentCollaborationTask;
  onMove: (
    task: StudentCollaborationTask,
    status: StudentCollaborationTaskStatus,
  ) => void;
  onEdit: (task: StudentCollaborationTask) => void;
  onDelete: (task: StudentCollaborationTask) => void;
  moving: boolean;
  editing: boolean;
  deleting: boolean;
}) {
  const { t } = useTranslation();
  const dueDate = formatDate(task.due_date);

  return (
    <article className="rounded-xl border border-white bg-white p-3 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-semibold text-gray-800">
          {task.title}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(task)}
            disabled={editing}
            aria-label={t("student.collaboration.edit_task", "Edit task")}
            className="rounded-lg p-1.5 text-sky-500 hover:bg-sky-50 disabled:opacity-60"
          >
            {editing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Pencil className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            disabled={deleting}
            aria-label={t("student.collaboration.delete_task", "Delete task")}
            className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs text-gray-500">
          {task.description}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
        {dueDate && (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3 w-3" />
            {t("student.collaboration.due", "Due {{date}}", {
              date: dueDate,
            })}
          </span>
        )}
        {task.assigned_name && (
          <span>
            {t("student.collaboration.assigned_to", "Assigned to {{name}}", {
              name: task.assigned_name,
            })}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {studentCollaborationTaskStatuses
          .filter((status) => status !== task.status)
          .map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onMove(task, status)}
              disabled={moving}
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold opacity-75 transition-opacity hover:opacity-100 disabled:opacity-50 ${taskStatusStyles[status].badge}`}
            >
              {t("student.collaboration.move_to", "Move to {{status}}", {
                status: taskStatusLabel(status, t),
              })}
            </button>
          ))}
      </div>
    </article>
  );
}

function TaskBoard({ groupId }: { groupId: string }) {
  const { t } = useTranslation();
  const {
    data: tasks = [],
    isLoading,
    isError,
    refetch,
  } = useStudentCollaborationTasks(groupId);
  const updateStatus = useUpdateStudentCollaborationTaskStatus();
  const deleteTask = useDeleteStudentCollaborationTask();
  const [showNew, setShowNew] = useState(false);
  const [editTarget, setEditTarget] =
    useState<StudentCollaborationTask | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<StudentCollaborationTask | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  const closeDeleteModal = () => {
    if (deleteTask.isPending) return;
    setDeleteTarget(null);
  };

  const handleMove = async (
    task: StudentCollaborationTask,
    status: StudentCollaborationTaskStatus,
  ) => {
    try {
      await updateStatus.mutateAsync({ taskId: task.id, status });
      toast.success(t("student.collaboration.task_updated", "Task updated"));
    } catch {
      toast.error(
        t("student.collaboration.task_update_failed", "Could not update task"),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteTask.isPending) return;

    setDeletingTaskId(deleteTarget.id);
    try {
      await deleteTask.mutateAsync(deleteTarget.id);
      toast.success(t("student.collaboration.task_deleted", "Task deleted"));
      setDeleteTarget(null);
    } catch {
      toast.error(
        t("student.collaboration.task_delete_failed", "Could not delete task"),
      );
    } finally {
      setDeletingTaskId(null);
    }
  };

  return (
    <div>
      <div className="mb-3 mt-4 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-gray-700">
          {t("student.collaboration.task_board", "Task board")}
        </p>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-600 hover:bg-sky-100"
        >
          <Plus className="h-3 w-3" />
          {t("student.collaboration.add_task", "Add task")}
        </button>
      </div>

      {showNew && (
        <NewTaskForm groupId={groupId} onCancel={() => setShowNew(false)} />
      )}

      {isLoading ? (
        <TasksSkeleton />
      ) : isError ? (
        <ErrorState
          title={t("student.collaboration.tasks_load_failed", "Could not load tasks")}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {studentCollaborationTaskStatuses.map((status) => {
            const columnTasks = tasks.filter((task) => task.status === status);
            const styles = taskStatusStyles[status];
            return (
              <section
                key={status}
                className={`rounded-2xl border border-gray-100 bg-linear-to-b ${styles.column} to-gray-50/50 p-3`}
              >
                <div
                  className={`mb-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${styles.badge}`}
                >
                  {taskStatusLabel(status, t)}
                  <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {columnTasks.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 bg-white/50 py-5 text-center text-xs text-gray-400">
                      {t("student.collaboration.empty_column", "Empty")}
                    </p>
                  ) : (
                    columnTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onMove={(item, nextStatus) =>
                          void handleMove(item, nextStatus)
                        }
                        onEdit={setEditTarget}
                        onDelete={setDeleteTarget}
                        moving={updateStatus.isPending}
                        editing={editTarget?.id === task.id}
                        deleting={deletingTaskId === task.id}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {editTarget && (
        <EditTaskModal task={editTarget} onClose={() => setEditTarget(null)} />
      )}

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.collaboration.confirm_delete_task_title", "Delete task")}
        message={t(
          "student.collaboration.confirm_delete_task_message",
          'This will remove "{{title}}" from the task board.',
          { title: deleteTarget?.title ?? "" },
        )}
        confirmLabel={t(
          "student.collaboration.confirm_delete_task",
          "Delete task",
        )}
        loading={deleteTask.isPending || deletingTaskId !== null}
        onConfirm={() => void handleDelete()}
        onCancel={closeDeleteModal}
      />
    </div>
  );
}

function GroupCard({
  group,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  editing,
  deleting,
}: {
  group: StudentCollaborationGroup;
  expanded: boolean;
  onToggle: () => void;
  onEdit: (group: StudentCollaborationGroup) => void;
  onDelete: (group: StudentCollaborationGroup) => void;
  editing: boolean;
  deleting: boolean;
}) {
  const { t } = useTranslation();
  const createdAt = formatDate(group.created_at);
  const canManage = group.current_member_role === "owner";

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-800">
              {group.name}
            </h3>
            {canManage && (
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-600">
                {t("student.collaboration.owner_badge", "Owner")}
              </span>
            )}
          </div>
          {group.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
              {group.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
            <span>
              {t("student.collaboration.member_count", "{{count}} member(s)", {
                count: group.member_count,
              })}
            </span>
            {group.course_name && <span>{group.course_name}</span>}
            {createdAt && (
              <span>
                {t("student.collaboration.created", "Created {{date}}", {
                  date: createdAt,
                })}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => onEdit(group)}
                disabled={editing}
                aria-label={t("student.collaboration.edit_group", "Edit group")}
                className="rounded-lg p-1.5 text-sky-500 hover:bg-sky-50 disabled:opacity-60"
              >
                {editing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Pencil className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onDelete(group)}
                disabled={deleting}
                aria-label={t(
                  "student.collaboration.delete_group",
                  "Delete group",
                )}
                className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggle}
            className="rounded-lg bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-600 transition-colors hover:bg-sky-100"
          >
            {expanded
              ? t("common.close", "Close")
              : t("student.collaboration.view_tasks", "View tasks")}
          </button>
        </div>
      </div>
      {expanded && <TaskBoard groupId={group.id} />}
    </div>
  );
}

function AvailableGroupCard({
  group,
  onJoin,
  joining,
  disabled,
}: {
  group: StudentCollaborationGroup;
  onJoin: () => void;
  joining: boolean;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const createdAt = formatDate(group.created_at);

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-gray-800">{group.name}</h3>
          {group.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
              {group.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
            <span>
              {t("student.collaboration.member_count", "{{count}} member(s)", {
                count: group.member_count,
              })}
            </span>
            {group.course_name && <span>{group.course_name}</span>}
            {createdAt && (
              <span>
                {t("student.collaboration.created", "Created {{date}}", {
                  date: createdAt,
                })}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onJoin}
          disabled={disabled}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60"
        >
          {joining ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <UserPlus className="h-3.5 w-3.5" />
          )}
          {joining
            ? t("student.collaboration.joining_group", "Joining")
            : t("student.collaboration.join_group", "Join group")}
        </button>
      </div>
    </div>
  );
}

function GroupsView() {
  const { t } = useTranslation();
  const {
    data: groups = [],
    isLoading,
    isError,
    refetch,
  } = useStudentCollaborationGroups();
  const {
    data: availableGroups = [],
    isLoading: availableLoading,
    isError: availableError,
    refetch: refetchAvailable,
  } = useStudentAvailableCollaborationGroups();
  const joinGroup = useJoinStudentCollaborationGroup();
  const deleteGroup = useDeleteStudentCollaborationGroup();
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] =
    useState<StudentCollaborationGroup | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<StudentCollaborationGroup | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);

  const handleJoin = async (groupId: string) => {
    setJoiningGroupId(groupId);
    try {
      await joinGroup.mutateAsync(groupId);
      setExpandedId(groupId);
      toast.success(t("student.collaboration.group_joined", "Group joined"));
    } catch {
      toast.error(
        t("student.collaboration.group_join_failed", "Could not join group"),
      );
    } finally {
      setJoiningGroupId(null);
    }
  };

  const closeDeleteModal = () => {
    if (deleteGroup.isPending) return;
    setDeleteTarget(null);
  };

  const handleDeleteGroup = async () => {
    if (!deleteTarget || deleteGroup.isPending) return;

    setDeletingGroupId(deleteTarget.id);
    try {
      await deleteGroup.mutateAsync(deleteTarget.id);
      if (expandedId === deleteTarget.id) {
        setExpandedId(null);
      }
      toast.success(t("student.collaboration.group_deleted", "Group deleted"));
      setDeleteTarget(null);
    } catch {
      toast.error(
        t("student.collaboration.group_delete_failed", "Could not delete group"),
      );
    } finally {
      setDeletingGroupId(null);
    }
  };

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-sky-500" />
          <div>
            <h2 className="font-semibold text-gray-800">
              {t("student.collaboration.my_groups", "My groups")}
            </h2>
            <p className="text-xs text-gray-400">
              {t("student.collaboration.group_count", "{{count}} group(s)", {
                count: groups.length,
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
          {t("student.collaboration.new_group", "New group")}
        </button>
      </div>

      {isLoading ? (
        <GroupsSkeleton />
      ) : isError ? (
        <ErrorState
          title={t(
            "student.collaboration.groups_load_failed",
            "Could not load groups",
          )}
          onRetry={() => void refetch()}
        />
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
          <Users className="h-10 w-10 text-sky-200" />
          <div>
            <p className="text-sm font-semibold text-gray-600">
              {t("student.collaboration.empty_groups_title", "No groups yet")}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {t(
                "student.collaboration.empty_groups_hint",
                "Create a group or join an available group below.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
          >
            <Plus className="h-4 w-4" />
            {t("student.collaboration.create_first_group", "Create first group")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              expanded={expandedId === group.id}
              editing={editTarget?.id === group.id}
              deleting={deletingGroupId === group.id}
              onEdit={setEditTarget}
              onDelete={setDeleteTarget}
              onToggle={() =>
                setExpandedId(expandedId === group.id ? null : group.id)
              }
            />
          ))}
        </div>
      )}

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="font-semibold text-gray-800">
                {t("student.collaboration.available_groups", "Available groups")}
              </h2>
              <p className="text-xs text-gray-400">
                {t(
                  "student.collaboration.available_group_count",
                  "{{count}} group(s) to join",
                  { count: availableGroups.length },
                )}
              </p>
            </div>
          </div>
        </div>

        {availableLoading ? (
          <GroupsSkeleton />
        ) : availableError ? (
          <ErrorState
            title={t(
              "student.collaboration.available_groups_load_failed",
              "Could not load available groups",
            )}
            onRetry={() => void refetchAvailable()}
          />
        ) : availableGroups.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-12 text-center text-gray-400">
            <UserPlus className="h-10 w-10 text-emerald-200" />
            <div>
              <p className="text-sm font-semibold text-gray-600">
                {t(
                  "student.collaboration.empty_available_groups_title",
                  "No groups to join",
                )}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {t(
                  "student.collaboration.empty_available_groups_hint",
                  "School groups you are not a member of will appear here.",
                )}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {availableGroups.map((group) => (
              <AvailableGroupCard
                key={group.id}
                group={group}
                joining={joiningGroupId === group.id && joinGroup.isPending}
                disabled={joinGroup.isPending}
                onJoin={() => void handleJoin(group.id)}
              />
            ))}
          </div>
        )}
      </section>

      {showModal && <NewGroupModal onClose={() => setShowModal(false)} />}
      {editTarget && (
        <EditGroupModal
          group={editTarget}
          onClose={() => setEditTarget(null)}
        />
      )}
      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t(
          "student.collaboration.confirm_delete_group_title",
          "Delete group",
        )}
        message={t(
          "student.collaboration.confirm_delete_group_message",
          'This will remove "{{name}}" and its tasks.',
          { name: deleteTarget?.name ?? "" },
        )}
        confirmLabel={t(
          "student.collaboration.confirm_delete_group",
          "Delete group",
        )}
        loading={deleteGroup.isPending || deletingGroupId !== null}
        onConfirm={() => void handleDeleteGroup()}
        onCancel={closeDeleteModal}
      />
    </div>
  );
}

function TasksView() {
  const { t } = useTranslation();
  const {
    data: groups = [],
    isLoading,
    isError,
    refetch,
  } = useStudentCollaborationGroups();
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  useEffect(() => {
    if (groups.length === 0) {
      setActiveGroupId(null);
      return;
    }

    const activeExists = groups.some((group) => group.id === activeGroupId);
    if (!activeExists) {
      setActiveGroupId(groups[0].id);
    }
  }, [activeGroupId, groups]);

  const activeGroup =
    groups.find((group) => group.id === activeGroupId) ?? null;

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center gap-2">
        <CheckSquare className="h-5 w-5 text-sky-500" />
        <div>
          <h2 className="font-semibold text-gray-800">
            {t("student.collaboration.task_board", "Task board")}
          </h2>
          <p className="text-xs text-gray-400">
            {t(
              "student.collaboration.task_board_hint",
              "Track work across your collaboration groups.",
            )}
          </p>
        </div>
      </div>

      {isLoading ? (
        <GroupsSkeleton />
      ) : isError ? (
        <ErrorState
          title={t(
            "student.collaboration.groups_load_failed",
            "Could not load groups",
          )}
          onRetry={() => void refetch()}
        />
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
          <CheckSquare className="h-10 w-10 text-sky-200" />
          <div>
            <p className="text-sm font-semibold text-gray-600">
              {t(
                "student.collaboration.no_task_groups",
                "No groups available",
              )}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {t(
                "student.collaboration.no_task_groups_hint",
                "Create or join a group before adding tasks.",
              )}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => setActiveGroupId(group.id)}
                className={`rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
                  activeGroupId === group.id
                    ? "bg-sky-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {group.name}
              </button>
            ))}
          </div>

          {activeGroup ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-4">
              <div className="mb-1">
                <p className="text-sm font-semibold text-gray-800">
                  {activeGroup.name}
                </p>
                {activeGroup.description && (
                  <p className="mt-0.5 text-xs text-gray-500">
                    {activeGroup.description}
                  </p>
                )}
              </div>
              <TaskBoard groupId={activeGroup.id} />
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-gray-400">
              {t(
                "student.collaboration.select_group",
                "Select a group to view its tasks",
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export const studentCollaborateViewKeys = ["groups", "tasks"] as const;
type StudentCollaborateViewKey = (typeof studentCollaborateViewKeys)[number];

const studentCollaborateViewKeySet: ReadonlySet<string> = new Set(
  studentCollaborateViewKeys,
);

function isStudentCollaborateViewKey(
  value: string,
): value is StudentCollaborateViewKey {
  return studentCollaborateViewKeySet.has(value);
}

const componentMap: Record<StudentCollaborateViewKey, ComponentType> = {
  groups: GroupsView,
  tasks: TasksView,
};

export default function StudentCollaborate() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentCollaborateViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentCollaborateViewKey(slug)) {
      navigate("/s/collaborate/groups", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {ActiveComponent ? <ActiveComponent /> : null}
    </motion.div>
  );
}
