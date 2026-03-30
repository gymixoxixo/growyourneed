import {
  Calendar,
  CheckCircle2,
  Clock,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useState } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import {
  ConferenceSlot,
  useBookConference,
  useCancelConference,
  useConferenceSlots,
  useMyConferenceBookings,
} from "../../../hooks/parent/useParentConferences";

function formatTime(t: string | null) {
  if (!t) return "—";
  const [h, m] = t.split(":");
  const hr = parseInt(h, 10);
  const ampm = hr >= 12 ? "PM" : "AM";
  return `${hr % 12 || 12}:${m} ${ampm}`;
}

// ── Slot Card ─────────────────────────────────────────────────────────────────

function SlotCard({ slot }: { slot: ConferenceSlot }) {
  const { data: children = [] } = useParentChildren();
  const { mutate: book, isPending } = useBookConference();
  const [studentId, setStudentId] = useState("");
  const [notes, setNotes] = useState("");
  const [open, setOpen] = useState(false);

  function handleBook() {
    book(
      {
        slot_id: slot.id,
        student_id: studentId || undefined,
        notes: notes || undefined,
      },
      {
        onSuccess: () => {
          toast.success("Slot booked!");
          setOpen(false);
        },
        onError: (e: Error) => toast.error(e.message || "Failed to book slot"),
      },
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all">
      <div className="h-1 bg-cyan-400" />
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="font-semibold text-gray-800 text-sm">
              {slot.teacher_name ?? "Teacher"}
            </p>
            <p className="text-xs text-gray-500">
              {slot.slot_date} · {formatTime(slot.start_time)} –{" "}
              {formatTime(slot.end_time)}
            </p>
            <p className="text-xs text-gray-400">
              {slot.duration_minutes} min session
            </p>
          </div>
          <button
            onClick={() => setOpen((o) => !o)}
            className="shrink-0 flex items-center gap-1 bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-emerald-600 transition cursor-pointer"
          >
            <Calendar className="w-3 h-3" /> Book
          </button>
        </div>
        {open && (
          <div className="space-y-2 border-t border-gray-100 pt-3">
            {children.length > 0 && (
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="">Select child (optional)…</option>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              maxLength={300}
              className="w-full border border-gray-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <div className="flex gap-2">
              <button
                onClick={handleBook}
                disabled={isPending}
                className="flex-1 bg-emerald-500 text-white text-sm font-semibold rounded-xl py-2 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
              >
                {isPending ? "Booking…" : "Confirm Booking"}
              </button>
              <button
                onClick={() => setOpen(false)}
                className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 rounded-xl border border-gray-200 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Available Slots ───────────────────────────────────────────────────────────

function AvailableSlots() {
  const { data: slots = [], isLoading } = useConferenceSlots();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-linear-to-br from-cyan-600 to-teal-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <Calendar className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Book a Conference Slot</h1>
              <p className="text-cyan-200 text-xs">
                {slots.length} slot{slots.length !== 1 ? "s" : ""} available
              </p>
            </div>
          </div>
        </div>
        {slots.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-cyan-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-cyan-100 flex items-center justify-center">
              <Users className="w-7 h-7 text-cyan-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No available slots at this time
            </p>
            <p className="text-xs text-gray-400">
              Check back later for openings
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {slots.map((s) => (
              <SlotCard key={s.id} slot={s} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── My Bookings ───────────────────────────────────────────────────────────────

function MyBookings() {
  const { data: bookings = [], isLoading } = useMyConferenceBookings();
  const { mutate: cancel, isPending } = useCancelConference();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
            <UserCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">My Bookings</h1>
            <p className="text-xs text-gray-400">
              {bookings.length} conference{bookings.length !== 1 ? "s" : ""}{" "}
              booked
            </p>
          </div>
        </div>
        {bookings.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <Clock className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No conference bookings yet
            </p>
            <p className="text-xs text-gray-400">Book a slot to get started</p>
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-gray-800 text-sm">
                    {b.teacher_name ?? "Teacher"}
                  </p>
                  <p className="text-xs text-gray-500">
                    {b.slot_date} · {formatTime(b.start_time)}–
                    {formatTime(b.end_time)}
                  </p>
                  {b.student_name && (
                    <p className="text-xs text-gray-400">
                      For: {b.student_name}
                    </p>
                  )}
                  <span
                    className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${
                      b.status === "booked"
                        ? "bg-emerald-100 text-emerald-700"
                        : b.status === "completed"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
                {b.status === "booked" && (
                  <button
                    onClick={() =>
                      cancel(b.id, {
                        onSuccess: () => toast.success("Booking cancelled"),
                        onError: () => toast.error("Failed to cancel"),
                      })
                    }
                    disabled={isPending}
                    title="Cancel booking"
                    className="p-2 rounded-xl text-red-400 hover:bg-red-50 transition disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {b.status === "completed" && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  book: AvailableSlots,
  "my-bookings": MyBookings,
};

export default function ParentConferences() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "book";
  const ActiveComponent = componentMap[slug] ?? AvailableSlots;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
