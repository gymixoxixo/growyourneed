import { BookOpen, Calendar, Clock, Grid, MapPin, User } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { TimetableSlot } from "../../../hooks/student/useStudentSchedule";
import { useStudentSchedule } from "../../../hooks/student/useStudentSchedule";

// Ã¢â€â‚¬Ã¢â€â‚¬ constants Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const DAY_CONFIG: Record<
  string,
  { from: string; accent: string; light: string }
> = {
  Monday: {
    from: "from-indigo-50",
    accent: "bg-indigo-500",
    light: "bg-indigo-50",
  },
  Tuesday: { from: "from-sky-50", accent: "bg-sky-500", light: "bg-sky-50" },
  Wednesday: {
    from: "from-violet-50",
    accent: "bg-violet-500",
    light: "bg-violet-50",
  },
  Thursday: {
    from: "from-emerald-50",
    accent: "bg-emerald-500",
    light: "bg-emerald-50",
  },
  Friday: {
    from: "from-amber-50",
    accent: "bg-amber-500",
    light: "bg-amber-50",
  },
  Saturday: {
    from: "from-rose-50",
    accent: "bg-rose-500",
    light: "bg-rose-50",
  },
};

function getToday(): string {
  return [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ][new Date().getDay()];
}

// Ã¢â€â‚¬Ã¢â€â‚¬ slot card Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

