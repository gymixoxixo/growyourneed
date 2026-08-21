import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { AlignLeft, Award, BookOpen, Calendar, FileText, Loader2, Send, X } from "lucide-react";
import {
  type Dispatch,
  type FormEvent,
  type SetStateAction,
  useEffect,
  useMemo,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useCreateAssignment,
  useUpdateAssignment,
} from "../../../../hooks/admin-school/useAssignments";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import type { Assignment, AssignmentStatus, CreateAssignmentPayload } from "../../../../types";

interface CreateAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignment?: Assignment | null;
}

interface CourseOption {
  id: string;
  name: string;
  code: string | null;
}

interface AssignmentForm {
  course_id: string;
  title: string;
  description: string;
  due_date: string;
  max_score: string;
  status: AssignmentStatus;
}

type AssignmentFormSetter = Dispatch<SetStateAction<AssignmentForm>>;
type CoursesData = ReturnType<typeof useCourses>["data"];
type CreateAssignmentMutation = ReturnType<typeof useCreateAssignment>;
type UpdateAssignmentMutation = ReturnType<typeof useUpdateAssignment>;

const statusOptions: Array<{
  value: AssignmentStatus;
  labelKey: string;
  fallback: string;
}> = [
  { value: "active", labelKey: "common.active", fallback: "Active" },
  { value: "draft", labelKey: "teacher.draft", fallback: "Draft" },
  { value: "closed", labelKey: "teacher.closed", fallback: "Closed" },
];

const emptyForm: AssignmentForm = {
  course_id: "",
  title: "",
  description: "",
  due_date: "",
  max_score: "",
  status: "active",
};

const fieldIds = {
  course: "assignment-course",
  status: "assignment-status",
  title: "assignment-title",
  description: "assignment-description",
  dueDate: "assignment-due-date",
  maxScore: "assignment-max-score",
} as const;

