import { Calendar, Loader2, MapPin } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import {
  useTeacherWeekSchedule,
  type TimetableSlot,
} from "../../../../hooks/teacher/useTeacherSchedule";

interface TimetableSlotWithCourse extends TimetableSlot {
  course_name?: string | null;
  course_code?: string | null;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
type Day = (typeof DAYS)[number];

const DAY_ABBR: Record<Day, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
};

const COURSE_COLORS: {
  bg: string;
  border: string;
  text: string;
  badge: string;
}[] = [
  {
    bg: "bg-indigo-50",
    border: "border-s-indigo-400",
    text: "text-indigo-700",
    badge: "bg-indigo-100 text-indigo-600",
  },
  {
    bg: "bg-violet-50",
    border: "border-s-violet-400",
    text: "text-violet-700",
    badge: "bg-violet-100 text-violet-600",
  },
  {
    bg: "bg-blue-50",
    border: "border-s-blue-400",
    text: "text-blue-700",
    badge: "bg-blue-100 text-blue-600",
  },
  {
    bg: "bg-emerald-50",
    border: "border-s-emerald-400",
    text: "text-emerald-700",
    badge: "bg-emerald-100 text-emerald-600",
  },
  {
    bg: "bg-amber-50",
    border: "border-s-amber-400",
    text: "text-amber-700",
    badge: "bg-amber-100 text-amber-600",
  },
  {
    bg: "bg-rose-50",
    border: "border-s-rose-400",
    text: "text-rose-700",
    badge: "bg-rose-100 text-rose-600",
  },
  {
    bg: "bg-cyan-50",
    border: "border-s-cyan-400",
    text: "text-cyan-700",
    badge: "bg-cyan-100 text-cyan-600",
  },
  {
    bg: "bg-teal-50",
    border: "border-s-teal-400",
    text: "text-teal-700",
    badge: "bg-teal-100 text-teal-600",
  },
];

function courseColor(courseId: string | null) {
  if (!courseId) return COURSE_COLORS[0];
  const n = courseId.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return COURSE_COLORS[n % COURSE_COLORS.length];
}

function formatTime(t: string | null | undefined): string {
  if (!t) return "—";
  try {
    const [h, m] = t.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ampm}`;
  } catch {
    return t;
  }
}

function todayDayName(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "long" });
}

export default function MyTimetable() {
  const { schedule, isLoading, isError } = useTeacherWeekSchedule();
  const today = todayDayName();
  const validToday = (DAYS as readonly string[]).includes(today)
    ? (today as Day)
    : "Monday";
  const [activeDay, setActiveDay] = useState<Day>(validToday);

  const daySlots = ((schedule[activeDay] ?? []) as TimetableSlotWithCourse[])
    .slice()
    .sort((a, b) => (a.period ?? 0) - (b.period ?? 0));

  const totalClasses = DAYS.reduce(
    (sum, d) => sum + (schedule[d]?.length ?? 0),
    0,
  );
  const maxDayCount = Math.max(...DAYS.map((d) => schedule[d]?.length ?? 0), 1);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3 text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
          <p className="text-sm">Loading timetable…</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-gray-400">
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Failed to load timetable</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">My Timetable</h1>
              <p className="text-xs text-gray-400">
                {totalClasses} scheduled{" "}
                {totalClasses === 1 ? "class" : "classes"} this week
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-semibold">
            {today}
          </span>
        </div>

        {/* Day selector tabs */}
        <div className="flex gap-2">
          {DAYS.map((day) => {
            const count = schedule[day]?.length ?? 0;
            const isToday = day === today;
            const isActive = day === activeDay;
            return (
              <button
                key={day}
                onClick={() => setActiveDay(day)}
                className={`flex-1 px-2 py-2.5 rounded-xl text-center transition-all cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : isToday
                      ? "bg-indigo-50 text-indigo-600 border border-indigo-200"
                      : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <p className="text-sm font-semibold">{DAY_ABBR[day]}</p>
                <p
                  className={`text-xs mt-0.5 ${isActive ? "text-indigo-200" : "text-gray-400"}`}
                >
                  {count}
                </p>
              </button>
            );
          })}
        </div>

        {/* Daily schedule */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700">{activeDay}</h2>
            {activeDay === today && (
              <span className="px-2 py-0.5 bg-indigo-100 text-indigo-600 rounded-lg text-xs font-medium">
                Today
              </span>
            )}
          </div>

          {daySlots.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Calendar className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium">No classes on {activeDay}</p>
              <p className="text-xs mt-1 text-gray-300">Enjoy your free day!</p>
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {daySlots.map((slot, idx) => {
                const color = courseColor(slot.course_id);
                return (
                  <div
                    key={slot.id}
                    className={`flex items-stretch border-s-4 ${color.border} ${color.bg} rounded-xl transition-all hover:shadow-sm`}
                  >
                    {/* Period number */}
                    <div className="flex items-center justify-center w-12 shrink-0">
                      <span
                        className={`text-lg font-bold ${color.text} opacity-40`}
                      >
                        {slot.period ?? idx + 1}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className={`font-semibold text-sm ${color.text}`}>
                            {slot.course_name ?? slot.course_id ?? "Class"}
                          </p>
                          {slot.course_code && (
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-xs font-medium ${color.badge}`}
                            >
                              {slot.course_code}
                            </span>
                          )}
                        </div>
                        <div className="text-end shrink-0">
                          <p className={`text-xs font-semibold ${color.text}`}>
                            {formatTime(slot.start_time)}
                          </p>
                          <p className="text-xs text-gray-400">
                            to {formatTime(slot.end_time)}
                          </p>
                        </div>
                      </div>
                      {slot.room && (
                        <p className="flex items-center gap-1 text-xs text-gray-500 mt-1.5">
                          <MapPin className="w-3 h-3" /> {slot.room}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Weekly overview bar chart */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
            Weekly Overview
          </h3>
          <div className="flex items-end gap-2 h-14">
            {DAYS.map((day) => {
              const count = schedule[day]?.length ?? 0;
              const heightPct = (count / maxDayCount) * 100;
              return (
                <div
                  key={day}
                  className="flex-1 flex flex-col items-center gap-1"
                >
                  <span className="text-xs text-gray-400">
                    {count > 0 ? count : ""}
                  </span>
                  <div className="relative w-full flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        day === activeDay
                          ? "bg-indigo-500"
                          : day === today
                            ? "bg-indigo-200"
                            : "bg-gray-100"
                      }`}
                      style={{ height: count > 0 ? `${heightPct}%` : "3px" }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-400">
                    {DAY_ABBR[day]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
