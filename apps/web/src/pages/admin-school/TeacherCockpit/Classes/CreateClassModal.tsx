import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { BookOpen, DoorOpen, Loader2, MonitorPlay, Users, X } from "lucide-react";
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
  type ClassRecord,
  type CreateClassPayload,
  useCreateClass,
  useUpdateClass,
} from "../../../../hooks/admin-school/useClasses";
import { useCourses } from "../../../../hooks/admin-school/useCourses";

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  classRecord?: ClassRecord | null;
}

interface ClassForm {
  course_id: string;
  room: string;
  schedule: string;
  capacity: string;
}

interface CourseOption {
  id: string;
  name: string;
  code: string | null;
}

type ClassFormSetter = Dispatch<SetStateAction<ClassForm>>;
type CoursesData = ReturnType<typeof useCourses>["data"];
type CreateClassMutation = ReturnType<typeof useCreateClass>;
type UpdateClassMutation = ReturnType<typeof useUpdateClass>;

const emptyForm: ClassForm = {
  course_id: "",
  room: "",
  schedule: "",
  capacity: "",
};

const fieldIds = {
  course: "class-course",
  room: "class-room",
  capacity: "class-capacity",
  schedule: "class-schedule",
} as const;

function formFromClass(classRecord?: ClassRecord | null): ClassForm {
  if (!classRecord) return emptyForm;
  return {
    course_id: classRecord.course_id,
    room: classRecord.room ?? "",
    schedule: classRecord.schedule ?? "",
    capacity:
      classRecord.capacity === null || classRecord.capacity === undefined
        ? ""
        : String(classRecord.capacity),
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function buildClassPayload(form: ClassForm): CreateClassPayload {
  const capacityValue = form.capacity.trim() ? Number(form.capacity) : undefined;
  return {
    course_id: form.course_id,
    ...(form.room.trim() ? { room: form.room.trim() } : {}),
    ...(form.schedule.trim() ? { schedule: form.schedule.trim() } : {}),
    ...(capacityValue !== undefined ? { capacity: capacityValue } : {}),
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

function useClassCourseOptions(classRecord: ClassRecord | null | undefined, courses: CoursesData) {
  return useMemo(() => {
    const existing: CourseOption[] = (courses ?? []).map((course) => ({
      id: course.id,
      name: course.name,
      code: course.code,
    }));
    if (classRecord?.course_id && !existing.some((course) => course.id === classRecord.course_id)) {
      return [
        ...existing,
        {
          id: classRecord.course_id,
          name: classRecord.course_name ?? classRecord.course_id,
          code: classRecord.course_code ?? "",
        },
      ];
    }
    return existing;
  }, [classRecord, courses]);
}

function createSubmitHandler({
  form,
  isEditing,
  classRecord,
  createClass,
  updateClass,
  onClose,
  t,
}: {
  form: ClassForm;
  isEditing: boolean;
  classRecord: ClassRecord | null | undefined;
  createClass: CreateClassMutation;
  updateClass: UpdateClassMutation;
  onClose: () => void;
  t: TFunction;
}) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.course_id) {
      toast.error(t("teacher.select_course_required", "Select a course"));
      return;
    }

    const payload = buildClassPayload(form);
    const mutationOptions = {
      onSuccess: () => {
        toast.success(
          isEditing
            ? t("teacher.class_updated", "Class updated")
            : t("teacher.class_created", "Class created"),
        );
        onClose();
      },
      onError: (error: unknown) =>
        toast.error(errorMessage(error, t("teacher.class_save_failed", "Failed to save class"))),
    };

    if (isEditing && classRecord) {
      updateClass.mutate(
        { id: classRecord.id, ...payload, room: form.room.trim(), schedule: form.schedule.trim() },
        mutationOptions,
      );
      return;
    }

    createClass.mutate(payload, mutationOptions);
  };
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
          <MonitorPlay className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">
            {isEditing
              ? t("teacher.edit_class", "Edit Class")
              : t("teacher.new_class", "New Class")}
          </h2>
          <p className="text-xs text-gray-500">
            {t(
              "teacher.class_modal_subtitle",
              "Create a course section with room, schedule, and capacity.",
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
  form: ClassForm;
  setForm: ClassFormSetter;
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

function RoomCapacityFields({
  t,
  form,
  setForm,
}: {
  t: TFunction;
  form: ClassForm;
  setForm: ClassFormSetter;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label
          htmlFor={fieldIds.room}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          {t("teacher.room", "Room")}
        </label>
        <div className="relative">
          <DoorOpen className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id={fieldIds.room}
            value={form.room}
            onChange={(event) => setForm((current) => ({ ...current, room: event.target.value }))}
            placeholder={t("teacher.room_placeholder", "Room 204")}
            className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>
      <div>
        <label
          htmlFor={fieldIds.capacity}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
        >
          {t("teacher.capacity", "Capacity")}
        </label>
        <div className="relative">
          <Users className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id={fieldIds.capacity}
            type="number"
            min={0}
            max={500}
            value={form.capacity}
            onChange={(event) =>
              setForm((current) => ({ ...current, capacity: event.target.value }))
            }
            placeholder="30"
            className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>
    </div>
  );
}

function ScheduleField({
  t,
  form,
  setForm,
}: {
  t: TFunction;
  form: ClassForm;
  setForm: ClassFormSetter;
}) {
  return (
    <div>
      <label
        htmlFor={fieldIds.schedule}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500"
      >
        {t("teacher.schedule", "Schedule")}
      </label>
      <input
        id={fieldIds.schedule}
        value={form.schedule}
        onChange={(event) => setForm((current) => ({ ...current, schedule: event.target.value }))}
        placeholder={t("teacher.schedule_placeholder", "MWF 09:00-10:30")}
        className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
      />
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
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {isEditing ? t("common.save", "Save") : t("common.create", "Create")}
      </button>
    </div>
  );
}

function ClassModalFrame({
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
  form: ClassForm;
  setForm: ClassFormSetter;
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
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <ModalHeader t={t} isEditing={isEditing} saving={saving} onClose={close} />
        <div className="space-y-4 px-5 py-5">
          <CourseField
            t={t}
            form={form}
            setForm={setForm}
            courseOptions={courseOptions}
            coursesLoading={coursesLoading}
            coursesError={coursesError}
            courseSelectDisabled={courseSelectDisabled}
          />
          <RoomCapacityFields t={t} form={form} setForm={setForm} />
          <ScheduleField t={t} form={form} setForm={setForm} />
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

export default function CreateClassModal({ isOpen, onClose, classRecord }: CreateClassModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<ClassForm>(() => formFromClass(classRecord));
  const { data: courses, isLoading: coursesLoading, isError: coursesError } = useCourses();
  const createClass = useCreateClass();
  const updateClass = useUpdateClass();
  const isEditing = Boolean(classRecord);
  const saving = createClass.isPending || updateClass.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(formFromClass(classRecord));
    }
  }, [classRecord, isOpen]);

  const courseOptions = useClassCourseOptions(classRecord, courses);

  if (!isOpen) return null;

  const close = () => {
    if (saving) return;
    onClose();
  };

  const courseSelectDisabled = coursesLoading || coursesError || courseOptions.length === 0;
  const submit = createSubmitHandler({
    form,
    isEditing,
    classRecord,
    createClass,
    updateClass,
    onClose,
    t,
  });

  return (
    <ClassModalFrame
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
