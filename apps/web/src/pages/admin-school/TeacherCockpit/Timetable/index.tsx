import { isAxiosError } from "axios";
import {
  BookOpen,
  Calendar,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { AdminTimetableDay } from "../../../../../shared/admin-timetable";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { type Course, useCourses } from "../../../../hooks/admin-school/useCourses";
import {
  type CreateTimetableSlotPayload,
  type TimetableSlot,
  useCreateTimetableSlot,
  useDeleteTimetableSlot,
  useTimetable,
  useUpdateTimetableSlot,
} from "../../../../hooks/admin-school/useTimetable";
import { useUsers } from "../../../../hooks/admin-school/useUsers";

const DAYS: AdminTimetableDay[] = ["monday", "tuesday", "wednesday", "thursday", "friday"];

const DAY_LABELS: Record<AdminTimetableDay, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];
const PERIOD_TIMES = [
  "8:00-8:45",
  "8:50-9:35",
  "9:40-10:25",
  "10:40-11:25",
  "11:30-12:15",
  "13:00-13:45",
  "13:50-14:35",
  "14:40-15:25",
];

const SLOT_COLORS = [
  "bg-blue-50 border-blue-200 text-blue-800",
  "bg-emerald-50 border-emerald-200 text-emerald-800",
  "bg-purple-50 border-purple-200 text-purple-800",
  "bg-amber-50 border-amber-200 text-amber-800",
  "bg-teal-50 border-teal-200 text-teal-800",
  "bg-pink-50 border-pink-200 text-pink-800",
  "bg-orange-50 border-orange-200 text-orange-800",
  "bg-indigo-50 border-indigo-200 text-indigo-800",
];

interface TimetableForm {
  course_id: string;
  teacher_id: string;
  room: string;
  day_of_week: AdminTimetableDay | "";
  period: number | "";
  start_time: string;
  end_time: string;
}

interface TimetableStats {
  totalSlots: number;
  uniqueCourses: number;
  daysUsed: number;
}

interface TimetableQueryState {
  slots: TimetableSlot[];
  courses: Course[];
  teachers: Array<{ id: string; name?: string | null; email: string; role: string }>;
  grid: Record<string, TimetableSlot>;
  stats: TimetableStats;
  isLoading: boolean;
  hasError: boolean;
  coursesLoading: boolean;
  coursesError: boolean;
  teachersLoading: boolean;
  teachersError: boolean;
  retry: () => Promise<void>;
}

interface TimetableFormController {
  isOpen: boolean;
  editing: TimetableSlot | null;
  form: TimetableForm;
  openCreate: (day?: AdminTimetableDay, period?: number) => void;
  openEdit: (slot: TimetableSlot) => void;
  closeModal: () => void;
  updateFormField: <Field extends keyof TimetableForm>(
    field: Field,
    value: TimetableForm[Field],
  ) => void;
}

interface TimetableMutationState {
  createSlot: ReturnType<typeof useCreateTimetableSlot>;
  updateSlot: ReturnType<typeof useUpdateTimetableSlot>;
  deleteSlot: ReturnType<typeof useDeleteTimetableSlot>;
  saving: boolean;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  confirmDelete: () => void;
}

type Translate = ReturnType<typeof useTranslation>["t"];

function initialForm(day?: AdminTimetableDay, period?: number): TimetableForm {
  return {
    course_id: "",
    teacher_id: "",
    room: "",
    day_of_week: day ?? "",
    period: period ?? "",
    start_time: "",
    end_time: "",
  };
}

function formFromSlot(slot: TimetableSlot): TimetableForm {
  return {
    course_id: slot.course_id ?? "",
    teacher_id: slot.teacher_id ?? "",
    room: slot.room ?? "",
    day_of_week: slot.day_of_week,
    period: slot.period,
    start_time: slot.start_time,
    end_time: slot.end_time,
  };
}

function toTimetableDay(value: string): AdminTimetableDay | "" {
  switch (value) {
    case "monday":
      return "monday";
    case "tuesday":
      return "tuesday";
    case "wednesday":
      return "wednesday";
    case "thursday":
      return "thursday";
    case "friday":
      return "friday";
    case "saturday":
      return "saturday";
    case "sunday":
      return "sunday";
    default:
      return "";
  }
}

