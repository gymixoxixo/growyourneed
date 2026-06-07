import type { ComponentType, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Clock,
  Grid,
  MapPin,
  RefreshCw,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentScheduleDay,
  StudentTimetableSlot,
} from "../../../hooks/student/useStudentSchedule";
import {
  studentScheduleDays,
  useStudentSchedule,
} from "../../../hooks/student/useStudentSchedule";

const DAY_CONFIG: Record<
  StudentScheduleDay,
  { from: string; accent: string }
> = {
  monday: { from: "from-indigo-50", accent: "bg-indigo-500" },
  tuesday: { from: "from-sky-50", accent: "bg-sky-500" },
  wednesday: { from: "from-violet-50", accent: "bg-violet-500" },
  thursday: { from: "from-emerald-50", accent: "bg-emerald-500" },
  friday: { from: "from-amber-50", accent: "bg-amber-500" },
  saturday: { from: "from-rose-50", accent: "bg-rose-500" },
  sunday: { from: "from-slate-50", accent: "bg-slate-500" },
};

function getToday(): StudentScheduleDay {
  return studentScheduleDays[(new Date().getDay() + 6) % 7];
}

function dayLabel(day: StudentScheduleDay, t: ReturnType<typeof useTranslation>["t"]) {
  const labels: Record<StudentScheduleDay, string> = {
    monday: t("student.timetable.day.monday", "Monday"),
    tuesday: t("student.timetable.day.tuesday", "Tuesday"),
    wednesday: t("student.timetable.day.wednesday", "Wednesday"),
    thursday: t("student.timetable.day.thursday", "Thursday"),
    friday: t("student.timetable.day.friday", "Friday"),
    saturday: t("student.timetable.day.saturday", "Saturday"),
    sunday: t("student.timetable.day.sunday", "Sunday"),
  };

  return labels[day];
}

function PageShell({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      {children}
    </motion.div>
  );
}

function Header({
  icon,
  iconClass,
  title,
  subtitle,
  action,
}: {
  icon: ReactNode;
  iconClass: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-sm ${iconClass}`}
        >
          {icon}
        </div>
        <div>
          <h1 className="text-lg font-black text-gray-900">{title}</h1>
          <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function ErrorState({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-black text-slate-950">
        {t("student.timetable.errorTitle", "Timetable unavailable")}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
        {t(
          "student.timetable.errorDescription",
          "Your class schedule could not be loaded right now.",
        )}
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={isFetching}
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white py-20 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-50 text-gray-300">
        {icon}
      </div>
      <p className="text-sm font-semibold text-gray-600">{title}</p>
      <p className="mt-1 text-xs text-gray-400">{description}</p>
    </div>
  );
}

function SlotCard({
  slot,
  day,
}: {
  slot: StudentTimetableSlot;
  day: StudentScheduleDay;
}) {
  const { t } = useTranslation();
  const cfg = DAY_CONFIG[day];
  const isToday = day === getToday();

  return (
    <article
      className={`flex items-start gap-3 rounded-xl border bg-linear-to-br ${cfg.from} to-white p-3.5 transition-all duration-150 hover:shadow-sm ${
        isToday ? "border-indigo-200" : "border-gray-100"
      }`}
    >
      <div
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cfg.accent}`}
      >
        <BookOpen className="h-4 w-4 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-gray-900">
          {slot.course_name ?? t("student.timetable.course", "Course")}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {t("student.timetable.timeRange", "{{start}} - {{end}}", {
              start: slot.start_time,
              end: slot.end_time,
            })}
          </span>
          {slot.room ? (
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {slot.room}
            </span>
          ) : null}
          {slot.teacher_name ? (
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" />
              {slot.teacher_name}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function DayColumn({
  day,
  slots,
}: {
  day: StudentScheduleDay;
  slots: StudentTimetableSlot[];
}) {
  const { t } = useTranslation();
  const cfg = DAY_CONFIG[day];
  const isToday = day === getToday();

  return (
    <section
      className={`overflow-hidden rounded-2xl border ${
        isToday ? "border-indigo-300 ring-2 ring-indigo-100" : "border-gray-100"
      }`}
    >
      <div className={`flex items-center justify-between px-4 py-3 ${cfg.accent}`}>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-white/80" />
          <h2 className="text-sm font-bold text-white">{dayLabel(day, t)}</h2>
        </div>
        <div className="flex items-center gap-2">
          {isToday ? (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold text-white">
              {t("student.timetable.today", "Today")}
            </span>
          ) : null}
          <span className="text-xs text-white/70">
            {t("student.timetable.classCount", "{{count}} class(es)", {
              count: slots.length,
            })}
          </span>
        </div>
      </div>
      <div className={`space-y-2 bg-linear-to-b ${cfg.from} to-white p-3`}>
        {slots.length === 0 ? (
          <div className="py-6 text-center text-xs text-gray-400">
            {t("student.timetable.noClasses", "No classes")}
          </div>
        ) : (
          slots.map((slot) => (
            <SlotCard key={slot.id} slot={slot} day={day} />
          ))
        )}
      </div>
    </section>
  );
}

function SkeletonDay() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-gray-100">
      <div className="h-11 bg-gray-200" />
      <div className="space-y-2 p-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-16 rounded-xl bg-gray-100" />
        ))}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
  from,
}: {
  label: string;
  value: number;
  accent: string;
  from: string;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border border-gray-100 bg-linear-to-br ${from} to-white p-4`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${accent}`}
      >
        <Grid className="h-4 w-4 text-white" />
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function groupSlotsByDay(slots: StudentTimetableSlot[]) {
  return studentScheduleDays.reduce<Record<StudentScheduleDay, StudentTimetableSlot[]>>(
    (acc, day) => {
      acc[day] = slots.filter((slot) => slot.day_of_week === day);
      return acc;
    },
    {
      monday: [],
      tuesday: [],
      wednesday: [],
      thursday: [],
      friday: [],
      saturday: [],
      sunday: [],
    },
  );
}