function formFromAssignment(assignment?: Assignment | null): AssignmentForm {
  if (!assignment) return emptyForm;
  return {
    course_id: assignment.course_id,
    title: assignment.title,
    description: assignment.description ?? "",
    due_date: assignment.due_date ? assignment.due_date.slice(0, 10) : "",
    max_score:
      assignment.max_score === null || assignment.max_score === undefined
        ? ""
        : String(assignment.max_score),
    status: assignment.status,
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function buildAssignmentPayload(form: AssignmentForm, isEditing: boolean): CreateAssignmentPayload {
  const description = form.description.trim();
  const maxScore = form.max_score.trim() ? Number(form.max_score) : undefined;
  return {
    course_id: form.course_id,
    title: form.title.trim(),
    status: form.status,
    ...(description ? { description } : isEditing ? { description: "" } : {}),
    ...(form.due_date ? { due_date: form.due_date } : isEditing ? { due_date: "" } : {}),
    ...(maxScore !== undefined ? { max_score: maxScore } : {}),
  };
}

function coursePlaceholder(
  t: TFunction,
  coursesLoading: boolean,
  coursesError: boolean,
  courseCount: number,
) {
  if (coursesLoading) return t("common.loading", "Loading...");
  if (coursesError) return t("teacher.courses_unavailable", "Courses unavailable");
  if (courseCount === 0) return t("teacher.no_courses_available", "No courses available");
  return t("teacher.select_course", "Select a course");
}

function ModalHeader({
  t,
  isEditing,
  saving,
  onClose,
}: {
  t: TFunction;
  isEditing: boolean;
  saving: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">
            {isEditing
              ? t("teacher.edit_assignment", "Edit Assignment")
              : t("teacher.create_assignment", "Create Assignment")}
          </h2>
          <p className="text-xs text-gray-500">
            {t(
              "teacher.assignment_modal_subtitle",
              "Set the course, instructions, due date, score, and status.",
            )}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function CourseField({
  t,
  form,
  setForm,
  courseOptions,
  coursesLoading,
  coursesError,
  courseSelectDisabled,
}: {
  t: TFunction;
  form: AssignmentForm;
  setForm: AssignmentFormSetter;
  courseOptions: CourseOption[];
  coursesLoading: boolean;
  coursesError: boolean;
  courseSelectDisabled: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={fieldIds.course}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
      >
        {t("common.course", "Course")} *
      </label>
      <div className="relative">
        <BookOpen className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <select
          id={fieldIds.course}
          required
          value={form.course_id}
          disabled={courseSelectDisabled}
          onChange={(event) =>
            setForm((current) => ({ ...current, course_id: event.target.value }))
          }
          className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
        >
          <option value="">
            {coursePlaceholder(t, coursesLoading, coursesError, courseOptions.length)}
          </option>
          {courseOptions.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code ? `${course.name} (${course.code})` : course.name}
            </option>
          ))}
        </select>
      </div>
      {coursesError && (
        <p className="mt-1.5 text-xs font-medium text-rose-600">
          {t("teacher.courses_load_failed", "Courses could not be loaded.")}
        </p>
      )}
    </div>
  );
}

function StatusField({
  t,
  form,
  setForm,
}: {
  t: TFunction;
  form: AssignmentForm;
  setForm: AssignmentFormSetter;
}) {
  return (
    <div>
      <label
        htmlFor={fieldIds.status}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
      >
        {t("credentials.status", "Status")}
      </label>
      <select
        id={fieldIds.status}
        value={form.status}
        onChange={(event) => {
          const status =
            statusOptions.find((option) => option.value === event.target.value)?.value ?? "active";
          setForm((current) => ({ ...current, status }));
        }}
        className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
      >
        {statusOptions.map((status) => (
          <option key={status.value} value={status.value}>
            {t(status.labelKey, status.fallback)}
          </option>
        ))}
      </select>
    </div>
  );
}

function DetailsFields({
  t,
  form,
  setForm,
}: {
  t: TFunction;
  form: AssignmentForm;
  setForm: AssignmentFormSetter;
}) {
  return (
    <>
      <div>
        <label
          htmlFor={fieldIds.title}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          {t("teacher.assignment_title", "Title")} *
        </label>
        <div className="relative">
          <FileText className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id={fieldIds.title}
            required
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            placeholder={t("teacher.assignment_title_placeholder", "Midterm research essay")}
            className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>
      <div>
        <label
          htmlFor={fieldIds.description}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          {t("teacher.description", "Description")}
        </label>
        <div className="relative">
          <AlignLeft className="absolute inset-s-3 top-3 h-4 w-4 text-gray-400" />
          <textarea
            id={fieldIds.description}
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({ ...current, description: event.target.value }))
            }
            rows={5}
            placeholder={t(
              "teacher.assignment_description_placeholder",
              "Instructions, rubric criteria, and resources.",
            )}
            className="w-full resize-none rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>
    </>
  );
}

function DateScoreFields({
  t,
  form,
  setForm,
}: {
  t: TFunction;
  form: AssignmentForm;
  setForm: AssignmentFormSetter;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label
          htmlFor={fieldIds.dueDate}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          {t("teacher.due_date", "Due Date")}
        </label>
        <div className="relative">
          <Calendar className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id={fieldIds.dueDate}
            type="date"
            value={form.due_date}
            onChange={(event) =>
              setForm((current) => ({ ...current, due_date: event.target.value }))
            }
            className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>
      <div>
        <label
          htmlFor={fieldIds.maxScore}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          {t("teacher.max_score", "Max Score")}
        </label>
        <div className="relative">
          <Award className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id={fieldIds.maxScore}
            type="number"
            min={0}
            max={10000}
            value={form.max_score}
            onChange={(event) =>
              setForm((current) => ({ ...current, max_score: event.target.value }))
            }
            placeholder="100"
            className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>
    </div>
  );
}

function ModalActions({
  t,
  isEditing,
  saving,
  courseSelectDisabled,
  onClose,
}: {
  t: TFunction;
  isEditing: boolean;
  saving: boolean;
  courseSelectDisabled: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex justify-end gap-3 border-t border-gray-100 px-5 py-4">
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={saving || courseSelectDisabled}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {isEditing ? t("common.save", "Save") : t("teacher.create_assignment", "Create Assignment")}
      </button>
    </div>
  );
}

function useAssignmentCourseOptions(
  assignment: Assignment | null | undefined,
  courses: CoursesData,
) {
  return useMemo(() => {
    const existing: CourseOption[] = (courses ?? []).map((course) => ({
      id: course.id,
      name: course.name,
      code: course.code,
    }));
    if (assignment?.course_id && !existing.some((course) => course.id === assignment.course_id)) {
      return [
        ...existing,
        {
          id: assignment.course_id,
          name: assignment.course_name ?? assignment.course_id,
          code: assignment.course_code ?? "",
        },
      ];
    }
    return existing;
  }, [assignment, courses]);
}