function getSlotColor(courseId: string | null): string {
  if (!courseId) {
    return "bg-gray-50 border-gray-200 text-gray-800";
  }
  let hash = 0;
  for (let index = 0; index < courseId.length; index += 1) {
    hash = (hash << 5) - hash + courseId.charCodeAt(index);
  }
  return SLOT_COLORS[Math.abs(hash) % SLOT_COLORS.length];
}

function slotCourseLabel(slot: TimetableSlot): string {
  if (slot.course_name && slot.course_code) {
    return `${slot.course_name} (${slot.course_code})`;
  }
  return slot.course_name ?? slot.course_code ?? slot.course_id ?? "No Course";
}

function errorMessage<Caught>(error: Caught, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function buildGrid(slots: TimetableSlot[]) {
  const slotsByCell: Record<string, TimetableSlot> = {};
  for (const slot of slots) {
    slotsByCell[`${slot.day_of_week}-${slot.period}`] = slot;
  }
  return slotsByCell;
}

function buildStats(slots: TimetableSlot[]): TimetableStats {
  const uniqueCourses = new Set(slots.map((slot) => slot.course_id).filter(Boolean)).size;
  const daysUsed = new Set(slots.map((slot) => slot.day_of_week)).size;
  return { totalSlots: slots.length, uniqueCourses, daysUsed };
}

function useTimetableQueries(): TimetableQueryState {
  const timetableQuery = useTimetable();
  const coursesQuery = useCourses();
  const teachersQuery = useUsers({
    role: "teacher",
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const slots = timetableQuery.data ?? [];
  const retry = async () => {
    await timetableQuery.refetch();
  };

  return {
    slots,
    courses: coursesQuery.data ?? [],
    teachers: teachersQuery.data?.data ?? [],
    grid: buildGrid(slots),
    stats: buildStats(slots),
    isLoading: timetableQuery.isLoading,
    hasError: timetableQuery.isError,
    coursesLoading: coursesQuery.isLoading,
    coursesError: coursesQuery.isError,
    teachersLoading: teachersQuery.isLoading,
    teachersError: teachersQuery.isError,
    retry,
  };
}

function useTimetableFormController(): TimetableFormController {
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState<TimetableSlot | null>(null);
  const [form, setForm] = useState<TimetableForm>(() => initialForm());
  const openCreate = (day?: AdminTimetableDay, period?: number) => {
    setEditing(null);
    setForm(initialForm(day, period));
    setIsOpen(true);
  };
  const openEdit = (slot: TimetableSlot) => {
    setEditing(slot);
    setForm(formFromSlot(slot));
    setIsOpen(true);
  };
  const closeModal = () => {
    setIsOpen(false);
    setEditing(null);
    setForm(initialForm());
  };
  const updateFormField = <Field extends keyof TimetableForm>(
    field: Field,
    value: TimetableForm[Field],
  ) => setForm((current) => ({ ...current, [field]: value }));

  return { isOpen, editing, form, openCreate, openEdit, closeModal, updateFormField };
}

function buildPayload(form: TimetableForm, t: Translate): CreateTimetableSlotPayload | null {
  if (!(form.day_of_week && form.period && form.start_time && form.end_time)) {
    toast.error(t("timetable.required_fields", "Complete the required fields"));
    return null;
  }
  return {
    day_of_week: form.day_of_week,
    period: form.period,
    start_time: form.start_time,
    end_time: form.end_time,
    ...(form.course_id ? { course_id: form.course_id } : {}),
    ...(form.teacher_id ? { teacher_id: form.teacher_id } : {}),
    ...(form.room.trim() ? { room: form.room.trim() } : {}),
  };
}

function useTimetableMutations({
  t,
  formController,
  deleteTarget,
  clearDeleteTarget,
}: {
  t: Translate;
  formController: TimetableFormController;
  deleteTarget: string | null;
  clearDeleteTarget: () => void;
}): TimetableMutationState {
  const createSlot = useCreateTimetableSlot();
  const updateSlot = useUpdateTimetableSlot();
  const deleteSlot = useDeleteTimetableSlot();
  const saving = createSlot.isPending || updateSlot.isPending;
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitTimetableForm(t, formController, createSlot, updateSlot);
  };
  const confirmDelete = () => {
    deleteTimetableSlot(t, deleteTarget, deleteSlot, clearDeleteTarget);
  };

  return { createSlot, updateSlot, deleteSlot, saving, handleSubmit, confirmDelete };
}

function submitTimetableForm(
  t: Translate,
  formController: TimetableFormController,
  createSlot: ReturnType<typeof useCreateTimetableSlot>,
  updateSlot: ReturnType<typeof useUpdateTimetableSlot>,
) {
  const payload = buildPayload(formController.form, t);
  if (!payload) {
    return;
  }
  const callbacks = createMutationCallbacks(t, formController);
  if (formController.editing) {
    updateSlot.mutate({ id: formController.editing.id, ...payload }, callbacks.updated);
    return;
  }
  createSlot.mutate(payload, callbacks.created);
}

function createMutationCallbacks(t: Translate, formController: TimetableFormController) {
  const failure = t("timetable.save_failed", "Failed to save timetable slot");
  return {
    created: {
      onSuccess: () => {
        toast.success(t("timetable.slot_created", "Slot created"));
        formController.closeModal();
      },
      onError: (error: Error) => toast.error(errorMessage(error, failure)),
    },
    updated: {
      onSuccess: () => {
        toast.success(t("timetable.slot_updated", "Slot updated"));
        formController.closeModal();
      },
      onError: (error: Error) => toast.error(errorMessage(error, failure)),
    },
  };
}

function deleteTimetableSlot(
  t: Translate,
  deleteTarget: string | null,
  deleteSlot: ReturnType<typeof useDeleteTimetableSlot>,
  clearDeleteTarget: () => void,
) {
  if (!deleteTarget) {
    return;
  }
  deleteSlot.mutate(deleteTarget, {
    onSuccess: () => {
      toast.success(t("timetable.slot_deleted", "Slot deleted"));
      clearDeleteTarget();
    },
    onError: (error: Error) =>
      toast.error(
        errorMessage(error, t("timetable.delete_failed", "Failed to delete timetable slot")),
      ),
  });
}

function useSummaryItems(t: Translate, stats: TimetableStats): SummaryChipItem[] {
  return useMemo(
    () => [
      {
        key: "slots",
        label: t("timetable.total_slots", "Total Slots"),
        value: stats.totalSlots,
        icon: Clock,
        surfaceClassName: "border-indigo-100/80",
        iconContainerClassName:
          "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
        iconClassName: "text-indigo-600",
      },
      {
        key: "courses",
        label: t("common.courses", "Courses"),
        value: stats.uniqueCourses,
        icon: Calendar,
        surfaceClassName: "border-emerald-100/80",
        iconContainerClassName:
          "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
        iconClassName: "text-emerald-600",
      },
      {
        key: "days",
        label: t("timetable.days_active", "Days Active"),
        value: `${stats.daysUsed} / 5`,
        icon: Calendar,
        surfaceClassName: "border-violet-100/80",
        iconContainerClassName:
          "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
        iconClassName: "text-violet-600",
      },
    ],
    [stats.daysUsed, stats.totalSlots, stats.uniqueCourses, t],
  );
}

function useTimetableController() {
  const { t } = useTranslation();
  const queries = useTimetableQueries();
  const formController = useTimetableFormController();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const mutations = useTimetableMutations({
    t,
    formController,
    deleteTarget,
    clearDeleteTarget: () => setDeleteTarget(null),
  });
  const summaryItems = useSummaryItems(t, queries.stats);

  return { t, queries, formController, deleteTarget, setDeleteTarget, mutations, summaryItems };
}

type TimetableController = ReturnType<typeof useTimetableController>;

export default function Timetable() {
  const model = useTimetableController();

  if (model.queries.isLoading) {
    return <TimetableLoading label={model.t("common.loading", "Loading")} />;
  }

  if (model.queries.hasError) {
    return <ErrorState onRetry={model.queries.retry} />;
  }

  return <TimetableWorkspace model={model} />;
}

function TimetableLoading({ label }: { label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" aria-label={label} />
    </div>
  );
}

function TimetableWorkspace({ model }: { model: TimetableController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 p-6"
    >
      <TimetableHeader model={model} />
      <TimetableGrid model={model} />
      <TimetableSlotModal model={model} />
      <ConfirmModal
        isOpen={Boolean(model.deleteTarget)}
        title={model.t("timetable.remove_slot", "Remove Slot")}
        message={model.t("timetable.remove_slot_message", "This will remove this timetable slot.")}
        confirmLabel={model.t("common.delete", "Delete")}
        loading={model.mutations.deleteSlot.isPending}
        onConfirm={model.mutations.confirmDelete}
        onCancel={() => model.setDeleteTarget(null)}
      />
    </motion.div>
  );
}

function TimetableHeader({ model }: { model: TimetableController }) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex items-center gap-3">
        <h2 className="text-xl font-bold text-gray-900">
          {model.t("timetable.builder", "Timetable Builder")}
        </h2>
        <button
          type="button"
          onClick={() => model.formController.openCreate()}
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {model.t("timetable.add_slot", "Add Slot")}
        </button>
      </div>
      <SummaryChipStrip items={model.summaryItems} />
    </div>
  );
}

