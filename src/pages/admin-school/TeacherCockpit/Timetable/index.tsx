import { Calendar, Clock, Loader2, Plus, X } from "lucide-react";
import { motion } from "motion/react";
import React, { useMemo, useState } from "react";
import toast from "react-hot-toast";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCreateTimetableSlot,
  useDeleteTimetableSlot,
  useTimetable,
  useUpdateTimetableSlot,
  type CreateTimetableSlotPayload,
  type TimetableSlot,
} from "../../../../hooks/admin-school/useTimetable";
import type { ApiError } from "../../../../types";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const;
const DAY_LABELS: Record<string, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
};
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];
const PERIOD_TIMES = [
  "8:00–8:45",
  "8:50–9:35",
  "9:40–10:25",
  "10:40–11:25",
  "11:30–12:15",
  "13:00–13:45",
  "13:50–14:35",
  "14:40–15:25",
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

function getSlotColor(courseId: string | null): string {
  if (!courseId) return "bg-gray-50 border-gray-200 text-gray-800";
  let hash = 0;
  for (let i = 0; i < courseId.length; i++)
    hash = (hash << 5) - hash + courseId.charCodeAt(i);
  return slotColors[Math.abs(hash) % slotColors.length];
}

export default function Timetable() {
  const { data: slots, isLoading, isError } = useTimetable();
  const createSlot = useCreateTimetableSlot();
  const updateSlot = useUpdateTimetableSlot();
  const deleteSlot = useDeleteTimetableSlot();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<TimetableSlot | null>(null);
  const [prefillDay, setPrefillDay] = useState("");
  const [prefillPeriod, setPrefillPeriod] = useState<number | "">("");

  // Build grid lookup: day+period → slot
  const grid = useMemo(() => {
    const m: Record<string, TimetableSlot> = {};
    for (const s of slots ?? []) m[`${s.day_of_week}-${s.period}`] = s;
    return m;
  }, [slots]);

  const ttStats = useMemo(() => {
    const totalSlots = slots?.length ?? 0;
    const uniqueCourses = new Set(
      slots?.map((s) => s.course_id).filter(Boolean),
    ).size;
    const daysUsed = new Set(slots?.map((s) => s.day_of_week)).size;
    return { totalSlots, uniqueCourses, daysUsed };
  }, [slots]);

  const openCreate = (day?: string, period?: number) => {
    setEditing(null);
    setPrefillDay(day || "");
    setPrefillPeriod(period ?? "");
    setShowModal(true);
  };
  const openEdit = (s: TimetableSlot) => {
    setEditing(s);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: CreateTimetableSlotPayload = {
      day_of_week: fd.get("day_of_week") as string,
      period: parseInt(fd.get("period") as string, 10),
      start_time: fd.get("start_time") as string,
      end_time: fd.get("end_time") as string,
      course_id: (fd.get("course_id") as string) || undefined,
      teacher_id: (fd.get("teacher_id") as string) || undefined,
      room: (fd.get("room") as string) || undefined,
    };
    try {
      if (editing) {
        await updateSlot.mutateAsync({ id: editing.id, ...payload });
        toast.success("Slot updated");
      } else {
        await createSlot.mutateAsync(payload);
        toast.success("Slot created");
      }
      setShowModal(false);
    } catch (err) {
      const msg =
        (err as ApiError)?.response?.data?.message || "Failed to save";
      toast.error(msg);
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSlot.mutateAsync(deleteTarget);
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleteTarget(null);
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6 gap-2 md:gap-3"
    >
      {/* Bento Stats Row */}
      <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-2 md:gap-3 shrink-0">
        <div className="col-span-4 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-indigo-50 rounded-full blur-3xl opacity-60" />
          <div className="flex items-center justify-between relative">
            <div>
              <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                Total Slots
              </p>
              <p className="text-xl lg:text-2xl font-light tracking-tighter text-gray-900 mt-0.5">
                {ttStats.totalSlots}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-5 h-5 text-indigo-600" />
            </div>
          </div>
        </div>
        <div className="col-span-3 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-emerald-50 rounded-full blur-3xl opacity-60" />
          <div className="flex items-center justify-between relative">
            <div>
              <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                Courses
              </p>
              <p className="text-xl lg:text-2xl font-light tracking-tighter text-gray-900 mt-0.5">
                {ttStats.uniqueCourses}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Calendar className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
        </div>
        <div className="col-span-5 bg-linear-to-br from-[#4F46E5] to-[#7C3AED] shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-white/10 rounded-full blur-3xl" />
          <div className="relative">
            <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-white/70 font-medium">
              Days Active
            </p>
            <p className="text-lg lg:text-xl font-light tracking-tighter text-white">
              {ttStats.daysUsed} / 5
            </p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">Timetable Builder</h2>
        <button
          onClick={() => openCreate()}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Slot
        </button>
      </div>

      {/* Timetable Grid */}
      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="w-20 py-3 px-3 text-xs font-semibold text-gray-500 uppercase bg-gray-50/80 border-b border-e sticky top-0 inset-s-0 z-20">
                Period
              </th>
              {DAYS.map((day) => (
                <th
                  key={day}
                  className="py-3 px-3 text-xs font-semibold text-gray-500 uppercase bg-gray-50/80 border-b sticky top-0 z-10 min-w-35"
                >
                  {DAY_LABELS[day]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((period, pi) => (
              <tr key={period}>
                <td className="py-2 px-3 border-e bg-gray-50/50 sticky inset-s-0 z-10">
                  <div className="text-sm font-bold text-gray-700">
                    P{period}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    {PERIOD_TIMES[pi]}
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
                            {slot.course_id || "No Course"}
                          </p>
                          {slot.teacher_id && (
                            <p className="text-[10px] mt-0.5 opacity-70 truncate">
                              {slot.teacher_id}
                            </p>
                          )}
                          {slot.room && (
                            <p className="text-[10px] opacity-50">
                              {slot.room}
                            </p>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(slot.id);
                            }}
                            className="absolute top-1 inset-e-1 opacity-0 group-hover:opacity-100 p-0.5 hover:bg-white/50 rounded cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => openCreate(day, period)}
                          className="w-full h-13 rounded-lg border border-dashed border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors cursor-pointer flex items-center justify-center"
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
                {editing ? "Edit" : "New"} Timetable Slot
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Day *
                  </label>
                  <select
                    name="day_of_week"
                    required
                    defaultValue={editing?.day_of_week || prefillDay}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="">Select Day</option>
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {DAY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Period *
                  </label>
                  <select
                    name="period"
                    required
                    defaultValue={editing?.period ?? prefillPeriod}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="">Select</option>
                    {PERIODS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Course ID
                </label>
                <input
                  name="course_id"
                  defaultValue={editing?.course_id ?? ""}
                  placeholder="e.g. MATH-101"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Teacher ID
                  </label>
                  <input
                    name="teacher_id"
                    defaultValue={editing?.teacher_id ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Room
                  </label>
                  <input
                    name="room"
                    defaultValue={editing?.room ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Start Time *
                  </label>
                  <input
                    name="start_time"
                    type="time"
                    required
                    defaultValue={editing?.start_time}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    End Time *
                  </label>
                  <input
                    name="end_time"
                    type="time"
                    required
                    defaultValue={editing?.end_time}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createSlot.isPending || updateSlot.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editing ? "Save" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Remove Slot"
        message="Are you sure you want to remove this timetable slot?"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
