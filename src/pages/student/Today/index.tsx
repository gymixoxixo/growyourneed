import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck,
  FlameKindling,
  GraduationCap,
  MessageSquare,
  RefreshCw,
  TrendingUp,
  User,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PulseScore from "../../../components/PulseScore";
import {
  useStudentToday,
  type StudentTodayClass,
  type StudentTodayDeadline,
} from "../../../hooks/student/useStudentToday";
import { usePulseScore } from "../../../hooks/usePulseScore";

interface StatTileProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  from: string;
  accent: string;
  to: string;
  sub?: string;
}

function formatGeneratedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function greeting(t: ReturnType<typeof useTranslation>["t"]): string {
  const hour = new Date().getHours();
  if (hour < 12) return t("student.today.greetingMorning", "Good morning");
  if (hour < 17) return t("student.today.greetingAfternoon", "Good afternoon");
  return t("student.today.greetingEvening", "Good evening");
}

function scoreValue(
  value: number | null,
  t: ReturnType<typeof useTranslation>["t"],
) {
  return value === null ? t("common.not_recorded_short", "--") : `${value}%`;
}

function deadlineBadge(
  deadline: StudentTodayDeadline,
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (deadline.days_left === 0) {
    return t("student.today.dueToday", "Today");
  }
  if (deadline.days_left === 1) {
    return t("student.today.dueTomorrow", "Tomorrow");
  }
  return t("student.today.daysLeft", "{{count}}d left", {
    count: deadline.days_left,
  });
}

export const studentTodayViewKeys = ["command-center"] as const;

type StudentTodayViewKey = (typeof studentTodayViewKeys)[number];

const studentTodayViewKeySet: ReadonlySet<string> = new Set(
  studentTodayViewKeys,
);

function isStudentTodayViewKey(value: string): value is StudentTodayViewKey {
  return studentTodayViewKeySet.has(value);
}

