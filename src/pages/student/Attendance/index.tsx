import type { ComponentType } from "react";
import {
  AlertCircle,
  BarChart2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  UserCheck,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentAttendanceRecord,
  StudentAttendanceStatus,
  StudentAttendanceSummary,
} from "../../../hooks/student/useStudentAttendance";
import { useStudentAttendance } from "../../../hooks/student/useStudentAttendance";

type AttendanceFilter = "all" | StudentAttendanceStatus;

interface StatusTone {
  border: string;
  badge: string;
  iconBg: string;
  iconColor: string;
  icon: ComponentType<{ className?: string }>;
}

const statusTones: Record<StudentAttendanceStatus, StatusTone> = {
  present: {
    border: "border-s-emerald-500",
    badge: "bg-emerald-50 text-emerald-700",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    icon: CheckCircle2,
  },
  absent: {
    border: "border-s-red-500",
    badge: "bg-red-50 text-red-700",
    iconBg: "bg-red-50",
    iconColor: "text-red-600",
    icon: XCircle,
  },
  late: {
    border: "border-s-amber-500",
    badge: "bg-amber-50 text-amber-700",
    iconBg: "bg-amber-50",
    iconColor: "text-amber-600",
    icon: Clock,
  },
  excused: {
    border: "border-s-sky-500",
    badge: "bg-sky-50 text-sky-700",
    iconBg: "bg-sky-50",
    iconColor: "text-sky-600",
    icon: FileText,
  },
};

const filterOptions: AttendanceFilter[] = [
  "all",
  "present",
  "absent",
  "late",
  "excused",
];

function statusLabel(
  status: StudentAttendanceStatus,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<StudentAttendanceStatus, string> = {
    present: t("student.attendance.status.present", "Present"),
    absent: t("student.attendance.status.absent", "Absent"),
    late: t("student.attendance.status.late", "Late"),
    excused: t("student.attendance.status.excused", "Excused"),
  };

  return labels[status];
}

