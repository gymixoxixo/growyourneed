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
import { useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { AdminTimetableDay } from "../../../../../shared/admin-timetable";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import {
  useCreateTimetableSlot,
  useDeleteTimetableSlot,
  useTimetable,
  useUpdateTimetableSlot,
  type CreateTimetableSlotPayload,
  type TimetableSlot,
} from "../../../../hooks/admin-school/useTimetable";
import { useUsers } from "../../../../hooks/admin-school/useUsers";

const DAYS: AdminTimetableDay[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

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

const slotColors = [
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
  if (!courseId) return "bg-gray-50 border-gray-200 text-gray-800";
  let hash = 0;
  for (let i = 0; i < courseId.length; i += 1) {
    hash = (hash << 5) - hash + courseId.charCodeAt(i);
  }
  return slotColors[Math.abs(hash) % slotColors.length];
}

function slotCourseLabel(slot: TimetableSlot): string {
  if (slot.course_name && slot.course_code) {
    return `${slot.course_name} (${slot.course_code})`;
  }
  return slot.course_name ?? slot.course_code ?? slot.course_id ?? "No Course";
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

export default function Timetable() {
  const { t } = useTranslation();
  const {
    data: slots,
    isLoading,
    isError,
    refetch,
  } = useTimetable();
  const {
    data: courses,
    isLoading: coursesLoading,
    isError: coursesError,
  } = useCourses();
  const {
    data: teachersResponse,
    isLoading: teachersLoading,
    isError: teachersError,
  } = useUsers({
    role: "teacher",
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const createSlot = useCreateTimetableSlot();
  const updateSlot = useUpdateTimetableSlot();
  const deleteSlot = useDeleteTimetableSlot();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<TimetableSlot | null>(null);
  const [form, setForm] = useState<TimetableForm>(() => initialForm());
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const grid = useMemo(() => {
    const slotsByCell: Record<string, TimetableSlot> = {};
    for (const slot of slots ?? []) {
      slotsByCell[`${slot.day_of_week}-${slot.period}`] = slot;
    }
    return slotsByCell;
  }, [slots]);

  const ttStats = useMemo(() => {
    const totalSlots = slots?.length ?? 0;
    const uniqueCourses = new Set(
      slots?.map((slot) => slot.course_id).filter(Boolean),
    ).size;
    const daysUsed = new Set(slots?.map((slot) => slot.day_of_week)).size;
    return { totalSlots, uniqueCourses, daysUsed };
  }, [slots]);

  const coursesList = courses ?? [];
  const teachers = teachersResponse?.data ?? [];
  const saving = createSlot.isPending || updateSlot.isPending;
  const courseSelectUnavailable =
    coursesLoading || coursesError || coursesList.length === 0;
  const teacherSelectUnavailable =
    teachersLoading || teachersError || teachers.length === 0;

  const openCreate = (day?: AdminTimetableDay, period?: number) => {
    setEditing(null);
    setForm(initialForm(day, period));
    setShowModal(true);
  };

  const openEdit = (slot: TimetableSlot) => {
    setEditing(slot);
    setForm(formFromSlot(slot));
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditing(null);
    setForm(initialForm());
  };

  const buildPayload = (): CreateTimetableSlotPayload | null => {
    if (!form.day_of_week || !form.period || !form.start_time || !form.end_time) {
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
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildPayload();
    if (!payload) return;

    if (editing) {
      updateSlot.mutate(
        { id: editing.id, ...payload },
        {
          onSuccess: () => {
            toast.success(t("timetable.slot_updated", "Slot updated"));
            closeModal();
          },
          onError: (error) =>
            toast.error(
              errorMessage(
                error,
                t("timetable.save_failed", "Failed to save timetable slot"),
              ),
            ),
        },
      );
      return;
    }

    createSlot.mutate(payload, {
      onSuccess: () => {
        toast.success(t("timetable.slot_created", "Slot created"));
        closeModal();
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t("timetable.save_failed", "Failed to save timetable slot"),
          ),
        ),
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteSlot.mutate(deleteTarget, {
      onSuccess: () => {
        toast.success(t("timetable.slot_deleted", "Slot deleted"));
        setDeleteTarget(null);
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t("timetable.delete_failed", "Failed to delete timetable slot"),
          ),
        ),
    });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-4 p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-gray-900">
            {t("timetable.builder", "Timetable Builder")}
          </h2>
          <button
            onClick={() => openCreate()}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("timetable.add_slot", "Add Slot")}
          </button>
        </div>
        <SummaryChipStrip
          items={[
            {
              key: "slots",
              label: t("timetable.total_slots", "Total Slots"),
              value: ttStats.totalSlots,
              icon: Clock,
              surfaceClassName: "border-indigo-100/80",
              iconContainerClassName:
                "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
              iconClassName: "text-indigo-600",
            },
            {
              key: "courses",
              label: t("common.courses", "Courses"),
              value: ttStats.uniqueCourses,
              icon: Calendar,
              surfaceClassName: "border-emerald-100/80",
              iconContainerClassName:
                "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
              iconClassName: "text-emerald-600",
            },
            {
              key: "days",
              label: t("timetable.days_active", "Days Active"),
              value: `${ttStats.daysUsed} / 5`,
              icon: Calendar,
              surfaceClassName: "border-violet-100/80",
              iconContainerClassName:
                "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
              iconClassName: "text-violet-600",
            },
          ]}
        />
      </div>

      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="w-20 py-3 px-3 text-xs font-semibold text-gray-500 uppercase bg-gray-50/80 border-b border-e sticky top-0 inset-s-0 z-20">
                {t("timetable.period", "Period")}
              </th>
              {DAYS.map((day) => (
                <th
                  key={day}
                  className="py-3 px-3 text-xs font-semibold text-gray-500 uppercase bg-gray-50/80 border-b sticky top-0 z-10 min-w-35"
                >
                  {t(`timetable.day_${day}`, DAY_LABELS[day])}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((period, periodIndex) => (
              <tr key={period}>
                <td className="py-2 px-3 border-e bg-gray-50/50 sticky inset-s-0 z-10">
                  <div className="text-sm font-bold text-gray-700">
                    P{period}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    {PERIOD_TIMES[periodIndex]}
                  </div>
                </td>
                {DAYS.map((day) => {
                  const slot = grid[`${day}-${period}`];
                  const color = slot ? getSlotColor(slot.course_id) : "";
                  return (
                    <td
                      key={day}
                      className="py-1 px-1 min-h-15 border-b border-e/50"
                    >
                      {slot ? (
                        <div
                          className={`relative group rounded-lg border p-2 h-full cursor-pointer ${color} hover:shadow-sm transition-shadow`}
                          onClick={() => openEdit(slot)}
                        >
                          <p className="text-xs font-bold truncate">
                            {slotCourseLabel(slot)}
                          </p>
                          <p className="text-[10px] mt-0.5 opacity-70 truncate">
                            {slot.teacher_name ??
                              slot.teacher_id ??
                              t("timetable.no_teacher", "No teacher")}
                          </p>
                          {slot.room && (
                            <p className="text-[10px] opacity-50 truncate">
                              {slot.room}
                            </p>
                          )}
                          <div className="absolute top-1 inset-e-1 opacity-0 group-hover:opacity-100 flex gap-1">
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                openEdit(slot);
                              }}
                              className="p-0.5 hover:bg-white/50 rounded cursor-pointer"
                              aria-label={t("common.edit", "Edit")}
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleteTarget(slot.id);
                              }}
                              className="p-0.5 hover:bg-white/50 rounded cursor-pointer"
                              aria-label={t("common.delete", "Delete")}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => openCreate(day, period)}
                          className="w-full h-13 rounded-lg border border-dashed border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors cursor-pointer flex items-center justify-center"
                          aria-label={t("timetable.add_slot", "Add Slot")}
                        >
                          <Plus className="w-3 h-3 text-gray-300" />
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-md"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editing
                  ? t("timetable.edit_slot", "Edit Timetable Slot")
                  : t("timetable.new_slot", "New Timetable Slot")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("timetable.day", "Day")} *
                  </label>
                  <select
                    required
                    value={form.day_of_week}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        day_of_week: toTimetableDay(event.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="">
                      {t("timetable.select_day", "Select Day")}
                    </option>
                    {DAYS.map((day) => (
                      <option key={day} value={day}>
                        {t(`timetable.day_${day}`, DAY_LABELS[day])}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("timetable.period", "Period")} *
                  </label>
                  <select
                    required
                    value={form.period}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        period: event.target.value
                          ? Number(event.target.value)
                          : "",
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="">
                      {t("timetable.select_period", "Select")}
                    </option>
                    {PERIODS.map((period) => (
                      <option key={period} value={period}>
                        {period}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.course", "Course")}
                </label>
                <div className="relative">
                  <BookOpen className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={form.course_id}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        course_id: event.target.value,
                      }))
                    }
                    disabled={courseSelectUnavailable}
                    className="w-full ps-9 pe-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer disabled:opacity-60"
                  >
                    <option value="">
                      {coursesLoading
                        ? t("common.loading", "Loading...")
                        : coursesError
                          ? t("timetable.courses_unavailable", "Courses unavailable")
                          : coursesList.length === 0
                            ? t("timetable.no_courses", "No courses available")
                            : t("timetable.select_course", "Select a course")}
                    </option>
                    {coursesList.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.code
                          ? `${course.name} (${course.code})`
                          : course.name}
                      </option>
                    ))}
                  </select>
                </div>
                {coursesError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {t(
                      "timetable.courses_load_failed",
                      "Courses could not be loaded.",
                    )}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.teacher", "Teacher")}
                  </label>
                  <div className="relative">
                    <UserRound className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <select
                      value={form.teacher_id}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          teacher_id: event.target.value,
                        }))
                      }
                      disabled={teacherSelectUnavailable}
                      className="w-full ps-9 pe-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer disabled:opacity-60"
                    >
                      <option value="">
                        {teachersLoading
                          ? t("common.loading", "Loading...")
                          : teachersError
                            ? t("timetable.teachers_unavailable", "Teachers unavailable")
                            : teachers.length === 0
                              ? t("timetable.no_teachers", "No teachers available")
                              : t("timetable.select_teacher", "Select a teacher")}
                      </option>
                      {teachers.map((teacher) => (
                        <option key={teacher.id} value={teacher.id}>
                          {teacher.name || teacher.email}
                        </option>
                      ))}
                    </select>
                  </div>
                  {teachersError && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">
                      {t(
                        "timetable.teachers_load_failed",
                        "Teachers could not be loaded.",
                      )}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("timetable.room", "Room")}
                  </label>
                  <div className="relative">
                    <MapPin className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      value={form.room}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          room: event.target.value,
                        }))
                      }
                      className="w-full ps-9 pe-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("timetable.start_time", "Start Time")} *
                  </label>
                  <input
                    type="time"
                    required
                    value={form.start_time}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        start_time: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("timetable.end_time", "End Time")} *
                  </label>
                  <input
                    type="time"
                    required
                    value={form.end_time}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        end_time: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editing ? t("common.save", "Save") : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("timetable.remove_slot", "Remove Slot")}
        message={t(
          "timetable.remove_slot_message",
          "This will remove this timetable slot.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={deleteSlot.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