function SlotCard({ slot, day }: { slot: TimetableSlot; day: string }) {
  const cfg = DAY_CONFIG[day] ?? DAY_CONFIG["Monday"];
  const isToday = day.toLowerCase() === getToday().toLowerCase();
  return (
    <div
      className={`bg-linear-to-br ${cfg.from} to-white border ${isToday ? "border-indigo-200" : "border-gray-100"} rounded-xl p-3.5 flex items-start gap-3 hover:shadow-sm transition-all duration-150`}
    >
      <div
        className={`w-9 h-9 ${cfg.accent} rounded-lg flex items-center justify-center shrink-0 mt-0.5`}
      >
        <BookOpen className="w-4 h-4 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-gray-900 truncate">
          {slot.course_name ?? "Course"}
        </p>
        <div className="flex items-center gap-3 mt-1 flex-wrap text-xs text-gray-500">
          {(slot.start_time || slot.end_time) && (
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {slot.start_time ?? "?"} Ã¢â‚¬“ {slot.end_time ?? "?"}
            </span>
          )}
          {slot.room && (
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {slot.room}
            </span>
          )}
          {slot.teacher_name && (
            <span className="flex items-center gap-1">
              <User className="w-3 h-3" />
              {slot.teacher_name}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// Ã¢â€â‚¬Ã¢â€â‚¬ day column card Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

function DayColumn({ day, slots }: { day: string; slots: TimetableSlot[] }) {
  const cfg = DAY_CONFIG[day] ?? DAY_CONFIG["Monday"];
  const isToday = day.toLowerCase() === getToday().toLowerCase();
  return (
    <div
      className={`rounded-2xl border overflow-hidden ${isToday ? "border-indigo-300 ring-2 ring-indigo-100" : "border-gray-100"}`}
    >
      {/* Day header */}
      <div
        className={`${cfg.accent} px-4 py-3 flex items-center justify-between`}
      >
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-white/80" />
          <span className="text-sm font-bold text-white">{day}</span>
        </div>
        <div className="flex items-center gap-2">
          {isToday && (
            <span className="text-xs font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">
              Today
            </span>
          )}
          <span className="text-xs text-white/70">
            {slots.length} class{slots.length !== 1 ? "es" : ""}
          </span>
        </div>
      </div>
      {/* Slots */}
      <div className={`p-3 space-y-2 ${cfg.from} bg-linear-to-b to-white`}>
        {slots.length === 0 ? (
          <div className="py-6 text-center text-xs text-gray-400">
            No classes
          </div>
        ) : (
          slots.map((s: TimetableSlot) => (
            <SlotCard key={s.id} slot={s} day={day} />
          ))
        )}
      </div>
    </div>
  );
}

function SkeletonDay() {
  return (
    <div className="rounded-2xl border border-gray-100 overflow-hidden animate-pulse">
      <div className="h-11 bg-gray-200" />
      <div className="p-3 space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 bg-gray-100 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// Ã¢â€â‚¬Ã¢â€â‚¬ sub-pages Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

function WeekView() {
  const { data: slots, isLoading } = useStudentSchedule();
  const [showEmpty, setShowEmpty] = useState(false);

  const byDay = useMemo(
    () =>
      DAYS.reduce<Record<string, TimetableSlot[]>>((acc, day) => {
        acc[day] = (slots ?? []).filter(
          (s) => s.day_of_week?.toLowerCase() === day.toLowerCase(),
        );
        return acc;
      }, {}),
    [slots],
  );

  const activeDays = showEmpty ? DAYS : DAYS.filter((d) => byDay[d].length > 0);
  const totalSlots = (slots ?? []).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Week View</h1>
              <p className="text-xs text-gray-400 mt-0.5">
                {totalSlots} classes scheduled · Today is {getToday()}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowEmpty(!showEmpty)}
            className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-xl hover:bg-indigo-100 transition-colors self-start sm:self-auto"
          >
            {showEmpty ? "Hide empty days" : "Show empty days"}
          </button>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Total Classes",
              value: totalSlots,
              accent: "bg-indigo-500",
              from: "from-indigo-50",
            },
            {
              label: "Active Days",
              value: DAYS.filter((d) => byDay[d].length > 0).length,
              accent: "bg-emerald-500",
              from: "from-emerald-50",
            },
            {
              label: "Today",
              value: byDay[getToday()]?.length ?? 0,
              accent: "bg-amber-500",
              from: "from-amber-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className={`bg-linear-to-br ${s.from} to-white border border-gray-100 rounded-2xl p-4 flex items-center gap-3`}
            >
              <div
                className={`w-8 h-8 ${s.accent} rounded-xl flex items-center justify-center shrink-0`}
              >
                <Grid className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonDay key={i} />
            ))}
          </div>
        ) : activeDays.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Calendar className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No classes scheduled
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeDays.map((day) => (
              <DayColumn key={day} day={day} slots={byDay[day]} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ClassSchedule() {
  const { data: slots, isLoading } = useStudentSchedule();
  const allSlots = useMemo(
    () =>
      [...(slots ?? [])].sort((a, b) => {
        const dayA = DAYS.indexOf(a.day_of_week ?? "");
        const dayB = DAYS.indexOf(b.day_of_week ?? "");
        if (dayA !== dayB) return dayA - dayB;
        return (a.start_time ?? "").localeCompare(b.start_time ?? "");
      }),
    [slots],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-violet-500 rounded-xl flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Class Schedule</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              All scheduled classes
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-16 bg-white rounded-2xl border border-gray-100 animate-pulse"
              />
            ))}
          </div>
        ) : allSlots.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <BookOpen className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No schedule available
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {allSlots.map((s: TimetableSlot) => {
              const cfg =
                DAY_CONFIG[s.day_of_week ?? ""] ?? DAY_CONFIG["Monday"];
              const isToday =
                (s.day_of_week ?? "").toLowerCase() ===
                getToday().toLowerCase();
              return (
                <div
                  key={s.id}
                  className={`bg-white border ${isToday ? "border-indigo-200 border-l-4 border-l-indigo-500" : "border-gray-100"} rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all`}
                >
                  <div
                    className={`w-10 h-10 ${cfg.accent} rounded-xl flex items-center justify-center shrink-0`}
                  >
                    <BookOpen className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {s.course_name ?? "Course"}
                    </p>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500 flex-wrap">
                      <span className="font-medium text-indigo-600">
                        {s.day_of_week}
                      </span>
                      {s.start_time && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {s.start_time}
                          {s.end_time ? ` Ã¢â‚¬“ ${s.end_time}` : ""}
                        </span>
                      )}
                      {s.room && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {s.room}
                        </span>
                      )}
                      {s.teacher_name && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {s.teacher_name}
                        </span>
                      )}
                    </div>
                  </div>
                  {isToday && (
                    <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full shrink-0">
                      Today
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Ã¢â€â‚¬Ã¢â€â‚¬ router Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

const componentMap: Record<string, React.ComponentType> = {
  "week-view": WeekView,
  "class-schedule": ClassSchedule,
};

export default function StudentTimetable() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/timetable/week-view", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
