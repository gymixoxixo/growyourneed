import { Calendar, ChevronLeft, ChevronRight, Clock, Loader2, MapPin } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import { useSchedule } from "../../../../hooks/admin-school/useSchedule";
import type { Course, ScheduleEntry } from "../../../../types";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const;
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const HOURS = Array.from({ length: 10 }, (_, i) => i + 8); // 8 AM to 5 PM
const COURSE_COLORS = [
  "bg-indigo-100 border-indigo-300 text-indigo-800",
  "bg-emerald-100 border-emerald-300 text-emerald-800",
  "bg-amber-100 border-amber-300 text-amber-800",
  "bg-rose-100 border-rose-300 text-rose-800",
  "bg-purple-100 border-purple-300 text-purple-800",
  "bg-blue-100 border-blue-300 text-blue-800",
  "bg-teal-100 border-teal-300 text-teal-800",
  "bg-orange-100 border-orange-300 text-orange-800",
];

function parseTime(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h + (m || 0) / 60;
}

export default function Schedule() {
  const { t } = useTranslation();
  const { data: scheduleItems, isLoading, isError } = useSchedule();
  const { data: courses } = useCourses();
  const [view, setView] = useState<"Day" | "Week">("Week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(0);

  const courseMap = useMemo(() => {
    const m = new Map<string, Course>();
    for (const course of courses ?? []) {
      m.set(course.id, course);
    }
    return m;
  }, [courses]);

  const colorMap = useMemo(() => {
    const m = new Map<string, string>();
    const courseIds = Array.from(
      new Set((scheduleItems ?? []).flatMap((entry) => (entry.course_id ? [entry.course_id] : []))),
    );
    for (const [index, id] of courseIds.entries()) {
      m.set(id, COURSE_COLORS[index % COURSE_COLORS.length]);
    }
    return m;
  }, [scheduleItems]);

  const getWeekRange = () => {
    const now = new Date();
    now.setDate(now.getDate() + weekOffset * 7);
    const day = now.getDay();
    const mon = new Date(now);
    mon.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return `${mon.toLocaleDateString("en-US", { month: "long", day: "numeric" })} - ${sun.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
  };

  const todayDay = new Date().getDay();
  const todayIdx = todayDay === 0 ? 6 : todayDay - 1;

  const getEntriesForDay = (dayIdx: number): ScheduleEntry[] => {
    const dayName = DAYS[dayIdx];
    return (scheduleItems || []).filter((e) => e.day_of_week === dayName);
  };

  const renderWeekGrid = () => (
    <div className="flex-1 min-h-0 overflow-auto">
      <div className="min-w-175">
        {/* Header row */}
        <div className="grid grid-cols-[60px_repeat(5,1fr)] border-b border-gray-200 sticky top-0 bg-white z-10">
          <div className="p-2" />
          {DAY_LABELS.map((d, i) => (
            <div
              key={d}
              className={`p-3 text-center text-sm font-bold ${i === todayIdx ? "text-indigo-600 bg-indigo-50/50" : "text-gray-700"}`}
            >
              {d}
              {i === todayIdx && (
                <span className="block text-[10px] text-indigo-500 font-medium">Today</span>
              )}
            </div>
          ))}
        </div>
        {/* Time grid */}
        {HOURS.map((hour) => (
          <div
            key={hour}
            className="grid grid-cols-[60px_repeat(5,1fr)] border-b border-gray-100 min-h-15"
          >
            <div className="p-2 text-xs text-gray-400 font-medium text-end pe-3 pt-1">
              {hour}:00
            </div>
            {DAYS.map((day, di) => {
              const entries = (scheduleItems || []).filter((e) => {
                if (e.day_of_week !== day) return false;
                const start = parseTime(e.start_time);
                return Math.floor(start) === hour;
              });
              return (
                <div
                  key={day}
                  className={`border-s border-gray-100 p-1 relative ${di === todayIdx ? "bg-indigo-50/30" : ""}`}
                >
                  {entries.map((entry) => {
                    const startH = parseTime(entry.start_time);
                    const endH = parseTime(entry.end_time);
                    const duration = endH - startH;
                    const course = courseMap.get(entry.course_id || "");
                    const color = colorMap.get(entry.course_id || "") || COURSE_COLORS[0];
                    return (
                      <div
                        key={entry.id}
                        className={`p-2 rounded-lg border text-xs mb-1 ${color}`}
                        style={{
                          minHeight: `${Math.max(duration * 50, 40)}px`,
                        }}
                      >
                        <p className="font-bold truncate">
                          {course?.name || `Course ${(entry.course_id || "").slice(0, 6)}`}
                        </p>
                        <p className="opacity-75">
                          {entry.start_time} - {entry.end_time}
                        </p>
                        {entry.room && (
                          <p className="opacity-60 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {entry.room}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  const renderDayView = () => {
    const entries = getEntriesForDay(selectedDay).sort(
      (a, b) => parseTime(a.start_time) - parseTime(b.start_time),
    );
    return (
      <div className="flex-1 min-h-0 overflow-auto">
        <div className="flex gap-2 mb-4 shrink-0">
          {DAY_LABELS.map((d, i) => (
            <button
              type="button"
              key={d}
              onClick={() => setSelectedDay(i)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${selectedDay === i ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {d}
            </button>
          ))}
        </div>
        {entries.length === 0 ? (
          <div className="py-16 text-center text-gray-400 italic border border-dashed rounded-3xl">
            No classes scheduled for {DAY_LABELS[selectedDay]}.
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => {
              const course = courseMap.get(entry.course_id || "");
              const color = colorMap.get(entry.course_id || "") || COURSE_COLORS[0];
              return (
                <div
                  key={entry.id}
                  className={`p-5 rounded-2xl border-2 ${color} flex items-center justify-between`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-white/60 flex items-center justify-center">
                      <Clock className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-bold text-base">
                        {course?.name || `Course ${(entry.course_id || "").slice(0, 6)}`}
                      </h4>
                      <p className="text-sm opacity-75">
                        {course?.code || ""} {course?.credits ? `• ${course.credits} credits` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-end">
                    <p className="font-bold text-sm">
                      {entry.start_time} - {entry.end_time}
                    </p>
                    {entry.room && (
                      <p className="text-xs opacity-60 flex items-center gap-1 justify-end mt-1">
                        <MapPin className="w-3 h-3" />
                        {entry.room}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Inline Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {[
          { key: "Week" as const, label: t("student.week"), icon: Calendar },
          { key: "Day" as const, label: t("student.today"), icon: Clock },
        ].map((tab) => (
          <button
            type="button"
            key={tab.key}
            onClick={() => setView(tab.key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              view === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h2 className="text-2xl font-bold text-gray-900">{t("student.academic_schedule")}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label={t("student.previous_week", "Previous week")}
              className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-gray-700 mx-2">{getWeekRange()}</span>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              aria-label={t("student.next_week", "Next week")}
              className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-3 mb-4 shrink-0 flex-wrap">
          <div className="px-4 py-2 bg-indigo-50 rounded-xl text-sm">
            <span className="font-bold text-indigo-700">{scheduleItems?.length || 0}</span>{" "}
            <span className="text-indigo-500">total classes</span>
          </div>
          <div className="px-4 py-2 bg-emerald-50 rounded-xl text-sm">
            <span className="font-bold text-emerald-700">
              {new Set(scheduleItems?.map((e) => e.course_id).filter(Boolean)).size}
            </span>{" "}
            <span className="text-emerald-500">courses</span>
          </div>
          <div className="px-4 py-2 bg-purple-50 rounded-xl text-sm">
            <span className="font-bold text-purple-700">
              {new Set(scheduleItems?.map((e) => e.room).filter(Boolean)).size}
            </span>{" "}
            <span className="text-purple-500">rooms</span>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          </div>
        ) : scheduleItems?.length === 0 ? (
          <div className="py-20 text-center text-gray-400 italic">{t("student.no_schedule")}</div>
        ) : view === "Week" ? (
          renderWeekGrid()
        ) : (
          renderDayView()
        )}
      </div>
    </motion.div>
  );
}