function createSubmitHandler({
  form,
  isEditing,
  assignment,
  createAssignment,
  updateAssignment,
  onClose,
  t,
}: {
  form: AssignmentForm;
  isEditing: boolean;
  assignment: Assignment | null | undefined;
  createAssignment: CreateAssignmentMutation;
  updateAssignment: UpdateAssignmentMutation;
  onClose: () => void;
  t: TFunction;
}) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.course_id) {
      toast.error(t("teacher.select_course_required", "Select a course"));
      return;
    }
    if (!form.title.trim()) {
      toast.error(t("teacher.assignment_title_required", "Title is required"));
      return;
    }

    const payload = buildAssignmentPayload(form, isEditing);
    const mutationOptions = {
      onSuccess: () => {
        toast.success(
          isEditing
            ? t("teacher.assignment_updated", "Assignment updated")
            : t("teacher.assignment_created", "Assignment created"),
        );
        onClose();
      },
      onError: (error: unknown) =>
        toast.error(
          errorMessage(error, t("teacher.assignment_save_failed", "Failed to save assignment")),
        ),
    };

    if (isEditing && assignment) {
      updateAssignment.mutate({ id: assignment.id, ...payload }, mutationOptions);
      return;
    }
    createAssignment.mutate(payload, mutationOptions);
  };
}

function AssignmentModalFrame({
  t,
  form,
  setForm,
  submit,
  close,
  isEditing,
  saving,
  courseOptions,
  coursesLoading,
  coursesError,
  courseSelectDisabled,
}: {
  t: TFunction;
  form: AssignmentForm;
  setForm: AssignmentFormSetter;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  close: () => void;
  isEditing: boolean;
  saving: boolean;
  courseOptions: CourseOption[];
  coursesLoading: boolean;
  coursesError: boolean;
  courseSelectDisabled: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm"
        onClick={close}
        disabled={saving}
        aria-label={t("common.close", "Close")}
      />
      <form
        onSubmit={submit}
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <ModalHeader t={t} isEditing={isEditing} saving={saving} onClose={close} />
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <CourseField
              t={t}
              form={form}
              setForm={setForm}
              courseOptions={courseOptions}
              coursesLoading={coursesLoading}
              coursesError={coursesError}
              courseSelectDisabled={courseSelectDisabled}
            />
            <StatusField t={t} form={form} setForm={setForm} />
          </div>
          <DetailsFields t={t} form={form} setForm={setForm} />
          <DateScoreFields t={t} form={form} setForm={setForm} />
        </div>
        <ModalActions
          t={t}
          isEditing={isEditing}
          saving={saving}
          courseSelectDisabled={courseSelectDisabled}
          onClose={close}
        />
      </form>
    </div>
  );
}

export default function CreateAssignmentModal({
  isOpen,
  onClose,
  assignment,
}: CreateAssignmentModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<AssignmentForm>(() => formFromAssignment(assignment));
  const { data: courses, isLoading: coursesLoading, isError: coursesError } = useCourses();
  const createAssignment = useCreateAssignment();
  const updateAssignment = useUpdateAssignment();
  const isEditing = Boolean(assignment);
  const saving = createAssignment.isPending || updateAssignment.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(formFromAssignment(assignment));
    }
  }, [assignment, isOpen]);

  const courseOptions = useAssignmentCourseOptions(assignment, courses);

  if (!isOpen) return null;

  const close = () => {
    if (saving) return;
    onClose();
  };

  const courseSelectDisabled = coursesLoading || coursesError || courseOptions.length === 0;
  const submit = createSubmitHandler({
    form,
    isEditing,
    assignment,
    createAssignment,
    updateAssignment,
    onClose,
    t,
  });

  return (
    <AssignmentModalFrame
      t={t}
      form={form}
      setForm={setForm}
      submit={submit}
      close={close}
      isEditing={isEditing}
      saving={saving}
      courseOptions={courseOptions}
      coursesLoading={coursesLoading}
      coursesError={coursesError}
      courseSelectDisabled={courseSelectDisabled}
    />
  );
}