function WeekView() {
  const { t } = useTranslation();
  const { data: slots = [], isLoading, isError, isFetching, refetch } =
    useStudentSchedule();
  const [showEmpty, setShowEmpty] = useState(false);
  const today = getToday();
  const byDay = useMemo(() => groupSlotsByDay(slots), [slots]);
  const activeDays = showEmpty
    ? studentScheduleDays
    : studentScheduleDays.filter((day) => byDay[day].length > 0);
  const activeDayCount = studentScheduleDays.filter(
    (day) => byDay[day].length > 0,
  ).length;

  return (
    <PageShell>
      <div className="mx-auto max-w-7xl space-y-5">
        <Header
          icon={<Calendar className="h-5 w-5 text-white" />}
          iconClass="bg-indigo-500"
          title={t("student.timetable.weekTitle", "Week View")}
          subtitle={t(
            "student.timetable.weekSubtitle",
            "{{count}} classes scheduled / Today is {{day}}",
            { count: slots.length, day: dayLabel(today, t) },
          )}
          action={
            <button
              type="button"
              onClick={() => setShowEmpty((value) => !value)}
              className="self-start rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-100 sm:self-auto"
            >
              {showEmpty
                ? t("student.timetable.hideEmptyDays", "Hide empty days")
                : t("student.timetable.showEmptyDays", "Show empty days")}
            </button>
          }
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label={t("student.timetable.totalClasses", "Total Classes")}
            value={slots.length}
            accent="bg-indigo-500"
            from="from-indigo-50"
          />
          <StatCard
            label={t("student.timetable.activeDays", "Active Days")}
            value={activeDayCount}
            accent="bg-emerald-500"
            from="from-emerald-50"
          />
          <StatCard
            label={t("student.timetable.today", "Today")}
            value={byDay[today].length}
            accent="bg-amber-500"
            from="from-amber-50"
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 5 }, (_, index) => (
              <SkeletonDay key={index} />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            isFetching={isFetching}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : activeDays.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-6 w-6" />}
            title={t("student.timetable.emptyWeekTitle", "No classes scheduled")}
            description={t(
              "student.timetable.emptyWeekDescription",
              "Timetable slots will appear here when your school schedules active courses.",
            )}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeDays.map((day) => (
              <DayColumn key={day} day={day} slots={byDay[day]} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

function ClassSchedule() {
  const { t } = useTranslation();
  const { data: slots = [], isLoading, isError, isFetching, refetch } =
    useStudentSchedule();
  const today = getToday();
  const allSlots = useMemo(
    () =>
      [...slots].sort((a, b) => {
        const dayA = studentScheduleDays.indexOf(a.day_of_week);
        const dayB = studentScheduleDays.indexOf(b.day_of_week);
        if (dayA !== dayB) return dayA - dayB;
        return a.start_time.localeCompare(b.start_time);
      }),
    [slots],
  );

  return (
    <PageShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Header
          icon={<BookOpen className="h-5 w-5 text-white" />}
          iconClass="bg-violet-500"
          title={t("student.timetable.scheduleTitle", "Class Schedule")}
          subtitle={t(
            "student.timetable.scheduleSubtitle",
            "{{count}} scheduled class(es)",
            { count: allSlots.length },
          )}
        />

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-2xl border border-gray-100 bg-white"
              />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            isFetching={isFetching}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : allSlots.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title={t("student.timetable.emptyScheduleTitle", "No schedule available")}
            description={t(
              "student.timetable.emptyScheduleDescription",
              "Class schedule rows will appear here when active course slots are published.",
            )}
          />
        ) : (
          <div className="space-y-2">
            {allSlots.map((slot) => {
              const cfg = DAY_CONFIG[slot.day_of_week];
              const isToday = slot.day_of_week === today;
              return (
                <article
                  key={slot.id}
                  className={`flex items-center gap-4 rounded-2xl bg-white p-4 transition-all hover:shadow-sm ${
                    isToday
                      ? "border border-l-4 border-indigo-200 border-l-indigo-500"
                      : "border border-gray-100"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cfg.accent}`}
                  >
                    <BookOpen className="h-4 w-4 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-gray-900">
                      {slot.course_name ?? t("student.timetable.course", "Course")}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                      <span className="font-medium text-indigo-600">
                        {dayLabel(slot.day_of_week, t)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {t("student.timetable.timeRange", "{{start}} - {{end}}", {
                          start: slot.start_time,
                          end: slot.end_time,
                        })}
                      </span>
                      {slot.room ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {slot.room}
                        </span>
                      ) : null}
                      {slot.teacher_name ? (
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {slot.teacher_name}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {isToday ? (
                    <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                      {t("student.timetable.today", "Today")}
                    </span>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PageShell>
  );
}

export const studentTimetableViewKeys = [
  "week-view",
  "class-schedule",
] as const;

type StudentTimetableViewKey = (typeof studentTimetableViewKeys)[number];

const studentTimetableViewKeySet: ReadonlySet<string> = new Set(
  studentTimetableViewKeys,
);

function isStudentTimetableViewKey(
  value: string,
): value is StudentTimetableViewKey {
  return studentTimetableViewKeySet.has(value);
}

const componentMap: Record<StudentTimetableViewKey, ComponentType> = {
  "week-view": WeekView,
  "class-schedule": ClassSchedule,
};

export default function StudentTimetable() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentTimetableViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentTimetableViewKey(slug)) {
      navigate("/s/timetable/week-view", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