function StatTile({
  label,
  value,
  icon,
  from,
  accent,
  to,
  sub,
}: StatTileProps) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className={`min-w-[148px] flex-1 rounded-2xl border border-gray-100 bg-linear-to-br ${from} to-white px-3 py-2 text-start shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div className="flex items-center gap-2">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${accent}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">
            {label}
          </p>
          <p className="text-lg font-bold leading-tight text-gray-900">
            {value}
          </p>
          {sub ? (
            <p className="mt-0.5 truncate text-xs text-gray-500">{sub}</p>
          ) : null}
        </div>
      </div>
    </button>
  );
}

function LoadingState() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 md:p-4 xl:p-6">
      <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
      <div className="h-52 animate-pulse rounded-2xl bg-white" />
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
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-black text-slate-950">
          {t("student.today.errorTitle", "Today dashboard unavailable")}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
          {t(
            "student.today.errorDescription",
            "Your student command center could not be loaded right now.",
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
    </div>
  );
}

function MissingProfileState() {
  const { t } = useTranslation();

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
        <GraduationCap className="mx-auto mb-3 h-10 w-10 text-gray-300" />
        <h1 className="text-lg font-black text-gray-900">
          {t("student.today.noProfileTitle", "Student profile not active")}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-gray-500">
          {t(
            "student.today.noProfileDescription",
            "Dashboard data will appear after your school links this account to an active student record.",
          )}
        </p>
      </div>
    </div>
  );
}

function DeadlineItem({ deadline }: { deadline: StudentTodayDeadline }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isExam = deadline.type === "exam";

  return (
    <button
      type="button"
      onClick={() =>
        navigate(isExam ? "/s/exams/schedule" : "/s/assignments/my-assignments")
      }
      className="flex w-full items-start gap-3 rounded-2xl border border-gray-100 bg-white p-3.5 text-start transition-all duration-150 hover:border-gray-200 hover:shadow-sm"
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isExam ? "bg-red-500" : "bg-sky-500"
        }`}
      >
        {isExam ? (
          <FileCheck className="h-4 w-4 text-white" />
        ) : (
          <BookOpen className="h-4 w-4 text-white" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900">
          {deadline.title}
        </p>
        <p className="mt-0.5 truncate text-xs text-gray-400">
          {deadline.course_name ??
            t("student.today.courseNotRecorded", "Course not recorded")}
        </p>
      </div>
      <span
        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
          deadline.days_left === 0
            ? "bg-red-50 text-red-700"
            : deadline.days_left <= 2
              ? "bg-amber-50 text-amber-700"
              : "bg-sky-50 text-sky-700"
        }`}
      >
        {deadlineBadge(deadline, t)}
      </span>
    </button>
  );
}

function TodayClassItem({ item }: { item: StudentTodayClass }) {
  const { t } = useTranslation();

  return (
    <article className="flex items-start gap-3 rounded-2xl border border-gray-100 bg-white p-3.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500">
        <Clock className="h-4 w-4 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-gray-900">
          {item.course_name ?? t("student.today.courseNotRecorded", "Course not recorded")}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
          <span>
            {t("student.today.timeRange", "{{start}} - {{end}}", {
              start: item.start_time,
              end: item.end_time,
            })}
          </span>
          {item.room ? <span>{item.room}</span> : null}
          {item.teacher_name ? (
            <span className="inline-flex items-center gap-1">
              <User className="h-3 w-3" />
              {item.teacher_name}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function TodayView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    data,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useStudentToday();
  const { data: pulseData } = usePulseScore();

  if (isLoading) {
    return <LoadingState />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        isFetching={isFetching}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  if (!data.profile) {
    return <MissingProfileState />;
  }

  const { summary } = data;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-600 to-violet-600 p-6 text-white">
          <div className="relative z-10">
            <div className="mb-1 flex items-center gap-2">
              <FlameKindling className="h-5 w-5 text-indigo-200" />
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                {t("student.today.commandCenter", "Student Command Center")}
              </span>
            </div>
            <h1 className="text-2xl font-black">
              {t("student.today.greetingLine", "{{greeting}}, {{name}}", {
                greeting: greeting(t),
                name: data.profile.name,
              })}
            </h1>
            <p className="mt-1 text-sm text-indigo-200">
              {t(
                "student.today.summaryLine",
                "{{pending}} pending assignment(s), {{classes}} class(es) today, last refreshed {{time}}.",
                {
                  pending: summary.pending_assignments,
                  classes: summary.today_classes,
                  time: formatGeneratedAt(data.generated_at),
                },
              )}
            </p>
          </div>
          <div className="absolute -bottom-6 -end-6 h-32 w-32 rounded-full bg-white/10" />
          <div className="absolute end-3 top-3 h-16 w-16 rounded-full bg-white/5" />
        </div>

        <div className="flex flex-wrap gap-3">
          <StatTile
            label={t("student.today.pendingAssignments", "Pending Assignments")}
            value={summary.pending_assignments}
            icon={<BookOpen className="h-6 w-6 text-white" />}
            from="from-sky-50"
            accent="bg-sky-500"
            to="/s/assignments/my-assignments"
            sub={
              summary.overdue_assignments > 0
                ? t("student.today.overdueCount", "{{count}} overdue", {
                    count: summary.overdue_assignments,
                  })
                : t("student.today.allOnTrack", "All on track")
            }
          />
          <StatTile
            label={t("student.today.averageGrade", "Average Grade")}
            value={scoreValue(summary.average_score, t)}
            icon={<TrendingUp className="h-6 w-6 text-white" />}
            from="from-indigo-50"
            accent="bg-indigo-500"
            to="/s/grades/my-grades"
            sub={
              summary.average_score === null
                ? t("student.today.noGradesYet", "No scored grades yet")
                : t("student.today.publishedGrades", "Published grades")
            }
          />
          <StatTile
            label={t("student.today.todaysClasses", "Today's Classes")}
            value={summary.today_classes}
            icon={<Calendar className="h-6 w-6 text-white" />}
            from="from-violet-50"
            accent="bg-violet-500"
            to="/s/timetable/week-view"
            sub={t("student.today.fromTimetable", "From timetable")}
          />
          <StatTile
            label={t("student.today.attendanceRate", "Attendance Rate")}
            value={`${summary.attendance_rate}%`}
            icon={<CheckCircle2 className="h-6 w-6 text-white" />}
            from="from-emerald-50"
            accent="bg-emerald-500"
            to="/s/attendance/my-attendance"
            sub={
              summary.attendance_rate >= 80
                ? t("student.today.goodStanding", "Good standing")
                : t("student.today.needsAttention", "Needs attention")
            }
          />
          <StatTile
            label={t("student.today.unreadMessages", "Unread Messages")}
            value={summary.unread_messages}
            icon={<MessageSquare className="h-6 w-6 text-white" />}
            from="from-rose-50"
            accent="bg-rose-500"
            to="/s/messages/inbox"
          />
          <StatTile
            label={t("student.today.upcomingExams", "Upcoming Exams")}
            value={summary.upcoming_exams_30d}
            icon={<FileCheck className="h-6 w-6 text-white" />}
            from="from-amber-50"
            accent="bg-amber-500"
            to="/s/exams/schedule"
            sub={t("student.today.next30Days", "Next 30 days")}
          />
        </div>

        {summary.overdue_assignments > 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-500" />
            <div className="flex-1">
              <p className="text-sm font-bold text-red-700">
                {t(
                  "student.today.overdueAlert",
                  "{{count}} overdue assignment(s)",
                  { count: summary.overdue_assignments },
                )}
              </p>
              <p className="text-xs text-red-500">
                {t(
                  "student.today.overdueDescription",
                  "Open assignments to review late work and submit where available.",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/s/assignments/submit")}
              className="whitespace-nowrap rounded-xl bg-red-100 px-3 py-1.5 text-xs font-bold text-red-700 transition-colors hover:bg-red-200"
            >
              {t("student.today.openSubmit", "Open Submit")}
            </button>
          </div>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-gray-700">
                <Zap className="h-4 w-4 text-amber-500" />
                {t("student.today.upcomingDeadlines", "Upcoming Deadlines")}
              </h2>
            </div>
            {data.upcoming_deadlines.length === 0 ? (
              <div className="rounded-2xl border border-gray-100 bg-white py-10 text-center">
                <Award className="mx-auto mb-2 h-8 w-8 text-gray-200" />
                <p className="text-sm text-gray-400">
                  {t("student.today.noDeadlines", "No upcoming deadlines")}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.upcoming_deadlines.map((deadline) => (
                  <DeadlineItem key={`${deadline.type}-${deadline.id}`} deadline={deadline} />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-gray-700">
                <Clock className="h-4 w-4 text-indigo-500" />
                {t("student.today.classesToday", "Classes Today")}
              </h2>
            </div>
            {data.today_classes.length === 0 ? (
              <div className="rounded-2xl border border-gray-100 bg-white py-10 text-center">
                <Calendar className="mx-auto mb-2 h-8 w-8 text-gray-200" />
                <p className="text-sm text-gray-400">
                  {t("student.today.noClassesToday", "No classes scheduled today")}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.today_classes.map((item) => (
                  <TodayClassItem key={item.id} item={item} />
                ))}
              </div>
            )}
          </section>
        </div>

        {pulseData ? <PulseScore data={pulseData} compact /> : null}

        <div>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-700">
            <GraduationCap className="h-4 w-4 text-indigo-500" />
            {t("student.today.quickAccess", "Quick Access")}
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              {
                label: t("student.today.quickGrades", "My Grades"),
                icon: <TrendingUp className="h-4 w-4" />,
                from: "from-indigo-50",
                accent: "bg-indigo-500",
                to: "/s/grades/my-grades",
              },
              {
                label: t("student.today.quickTimetable", "Timetable"),
                icon: <Clock className="h-4 w-4" />,
                from: "from-violet-50",
                accent: "bg-violet-500",
                to: "/s/timetable/week-view",
              },
              {
                label: t("student.today.quickAssignments", "Assignments"),
                icon: <BookOpen className="h-4 w-4" />,
                from: "from-sky-50",
                accent: "bg-sky-500",
                to: "/s/assignments/my-assignments",
              },
              {
                label: t("student.today.quickExams", "Exams"),
                icon: <FileCheck className="h-4 w-4" />,
                from: "from-red-50",
                accent: "bg-red-500",
                to: "/s/exams/schedule",
              },
            ].map((action) => (
              <button
                key={action.to}
                type="button"
                onClick={() => navigate(action.to)}
                className={`rounded-2xl border border-gray-100 bg-linear-to-br ${action.from} to-white p-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
              >
                <div
                  className={`mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm ${action.accent}`}
                >
                  {action.icon}
                </div>
                <span className="mt-2 block text-xs font-semibold text-gray-600">
                  {action.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function Today() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const isValidView = isStudentTodayViewKey(slug);

  useEffect(() => {
    if (!isStudentTodayViewKey(slug)) {
      navigate("/s/today/command-center", { replace: true });
    }
  }, [slug, navigate]);

  if (!isValidView) {
    return null;
  }

  return <TodayView />;
}