function TimetableGrid({ model }: { model: TimetableController }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100 bg-white">
      <table className="w-full border-collapse">
        <TimetableGridHead t={model.t} />
        <TimetableGridBody model={model} />
      </table>
    </div>
  );
}

function TimetableGridHead({ t }: { t: Translate }) {
  return (
    <thead>
      <tr>
        <th className="sticky top-0 inset-s-0 z-20 w-20 border-b border-e bg-gray-50/80 px-3 py-3 text-xs font-semibold uppercase text-gray-500">
          {t("timetable.period", "Period")}
        </th>
        {DAYS.map((day) => (
          <th
            key={day}
            className="sticky top-0 z-10 min-w-35 border-b bg-gray-50/80 px-3 py-3 text-xs font-semibold uppercase text-gray-500"
          >
            {t(`timetable.day_${day}`, DAY_LABELS[day])}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function TimetableGridBody({ model }: { model: TimetableController }) {
  return (
    <tbody>
      {PERIODS.map((period, periodIndex) => (
        <TimetablePeriodRow key={period} period={period} periodIndex={periodIndex} model={model} />
      ))}
    </tbody>
  );
}

function TimetablePeriodRow({
  period,
  periodIndex,
  model,
}: {
  period: number;
  periodIndex: number;
  model: TimetableController;
}) {
  return (
    <tr>
      <td className="sticky inset-s-0 z-10 border-e bg-gray-50/50 px-3 py-2">
        <div className="text-sm font-bold text-gray-700">P{period}</div>
        <div className="text-[10px] text-gray-400">{PERIOD_TIMES[periodIndex]}</div>
      </td>
      {DAYS.map((day) => (
        <TimetableCell key={day} day={day} period={period} model={model} />
      ))}
    </tr>
  );
}

function TimetableCell({
  day,
  period,
  model,
}: {
  day: AdminTimetableDay;
  period: number;
  model: TimetableController;
}) {
  const slot = model.queries.grid[`${day}-${period}`];

  return (
    <td className="min-h-15 border-b border-e/50 px-1 py-1">
      {slot ? (
        <SlotCell slot={slot} model={model} />
      ) : (
        <EmptySlotCell day={day} period={period} model={model} />
      )}
    </td>
  );
}

function SlotCell({ slot, model }: { slot: TimetableSlot; model: TimetableController }) {
  const color = getSlotColor(slot.course_id);

  return (
    <div
      className={`group relative h-full rounded-lg border p-2 ${color} transition-shadow hover:shadow-sm`}
    >
      <button
        type="button"
        onClick={() => model.formController.openEdit(slot)}
        className="block w-full cursor-pointer text-start"
      >
        <p className="truncate text-xs font-bold">{slotCourseLabel(slot)}</p>
        <p className="mt-0.5 truncate text-[10px] opacity-70">
          {slot.teacher_name ?? slot.teacher_id ?? model.t("timetable.no_teacher", "No teacher")}
        </p>
        {slot.room ? <p className="truncate text-[10px] opacity-50">{slot.room}</p> : null}
      </button>
      <SlotActions slot={slot} model={model} />
    </div>
  );
}

function SlotActions({ slot, model }: { slot: TimetableSlot; model: TimetableController }) {
  return (
    <div className="absolute top-1 inset-e-1 flex gap-1 opacity-0 group-hover:opacity-100">
      <button
        type="button"
        onClick={() => model.formController.openEdit(slot)}
        className="cursor-pointer rounded p-0.5 hover:bg-white/50"
        aria-label={model.t("common.edit", "Edit")}
      >
        <Pencil className="h-3 w-3" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => model.setDeleteTarget(slot.id)}
        className="cursor-pointer rounded p-0.5 hover:bg-white/50"
        aria-label={model.t("common.delete", "Delete")}
      >
        <Trash2 className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  );
}

function EmptySlotCell({
  day,
  period,
  model,
}: {
  day: AdminTimetableDay;
  period: number;
  model: TimetableController;
}) {
  return (
    <button
      type="button"
      onClick={() => model.formController.openCreate(day, period)}
      className="flex h-13 w-full cursor-pointer items-center justify-center rounded-lg border border-dashed border-gray-200 transition-colors hover:border-indigo-300 hover:bg-indigo-50/30"
      aria-label={model.t("timetable.add_slot", "Add Slot")}
    >
      <Plus className="h-3 w-3 text-gray-300" aria-hidden="true" />
    </button>
  );
}

function TimetableSlotModal({ model }: { model: TimetableController }) {
  if (!model.formController.isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={model.mutations.handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white shadow-xl"
      >
        <TimetableModalHeader model={model} />
        <TimetableModalFields model={model} />
        <TimetableModalActions model={model} />
      </form>
    </div>
  );
}

function TimetableModalHeader({ model }: { model: TimetableController }) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">
        {model.formController.editing
          ? model.t("timetable.edit_slot", "Edit Timetable Slot")
          : model.t("timetable.new_slot", "New Timetable Slot")}
      </h3>
      <button
        type="button"
        onClick={model.formController.closeModal}
        disabled={model.mutations.saving}
        className="cursor-pointer rounded-lg p-1 hover:bg-gray-100 disabled:opacity-50"
        aria-label={model.t("common.close", "Close")}
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function TimetableModalFields({ model }: { model: TimetableController }) {
  return (
    <div className="space-y-4 p-5">
      <DayPeriodFields model={model} />
      <CourseField model={model} />
      <TeacherRoomFields model={model} />
      <TimeFields model={model} />
    </div>
  );
}

function DayPeriodFields({ model }: { model: TimetableController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <DayField model={model} />
      <PeriodField model={model} />
    </div>
  );
}

function DayField({ model }: { model: TimetableController }) {
  return (
    <div>
      <label htmlFor="timetable-day" className="mb-1 block text-xs font-medium text-gray-600">
        {model.t("timetable.day", "Day")} *
      </label>
      <select
        id="timetable-day"
        required
        value={model.formController.form.day_of_week}
        onChange={(event) =>
          model.formController.updateFormField("day_of_week", toTimetableDay(event.target.value))
        }
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        <option value="">{model.t("timetable.select_day", "Select Day")}</option>
        {DAYS.map((day) => (
          <option key={day} value={day}>
            {model.t(`timetable.day_${day}`, DAY_LABELS[day])}
          </option>
        ))}
      </select>
    </div>
  );
}

function PeriodField({ model }: { model: TimetableController }) {
  return (
    <div>
      <label htmlFor="timetable-period" className="mb-1 block text-xs font-medium text-gray-600">
        {model.t("timetable.period", "Period")} *
      </label>
      <select
        id="timetable-period"
        required
        value={model.formController.form.period}
        onChange={(event) =>
          model.formController.updateFormField(
            "period",
            event.target.value ? Number(event.target.value) : "",
          )
        }
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        <option value="">{model.t("timetable.select_period", "Select")}</option>
        {PERIODS.map((period) => (
          <option key={period} value={period}>
            {period}
          </option>
        ))}
      </select>
    </div>
  );
}

function CourseField({ model }: { model: TimetableController }) {
  const unavailable =
    model.queries.coursesLoading ||
    model.queries.coursesError ||
    model.queries.courses.length === 0;

  return (
    <IconSelectField
      id="timetable-course"
      label={model.t("common.course", "Course")}
      icon={<BookOpen className="h-4 w-4 text-gray-400" aria-hidden="true" />}
      value={model.formController.form.course_id}
      disabled={unavailable}
      fallback={courseFallback(model)}
      onChange={(value) => model.formController.updateFormField("course_id", value)}
      error={
        model.queries.coursesError
          ? model.t("timetable.courses_load_failed", "Courses could not be loaded.")
          : null
      }
    >
      {model.queries.courses.map((course) => (
        <option key={course.id} value={course.id}>
          {course.code ? `${course.name} (${course.code})` : course.name}
        </option>
      ))}
    </IconSelectField>
  );
}

function courseFallback(model: TimetableController) {
  if (model.queries.coursesLoading) {
    return model.t("common.loading", "Loading...");
  }
  if (model.queries.coursesError) {
    return model.t("timetable.courses_unavailable", "Courses unavailable");
  }
  if (model.queries.courses.length === 0) {
    return model.t("timetable.no_courses", "No courses available");
  }
  return model.t("timetable.select_course", "Select a course");
}

function TeacherRoomFields({ model }: { model: TimetableController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TeacherField model={model} />
      <RoomField model={model} />
    </div>
  );
}

function TeacherField({ model }: { model: TimetableController }) {
  const unavailable =
    model.queries.teachersLoading ||
    model.queries.teachersError ||
    model.queries.teachers.length === 0;

  return (
    <IconSelectField
      id="timetable-teacher"
      label={model.t("common.teacher", "Teacher")}
      icon={<UserRound className="h-4 w-4 text-gray-400" aria-hidden="true" />}
      value={model.formController.form.teacher_id}
      disabled={unavailable}
      fallback={teacherFallback(model)}
      onChange={(value) => model.formController.updateFormField("teacher_id", value)}
      error={
        model.queries.teachersError
          ? model.t("timetable.teachers_load_failed", "Teachers could not be loaded.")
          : null
      }
    >
      {model.queries.teachers.map((teacher) => (
        <option key={teacher.id} value={teacher.id}>
          {teacher.name || teacher.email}
        </option>
      ))}
    </IconSelectField>
  );
}

function teacherFallback(model: TimetableController) {
  if (model.queries.teachersLoading) {
    return model.t("common.loading", "Loading...");
  }
  if (model.queries.teachersError) {
    return model.t("timetable.teachers_unavailable", "Teachers unavailable");
  }
  if (model.queries.teachers.length === 0) {
    return model.t("timetable.no_teachers", "No teachers available");
  }
  return model.t("timetable.select_teacher", "Select a teacher");
}

function RoomField({ model }: { model: TimetableController }) {
  return (
    <IconTextField
      id="timetable-room"
      label={model.t("timetable.room", "Room")}
      icon={<MapPin className="h-4 w-4 text-gray-400" aria-hidden="true" />}
      value={model.formController.form.room}
      onChange={(value) => model.formController.updateFormField("room", value)}
    />
  );
}

function TimeFields({ model }: { model: TimetableController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextField
        id="timetable-start-time"
        label={`${model.t("timetable.start_time", "Start Time")} *`}
        type="time"
        required
        value={model.formController.form.start_time}
        onChange={(value) => model.formController.updateFormField("start_time", value)}
      />
      <TextField
        id="timetable-end-time"
        label={`${model.t("timetable.end_time", "End Time")} *`}
        type="time"
        required
        value={model.formController.form.end_time}
        onChange={(value) => model.formController.updateFormField("end_time", value)}
      />
    </div>
  );
}

function IconSelectField({
  id,
  label,
  icon,
  value,
  disabled,
  fallback,
  error,
  children,
  onChange,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  value: string;
  disabled: boolean;
  fallback: string;
  error: string | null;
  children: ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-s-3 top-1/2 -translate-y-1/2">
          {icon}
        </span>
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className="w-full cursor-pointer rounded-xl border border-gray-200 py-2 ps-9 pe-3 text-sm disabled:opacity-60"
        >
          <option value="">{fallback}</option>
          {children}
        </select>
      </div>
      {error ? <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p> : null}
    </div>
  );
}

function IconTextField({
  id,
  label,
  icon,
  value,
  onChange,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-s-3 top-1/2 -translate-y-1/2">
          {icon}
        </span>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-xl border border-gray-200 py-2 ps-9 pe-3 text-sm"
        />
      </div>
    </div>
  );
}

function TextField({
  id,
  label,
  type,
  required,
  value,
  onChange,
}: {
  id: string;
  label: string;
  type: "time";
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
      />
    </div>
  );
}

function TimetableModalActions({ model }: { model: TimetableController }) {
  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={model.formController.closeModal}
        disabled={model.mutations.saving}
        className="cursor-pointer rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={model.mutations.saving}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {model.mutations.saving ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : null}
        {model.formController.editing
          ? model.t("common.save", "Save")
          : model.t("common.create", "Create")}
      </button>
    </div>
  );
}
