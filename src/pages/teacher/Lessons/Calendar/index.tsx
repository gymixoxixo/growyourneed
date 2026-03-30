import {
  BookMarked,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { LessonPlan } from "../../../../hooks/teacher/useTeacherLessons";
import { useTeacherLessons } from "../../../../hooks/teacher/useTeacherLessons";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const SUBJECT_COLORS: Record<string, string> = {
  math: "bg-indigo-100 text-indigo-700 border-indigo-200",
  english: "bg-green-100 text-green-700 border-green-200",
  science: "bg-purple-100 text-purple-700 border-purple-200",
  biology: "bg-purple-100 text-purple-700 border-purple-200",
  chemistry: "bg-teal-100 text-teal-700 border-teal-200",
  physics: "bg-sky-100 text-sky-700 border-sky-200",
  history: "bg-amber-100 text-amber-700 border-amber-200",
  geography: "bg-emerald-100 text-emerald-700 border-emerald-200",
  art: "bg-pink-100 text-pink-700 border-pink-200",
  music: "bg-rose-100 text-rose-700 border-rose-200",
  pe: "bg-orange-100 text-orange-700 border-orange-200",
};

function getSubjectColor(subject: string | null): string {
  if (!subject) return "bg-gray-100 text-gray-700 border-gray-200";
  const key = subject.toLowerCase().trim();
  for (const [k, v] of Object.entries(SUBJECT_COLORS)) {
    if (key.includes(k)) return v;
  }
  return "bg-blue-100 text-blue-700 border-blue-200";
}

interface CalendarLesson {
  day: number;
  title: string;
  subject: string;
  color: string;
  id: string;
}

export default function LessonsCalendar() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const { data: lessons, isLoading } = useTeacherLessons();

  const calendarLessons = useMemo<CalendarLesson[]>(() => {
    if (!lessons) return [];
    return lessons
      .filter((lp: LessonPlan) => {
        if (!lp.lesson_date) return false;
        const d = new Date(lp.lesson_date);
        return d.getMonth() === month && d.getFullYear() === year;
      })
      .map((lp: LessonPlan) => ({
        day: new Date(lp.lesson_date!).getDate(),
        title: lp.title,
        subject: lp.subject || "General",
        color: getSubjectColor(lp.subject),
        id: lp.id,
      }));
  }, [lessons, month, year]);

  const uniqueSubjects = useMemo(() => {
    const seen = new Map<string, string>();
    for (const cl of calendarLessons) {
      if (!seen.has(cl.subject)) {
        seen.set(cl.subject, cl.color);
      }
    }
    return Array.from(seen.entries()).map(([subject, color]) => ({
      subject,
      color,
    }));
  }, [calendarLessons]);

  const firstDay = new Date(year, month, 1).getDay();
  const offset = firstDay === 0 ? 6 : firstDay - 1; // Monday-based
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: offset + daysInMonth }, (_, i) =>
    i < offset ? null : i - offset + 1,
  );

  const monthName = new Date(year, month).toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500 flex items-center justify-center shadow-sm">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Lesson Calendar
              </h1>
              <p className="text-xs text-gray-400">
                Your scheduled lesson plans
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 text-gray-500" />
            </button>
            <span className="text-sm font-semibold text-gray-700 min-w-[140px] text-center">
              {monthName}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : (
          <>
            {/* Calendar grid */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-4">
              <div className="grid grid-cols-7 mb-2">
                {DAYS.map((d) => (
                  <div
                    key={d}
                    className="text-center text-xs font-bold text-gray-400 uppercase py-2"
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((day, i) => {
                  const dayLessons = day
                    ? calendarLessons.filter((p) => p.day === day)
                    : [];
                  const isToday =
                    day === now.getDate() &&
                    month === now.getMonth() &&
                    year === now.getFullYear();
                  return (
                    <div
                      key={i}
                      className={`min-h-[64px] rounded-xl p-1 ${day ? "hover:bg-gray-50" : ""} ${isToday ? "bg-indigo-50" : ""}`}
                    >
                      {day && (
                        <>
                          <span
                            className={`text-xs font-semibold block text-center mb-1 w-6 h-6 mx-auto rounded-full flex items-center justify-center ${
                              isToday
                                ? "bg-indigo-600 text-white"
                                : "text-gray-500"
                            }`}
                          >
                            {day}
                          </span>
                          {dayLessons.map((lesson) => (
                            <div
                              key={lesson.id}
                              className={`text-[9px] font-medium px-1 py-0.5 rounded-md border truncate mb-0.5 ${lesson.color}`}
                              title={`${lesson.title} (${lesson.subject})`}
                            >
                              {lesson.title}
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Legend */}
            {uniqueSubjects.length > 0 ? (
              <div className="flex gap-3 flex-wrap">
                {uniqueSubjects.map((s) => (
                  <div
                    key={s.subject}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs ${s.color}`}
                  >
                    <BookMarked className="w-3 h-3" />
                    {s.subject}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400 text-center">
                No lesson plans scheduled this month. Create plans with a date
                to see them here.
              </p>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}
