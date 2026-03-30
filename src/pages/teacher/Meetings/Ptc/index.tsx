import { Calendar, Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useCreatePtcSlots,
  useDeletePtcSlot,
  usePtcBookings,
  usePtcSlots,
  useUpdateBookingStatus,
} from "../../../../hooks/teacher/usePtc";

export default function Ptc() {
  const [tab, setTab] = useState<"slots" | "bookings">("slots");
  const [showForm, setShowForm] = useState(false);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [slotDuration, setSlotDuration] = useState(15);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [dateInput, setDateInput] = useState("");

  const { data: slots, isLoading: loadingSlots } = usePtcSlots();
  const { data: bookings, isLoading: loadingBookings } = usePtcBookings();
  const createSlots = useCreatePtcSlots();
  const deleteSlot = useDeletePtcSlot();
  const updateBooking = useUpdateBookingStatus();

  const handleAddDate = () => {
    if (dateInput && !selectedDates.includes(dateInput)) {
      setSelectedDates((p) => [...p, dateInput].sort());
    }
    setDateInput("");
  };

  const handleCreate = () => {
    if (!selectedDates.length) return toast.error("Select at least one date");
    createSlots.mutate(
      {
        dates: selectedDates,
        start_time: startTime,
        end_time: endTime,
        slot_duration_minutes: slotDuration,
      },
      {
        onSuccess: (data) => {
          toast.success(`${data.created} slots created`);
          setShowForm(false);
          setSelectedDates([]);
        },
        onError: () => toast.error("Failed to create slots"),
      },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Parent–Teacher Conferences
              </h1>
              <p className="text-xs text-gray-400">
                Manage conference slots & bookings
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Slots
          </button>
        </div>

        {/* Tab toggle */}
        <div className="flex rounded-xl overflow-hidden border border-gray-200 w-fit">
          {(["slots", "bookings"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-2 text-sm font-medium cursor-pointer transition-colors capitalize ${tab === t ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
            >
              {t}
            </button>
          ))}
        </div>

        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-900">
                Create Availability Slots
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Slot Duration (min)
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={slotDuration}
                  onChange={(e) => setSlotDuration(Number(e.target.value))}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Dates
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                />
                <button
                  onClick={handleAddDate}
                  className="px-3 py-2 rounded-xl bg-gray-100 text-sm text-gray-700 hover:bg-gray-200 cursor-pointer"
                >
                  Add
                </button>
              </div>
              {selectedDates.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {selectedDates.map((d) => (
                    <span
                      key={d}
                      className="flex items-center gap-1 px-2 py-1 bg-indigo-50 text-indigo-600 text-xs rounded-lg"
                    >
                      {d}
                      <button
                        onClick={() =>
                          setSelectedDates((p) => p.filter((x) => x !== d))
                        }
                        className="hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={handleCreate}
              disabled={createSlots.isPending}
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
            >
              {createSlots.isPending && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Create Slots
            </button>
          </div>
        )}

        {tab === "slots" &&
          (loadingSlots ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
          ) : !slots?.length ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
              <Calendar className="w-12 h-12 text-gray-200" />
              <p className="text-sm">No slots created yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {slots.map((s) => (
                <div
                  key={s.id}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm p-3"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-gray-900 text-sm">
                        {s.slot_date}
                      </p>
                      <p className="text-xs text-gray-500">
                        {s.start_time} – {s.end_time}
                      </p>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full ${s.status === "available" ? "bg-green-50 text-green-600" : s.status === "booked" ? "bg-blue-50 text-blue-600" : "bg-red-50 text-red-400"}`}
                      >
                        {s.status}
                      </span>
                    </div>
                    {s.status === "available" && (
                      <button
                        onClick={() =>
                          deleteSlot.mutate(s.id, {
                            onSuccess: () => toast.success("Slot deleted"),
                          })
                        }
                        className="text-red-300 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}

        {tab === "bookings" &&
          (loadingBookings ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
          ) : !bookings?.length ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
              <Calendar className="w-12 h-12 text-gray-200" />
              <p className="text-sm">No bookings yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-medium text-gray-900 text-sm">
                      {b.student_name ?? "Student"}
                    </p>
                    <p className="text-xs text-gray-500">
                      Parent: {b.parent_name ?? "—"}
                    </p>
                    {b.slot_date && (
                      <p className="text-xs text-gray-400">
                        {b.slot_date} · {b.start_time}–{b.end_time}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${b.status === "confirmed" ? "bg-green-50 text-green-600" : b.status === "pending" ? "bg-amber-50 text-amber-600" : "bg-red-50 text-red-400"}`}
                    >
                      {b.status}
                    </span>
                    {b.status === "pending" && (
                      <button
                        onClick={() =>
                          updateBooking.mutate(
                            { id: b.id, status: "confirmed" },
                            { onSuccess: () => toast.success("Confirmed") },
                          )
                        }
                        className="p-1.5 rounded-lg bg-green-50 text-green-600 hover:bg-green-100 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
      </div>
    </motion.div>
  );
}
