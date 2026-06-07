import type { ComponentType, ReactNode } from "react";
import { useEffect, useMemo } from "react";
import {
  AlertTriangle,
  Award,
  BarChart2,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck,
  MapPin,
  RefreshCw,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentExam,
  StudentExamResult,
  StudentExamStatus,
  StudentExamType,
} from "../../../hooks/student/useStudentExams";
import {
  useStudentExamResults,
  useStudentExams,
} from "../../../hooks/student/useStudentExams";

const EXAM_COLORS = [
  { from: "from-red-50", accent: "bg-red-500" },
  { from: "from-indigo-50", accent: "bg-indigo-500" },
  { from: "from-violet-50", accent: "bg-violet-500" },
  { from: "from-sky-50", accent: "bg-sky-500" },
  { from: "from-amber-50", accent: "bg-amber-500" },
  { from: "from-emerald-50", accent: "bg-emerald-500" },
];

function examColor(id: string) {
  const index = id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return EXAM_COLORS[index % EXAM_COLORS.length];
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
}: {
  icon: ReactNode;
  iconClass: string;
  title: string;
  subtitle: string;
}) {
  return (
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
        {t("student.exams.error_title", "Exam data unavailable")}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
        {t(
          "student.exams.error_description",
          "Your exam information could not be loaded right now.",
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

function StatCard({
  label,
  value,
  icon,
  bg,
}: {
  label: string;
  value: number | string;
  icon: ReactNode;
  bg: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${bg}`}
      >
        {icon}
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    date.setHours(0, 0, 0, 0);
  }
  return Math.ceil((date.getTime() - Date.now()) / 86400000);
}

function examTypeLabel(
  type: StudentExamType,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<StudentExamType, string> = {
    midterm: t("student.exams.type.midterm", "Midterm"),
    final: t("student.exams.type.final", "Final"),
    quiz: t("student.exams.type.quiz", "Quiz"),
    practical: t("student.exams.type.practical", "Practical"),
    mock: t("student.exams.type.mock", "Mock"),
  };
  return labels[type];
}

function examStatusLabel(
  status: StudentExamStatus,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<StudentExamStatus, string> = {
    scheduled: t("student.exams.status.scheduled", "Scheduled"),
    ongoing: t("student.exams.status.ongoing", "Ongoing"),
    completed: t("student.exams.status.completed", "Completed"),
    cancelled: t("student.exams.status.cancelled", "Cancelled"),
    postponed: t("student.exams.status.postponed", "Postponed"),
  };
  return labels[status];
}

function timingLabel(exam: StudentExam, t: ReturnType<typeof useTranslation>["t"]) {
  const days = daysUntil(exam.date);
  if (days === null) return t("student.exams.date_tbd", "Date pending");
  if (days < 0) return t("student.exams.past", "Past");
  if (days === 0) return t("student.exams.today", "Today");
  if (days === 1) return t("student.exams.tomorrow", "Tomorrow");
  return t("student.exams.days_away", "{{count}}d away", { count: days });
}

function scorePercent(result: StudentExamResult) {
  if (result.marks_obtained === null || !result.total_marks) return null;
  return Math.round((result.marks_obtained / result.total_marks) * 100);
}

function resultPassed(result: StudentExamResult) {
  if (result.status === "absent" || result.status === "disqualified") {
    return false;
  }
  if (result.marks_obtained === null || result.passing_marks === null) {
    return false;
  }
  return result.marks_obtained >= result.passing_marks;
}

function ScoreRing({ result }: { result: StudentExamResult }) {
  const pct = scorePercent(result) ?? 0;
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const fill = (Math.min(Math.max(pct, 0), 100) / 100) * circumference;
  const color = resultPassed(result) ? "#10b981" : "#ef4444";

  return (
    <div className="relative h-16 w-16">
      <svg className="h-full w-full -rotate-90">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth="6"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeDasharray={`${fill} ${circumference}`}
          strokeLinecap="round"
          stroke={color}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-sm font-black leading-none text-gray-900">
          {pct}%
        </span>
      </div>
    </div>
  );
}

function ExamCard({ exam }: { exam: StudentExam }) {
  const { t } = useTranslation();
  const color = examColor(exam.id);
  const isPast = (daysUntil(exam.date) ?? 1) < 0;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-gray-100 bg-linear-to-br ${color.from} to-white transition hover:shadow-md ${
        isPast ? "opacity-75" : "hover:-translate-y-0.5"
      }`}
    >
      <div className={`h-1 w-full ${color.accent}`} />
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color.accent}`}
          >
            <FileCheck className="h-5 w-5 text-white" />
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
              isPast ? "bg-gray-100 text-gray-600" : "bg-red-50 text-red-700"
            }`}
          >
            {timingLabel(exam, t)}
          </span>
        </div>

        <h2 className="line-clamp-2 text-sm font-bold text-gray-900">
          {exam.title}
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="text-indigo-600">
            {exam.course_name ?? t("student.exams.schoolwide", "Schoolwide")}
          </span>
          <span className="rounded-full bg-white/70 px-2 py-0.5 text-gray-500">
            {examTypeLabel(exam.exam_type, t)}
          </span>
          <span className="rounded-full bg-white/70 px-2 py-0.5 text-gray-500">
            {examStatusLabel(exam.status, t)}
          </span>
        </div>

        <div className="mt-4 grid gap-2 text-xs text-gray-500 sm:grid-cols-2">
          <span className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            {formatDate(exam.date) ?? t("student.exams.date_tbd", "Date pending")}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {t("student.exams.time_range", "{{start}} - {{end}}", {
              start: exam.start_time,
              end: exam.end_time,
            })}
          </span>
          {exam.duration !== null ? (
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {t("student.exams.duration", "{{count}} min", {
                count: exam.duration,
              })}
            </span>
          ) : null}
          {exam.room ? (
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {exam.room}
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-gray-100/80 pt-3 text-xs">
          <span className="text-gray-500">
            {t("student.exams.total_marks", "Total")}
            {": "}
            <span className="font-bold text-gray-700">
              {exam.total_marks ?? t("common.na", "N/A")}
            </span>
          </span>
          <span className="text-gray-500">
            {t("student.exams.passing_marks", "Pass")}
            {": "}
            <span className="font-bold text-gray-700">
              {exam.passing_marks ?? t("common.na", "N/A")}
            </span>
          </span>
        </div>
      </div>
    </article>
  );
}

function ResultCard({ result }: { result: StudentExamResult }) {
  const { t } = useTranslation();
  const isAbsent = result.status === "absent";
  const isPassed = resultPassed(result);
  const pct = scorePercent(result);

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md ${
        isPassed
          ? "border-emerald-200 border-l-4 border-l-emerald-500"
          : isAbsent
            ? "border-gray-200"
            : "border-red-200 border-l-4 border-l-red-500"
      }`}
    >
      <div className="flex items-center gap-4">
        {isAbsent ? (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gray-50">
            <XCircle className="h-7 w-7 text-gray-300" />
          </div>
        ) : (
          <ScoreRing result={result} />
        )}

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-gray-900">
            {result.exam_title ?? t("student.exams.exam", "Exam")}
          </h2>
          <p className="mt-0.5 truncate text-xs font-medium text-indigo-600">
            {result.course_name ?? t("student.exams.schoolwide", "Schoolwide")}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                isPassed
                  ? "bg-emerald-50 text-emerald-700"
                  : isAbsent
                    ? "bg-gray-100 text-gray-600"
                    : "bg-red-50 text-red-700"
              }`}
            >
              {isPassed ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <XCircle className="h-3 w-3" />
              )}
              {isPassed
                ? t("student.exams.passed", "Passed")
                : result.status === "graded"
                  ? t("student.exams.not_passed", "Not passed")
                  : result.status}
            </span>

            {result.grade ? (
              <span className="rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700">
                {t("student.exams.grade", "Grade {{grade}}", {
                  grade: result.grade,
                })}
              </span>
            ) : null}
          </div>

          {!isAbsent ? (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-gray-400">
                  {t("student.exams.score", "Score")}
                </span>
                <span className="font-bold text-gray-700">
                  {result.marks_obtained ?? t("common.na", "N/A")}
                  {result.total_marks
                    ? t("student.exams.out_of", " / {{total}}", {
                        total: result.total_marks,
                      })
                    : null}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isPassed ? "bg-emerald-500" : "bg-red-500"
                  }`}
                  style={{ width: `${Math.min(Math.max(pct ?? 0, 0), 100)}%` }}
                />
              </div>
            </div>
          ) : null}

          {result.remarks ? (
            <p className="mt-2 text-xs text-gray-500">{result.remarks}</p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function SkeletonCards({ count, compact = false }: { count: number; compact?: boolean }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`animate-pulse rounded-2xl border border-gray-100 bg-white ${
            compact ? "h-24" : "h-48"
          }`}
        />
      ))}
    </>
  );
}

function Schedule() {
  const { t } = useTranslation();
  const {
    data: exams = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentExams();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = exams.filter((exam) => {
    const examDate = new Date(exam.date);
    if (Number.isNaN(examDate.getTime())) return true;
    examDate.setHours(0, 0, 0, 0);
    return examDate >= today;
  });
  const past = exams.filter((exam) => {
    const examDate = new Date(exam.date);
    if (Number.isNaN(examDate.getTime())) return false;
    examDate.setHours(0, 0, 0, 0);
    return examDate < today;
  });
  const soonCount = upcoming.filter((exam) => {
    const days = daysUntil(exam.date);
    return days !== null && days >= 0 && days <= 7;
  }).length;

  return (
    <PageShell>
      <div className="mx-auto max-w-6xl space-y-5">
        <Header
          icon={<FileCheck className="h-5 w-5 text-white" />}
          iconClass="bg-red-500"
          title={t("student.exams.schedule_title", "Exam Schedule")}
          subtitle={t(
            "student.exams.schedule_subtitle",
            "{{upcoming}} upcoming - {{past}} past",
            { upcoming: upcoming.length, past: past.length },
          )}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label={t("student.exams.upcoming", "Upcoming")}
            value={upcoming.length}
            icon={<FileCheck className="h-4 w-4 text-red-500" />}
            bg="bg-red-50"
          />
          <StatCard
            label={t("student.exams.this_week", "This Week")}
            value={soonCount}
            icon={<Clock className="h-4 w-4 text-amber-500" />}
            bg="bg-amber-50"
          />
          <StatCard
            label={t("student.exams.past_count", "Past")}
            value={past.length}
            icon={<Award className="h-4 w-4 text-gray-400" />}
            bg="bg-gray-50"
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <SkeletonCards count={6} />
          </div>
        ) : isError ? (
          <ErrorState
            isFetching={isFetching}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : exams.length === 0 ? (
          <EmptyState
            icon={<FileCheck className="h-6 w-6" />}
            title={t("student.exams.empty_schedule_title", "No exams scheduled")}
            description={t(
              "student.exams.empty_schedule_description",
              "Exams will appear here when your school schedules them for your active courses.",
            )}
          />
        ) : (
          <div className="space-y-5">
            {upcoming.length > 0 ? (
              <section>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
                  {t("student.exams.upcoming", "Upcoming")}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {upcoming.map((exam) => (
                    <ExamCard key={exam.id} exam={exam} />
                  ))}
                </div>
              </section>
            ) : null}
            {past.length > 0 ? (
              <section>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">
                  {t("student.exams.past", "Past")}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {past.map((exam) => (
                    <ExamCard key={exam.id} exam={exam} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </PageShell>
  );
}

function Results() {
  const { t } = useTranslation();
  const {
    data: results = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentExamResults();

  const stats = useMemo(() => {
    const graded = results.filter((result) => result.status === "graded");
    const passed = graded.filter(resultPassed).length;
    const percentages = graded
      .map(scorePercent)
      .filter((value): value is number => value !== null);
    const average = percentages.length
      ? Math.round(
          percentages.reduce((sum, value) => sum + value, 0) /
            percentages.length,
        )
      : 0;
    return { passed, failed: graded.length - passed, average };
  }, [results]);

  return (
    <PageShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Header
          icon={<BarChart2 className="h-5 w-5 text-white" />}
          iconClass="bg-indigo-500"
          title={t("student.exams.results_title", "Exam Results")}
          subtitle={t("student.exams.results_subtitle", "{{count}} result(s)", {
            count: results.length,
          })}
        />

        {results.length > 0 && !isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label={t("student.exams.passed", "Passed")}
              value={stats.passed}
              icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              bg="bg-emerald-50"
            />
            <StatCard
              label={t("student.exams.failed", "Failed")}
              value={stats.failed}
              icon={<XCircle className="h-4 w-4 text-red-500" />}
              bg="bg-red-50"
            />
            <StatCard
              label={t("student.exams.avg_score", "Avg Score")}
              value={`${stats.average}%`}
              icon={<TrendingUp className="h-4 w-4 text-indigo-500" />}
              bg="bg-indigo-50"
            />
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-3">
            <SkeletonCards count={4} compact />
          </div>
        ) : isError ? (
          <ErrorState
            isFetching={isFetching}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon={<BarChart2 className="h-6 w-6" />}
            title={t("student.exams.empty_results_title", "No results yet")}
            description={t(
              "student.exams.empty_results_description",
              "Published exam results will appear here after your teachers release them.",
            )}
          />
        ) : (
          <div className="space-y-3">
            {results.map((result) => (
              <ResultCard key={result.id} result={result} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

export const studentExamsViewKeys = ["schedule", "results"] as const;

type StudentExamsViewKey = (typeof studentExamsViewKeys)[number];

const studentExamsViewKeySet: ReadonlySet<string> = new Set(
  studentExamsViewKeys,
);

function isStudentExamsViewKey(value: string): value is StudentExamsViewKey {
  return studentExamsViewKeySet.has(value);
}

const componentMap: Record<StudentExamsViewKey, ComponentType> = {
  schedule: Schedule,
  results: Results,
};

export default function StudentExams() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentExamsViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentExamsViewKey(slug)) {
      navigate("/s/exams/schedule", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