function formatRecordDate(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatMonth(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(date);
}

function getStandingLabel(
  summary: StudentAttendanceSummary,
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (summary.total === 0) {
    return t("student.attendance.standing.noRecords", "No records yet");
  }

  if (summary.rate >= 80) {
    return t("student.attendance.standing.good", "Good standing");
  }

  if (summary.rate >= 60) {
    return t(
      "student.attendance.standing.needsAttention",
      "Needs attention",
    );
  }

  return t("student.attendance.standing.atRisk", "At risk");
}

function AttendanceRing({
  summary,
}: {
  summary: StudentAttendanceSummary;
}) {
  const { t } = useTranslation();
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const normalizedRate = Math.max(0, Math.min(summary.rate, 100));
  const fill = (normalizedRate / 100) * circumference;
  const stroke =
    summary.total === 0
      ? "#94a3b8"
      : summary.rate >= 80
        ? "#10b981"
        : summary.rate >= 60
          ? "#f59e0b"
          : "#ef4444";

  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeDasharray={`${fill} ${circumference}`}
          strokeLinecap="round"
          strokeWidth="8"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-black leading-none text-gray-900">
          {summary.rate}%
        </span>
        <span className="mt-0.5 text-[10px] font-medium text-gray-400">
          {t("student.attendance.rate", "Rate")}
        </span>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number | string;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <p className="text-2xl font-black leading-none text-gray-900">
          {value}
        </p>
        <p className="mt-0.5 text-xs font-medium text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function RecordCard({ record }: { record: StudentAttendanceRecord }) {
  const { i18n, t } = useTranslation();
  const tone = statusTones[record.status];
  const Icon = tone.icon;

  return (
    <article
      className={`rounded-2xl border border-gray-100 border-s-4 bg-white p-4 shadow-sm transition-all duration-150 hover:shadow-md ${tone.border}`}
    >
      <div className="flex items-start gap-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.iconBg}`}
        >
          <Icon className={`h-5 w-5 ${tone.iconColor}`} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-gray-900">
              {formatRecordDate(record.date, i18n.language)}
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${tone.badge}`}
            >
              {statusLabel(record.status, t)}
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-gray-400">
            {record.student_name ??
              t("student.attendance.studentNameMissing", "Student")}
          </p>
          {record.notes ? (
            <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm leading-relaxed text-gray-600">
              {record.notes}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function LoadingState({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-24 animate-pulse rounded-2xl border border-gray-100 bg-white"
        />
      ))}
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
      <AlertCircle className="mx-auto h-10 w-10 text-red-400" />
      <h2 className="mt-3 text-sm font-black text-gray-900">
        {t(
          "student.attendance.errorTitle",
          "Attendance could not be loaded",
        )}
      </h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  body,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
      <Icon className="mx-auto h-10 w-10 text-gray-200" aria-hidden="true" />
      <h2 className="mt-3 text-sm font-black text-gray-900">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{body}</p>
    </div>
  );
}

function MyAttendance() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<AttendanceFilter>("all");
  const {
    data: result,
    error,
    isError,
    isLoading,
    refetch,
  } = useStudentAttendance();

  const records = result?.data ?? [];
  const summary =
    result?.summary ??
    ({
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      rate: 100,
    } satisfies StudentAttendanceSummary);

  const filtered = useMemo(
    () =>
      filter === "all"
        ? records
        : records.filter((record) => record.status === filter),
    [filter, records],
  );

  const statusCounts = useMemo(
    () =>
      records.reduce(
        (counts, record) => ({
          ...counts,
          [record.status]: counts[record.status] + 1,
        }),
        {
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
        } satisfies Record<StudentAttendanceStatus, number>,
      ),
    [records],
  );

  const errorMessage =
    error instanceof Error
      ? error.message
      : t(
          "student.attendance.errorBody",
          "Please try loading your attendance again.",
        );
  const standing = getStandingLabel(summary, t);
  const StandingIcon =
    summary.total > 0 && summary.rate >= 80 ? TrendingUp : TrendingDown;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, type: "spring", bounce: 0.16 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 shadow-sm">
            <UserCheck className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-900">
              {t("student.attendance.title", "My Attendance")}
            </h1>
            <p className="text-sm text-gray-500">
              {t("student.attendance.subtitle", "{{count}} total records", {
                count: summary.total,
              })}
            </p>
          </div>
        </div>

        {isLoading ? (
          <LoadingState rows={5} />
        ) : isError ? (
          <ErrorState message={errorMessage} onRetry={() => void refetch()} />
        ) : (
          <>
            <section className="rounded-2xl border border-gray-100 bg-linear-to-br from-white to-emerald-50/50 p-5 shadow-sm">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
                <div className="flex items-center gap-5">
                  <AttendanceRing summary={summary} />
                  <div>
                    <p className="text-sm font-black text-gray-900">
                      {t("student.attendance.overallRate", "Overall rate")}
                    </p>
                    <span
                      className={`mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                        summary.total === 0
                          ? "bg-gray-50 text-gray-600"
                          : summary.rate >= 80
                            ? "bg-emerald-50 text-emerald-700"
                            : summary.rate >= 60
                              ? "bg-amber-50 text-amber-700"
                              : "bg-red-50 text-red-700"
                      }`}
                    >
                      <StandingIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      {standing}
                    </span>
                  </div>
                </div>

                <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <StatCard
                    icon={CheckCircle2}
                    label={statusLabel("present", t)}
                    value={summary.present}
                    tone="bg-emerald-50 text-emerald-600"
                  />
                  <StatCard
                    icon={XCircle}
                    label={statusLabel("absent", t)}
                    value={summary.absent}
                    tone="bg-red-50 text-red-600"
                  />
                  <StatCard
                    icon={Clock}
                    label={statusLabel("late", t)}
                    value={summary.late}
                    tone="bg-amber-50 text-amber-600"
                  />
                  <StatCard
                    icon={FileText}
                    label={statusLabel("excused", t)}
                    value={summary.excused}
                    tone="bg-sky-50 text-sky-600"
                  />
                </div>
              </div>
            </section>

            {summary.total > 0 && summary.rate < 75 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
                <div>
                  <p className="text-sm font-black text-red-700">
                    {t(
                      "student.attendance.lowRateTitle",
                      "Attendance below 75%",
                    )}
                  </p>
                  <p className="text-xs text-red-500">
                    {t(
                      "student.attendance.lowRateBody",
                      "Contact your teacher or school administration for support.",
                    )}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="flex gap-2 overflow-x-auto pb-1">
              {filterOptions.map((option) => {
                const count =
                  option === "all" ? records.length : statusCounts[option];
                const label =
                  option === "all"
                    ? t("student.attendance.filter.all", "All")
                    : statusLabel(option, t);

                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={filter === option}
                    onClick={() => setFilter(option)}
                    className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-bold transition-all duration-150 ${
                      filter === option
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-gray-200 bg-white text-gray-500 hover:border-emerald-300"
                    }`}
                  >
                    {t("student.attendance.filter.labelWithCount", "{{label}} ({{count}})", {
                      label,
                      count,
                    })}
                  </button>
                );
              })}
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title={
                  filter === "all"
                    ? t("student.attendance.emptyTitle", "No attendance records")
                    : t(
                        "student.attendance.emptyFilteredTitle",
                        "No matching records",
                      )
                }
                body={
                  filter === "all"
                    ? t(
                        "student.attendance.emptyBody",
                        "Recorded attendance will appear here.",
                      )
                    : t(
                        "student.attendance.emptyFilteredBody",
                        "Try a different status filter.",
                      )
                }
              />
            ) : (
              <div className="space-y-3">
                {filtered.map((record) => (
                  <RecordCard key={record.id} record={record} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}

function History() {
  const { i18n, t } = useTranslation();
  const {
    data: result,
    error,
    isError,
    isLoading,
    refetch,
  } = useStudentAttendance();
  const records = result?.data ?? [];

  const recordsByMonth = useMemo(() => {
    const groups = new Map<string, StudentAttendanceRecord[]>();

    for (const record of records) {
      const key = formatMonth(record.date, i18n.language);
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }

    return Array.from(groups.entries());
  }, [i18n.language, records]);

  const errorMessage =
    error instanceof Error
      ? error.message
      : t(
          "student.attendance.errorBody",
          "Please try loading your attendance again.",
        );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, type: "spring", bounce: 0.16 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
            <BarChart2 className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-900">
              {t("student.attendance.historyTitle", "Attendance History")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "student.attendance.historySubtitle",
                "{{count}} records across {{months}} months",
                {
                  count: records.length,
                  months: recordsByMonth.length,
                },
              )}
            </p>
          </div>
        </div>

        {isLoading ? (
          <LoadingState rows={8} />
        ) : isError ? (
          <ErrorState message={errorMessage} onRetry={() => void refetch()} />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={t("student.attendance.historyEmptyTitle", "No history")}
            body={t(
              "student.attendance.historyEmptyBody",
              "Attendance history will appear after records are created.",
            )}
          />
        ) : (
          <div className="space-y-6">
            {recordsByMonth.map(([month, monthRecords]) => {
              const present = monthRecords.filter(
                (record) => record.status === "present",
              ).length;
              const monthRate =
                monthRecords.length > 0
                  ? Math.round((present / monthRecords.length) * 100)
                  : 100;

              return (
                <section key={month}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="text-xs font-black uppercase tracking-wide text-gray-500">
                      {month}
                    </h2>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        monthRate >= 80
                          ? "bg-emerald-50 text-emerald-700"
                          : monthRate >= 60
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                      }`}
                    >
                      {t(
                        "student.attendance.monthRate",
                        "{{rate}}% present",
                        { rate: monthRate },
                      )}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {monthRecords.map((record) => (
                      <RecordCard key={record.id} record={record} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export const studentAttendanceViewKeys = ["my-attendance", "history"] as const;

type StudentAttendanceViewKey = (typeof studentAttendanceViewKeys)[number];

const studentAttendanceViewKeySet: ReadonlySet<string> = new Set(
  studentAttendanceViewKeys,
);

function isStudentAttendanceViewKey(
  value: string,
): value is StudentAttendanceViewKey {
  return studentAttendanceViewKeySet.has(value);
}

const componentMap: Record<StudentAttendanceViewKey, ComponentType> = {
  "my-attendance": MyAttendance,
  history: History,
};

export default function StudentAttendance() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentAttendanceViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentAttendanceViewKey(slug)) {
      navigate("/s/attendance/my-attendance", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) {
    return null;
  }

  return <ActiveComponent />;
}
