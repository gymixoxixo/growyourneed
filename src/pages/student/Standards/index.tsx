import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentStandardMastery,
  StudentStandardMasteryLevel,
} from "../../../hooks/student/useStudentStandards";
import { useStudentStandards } from "../../../hooks/student/useStudentStandards";

interface MasteryPresentation {
  label: string;
  description: string;
  tone: string;
  badge: string;
  bar: string;
}

function masteryConfig(
  t: (key: string, fallback: string) => string,
): Record<StudentStandardMasteryLevel, MasteryPresentation> {
  return {
    mastered: {
      label: t("student.standards.mastered", "Mastered"),
      description: t(
        "student.standards.masteredDescription",
        "Average score is 90% or higher.",
      ),
      tone: "border-emerald-100 bg-emerald-50/80",
      badge: "bg-white text-emerald-700",
      bar: "bg-emerald-500",
    },
    proficient: {
      label: t("student.standards.proficient", "Proficient"),
      description: t(
        "student.standards.proficientDescription",
        "Average score is 75% or higher.",
      ),
      tone: "border-sky-100 bg-sky-50/80",
      badge: "bg-white text-sky-700",
      bar: "bg-sky-500",
    },
    developing: {
      label: t("student.standards.developing", "Developing"),
      description: t(
        "student.standards.developingDescription",
        "Average score is 60% or higher.",
      ),
      tone: "border-amber-100 bg-amber-50/80",
      badge: "bg-white text-amber-700",
      bar: "bg-amber-500",
    },
    "needs-improvement": {
      label: t("student.standards.needsImprovement", "Needs improvement"),
      description: t(
        "student.standards.needsImprovementDescription",
        "Average score is below 60%.",
      ),
      tone: "border-rose-100 bg-rose-50/80",
      badge: "bg-white text-rose-700",
      bar: "bg-rose-500",
    },
    "not-started": {
      label: t("student.standards.notStarted", "Not started"),
      description: t(
        "student.standards.notStartedDescription",
        "Grades exist but no numeric scores are recorded yet.",
      ),
      tone: "border-slate-100 bg-slate-50",
      badge: "bg-white text-slate-600",
      bar: "bg-slate-300",
    },
  };
}

function clampPercent(value: number | null) {
  if (value === null || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function countByLevel(
  standards: StudentStandardMastery[],
  level: StudentStandardMasteryLevel,
) {
  return standards.filter((standard) => standard.mastery_level === level).length;
}

export const studentStandardsViewKeys = ["mastery"] as const;

type StudentStandardsViewKey = (typeof studentStandardsViewKeys)[number];

const studentStandardsViewKeySet: ReadonlySet<string> = new Set(
  studentStandardsViewKeys,
);

function isStudentStandardsViewKey(
  value: string,
): value is StudentStandardsViewKey {
  return studentStandardsViewKeySet.has(value);
}

function LoadingState() {
  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="grid gap-3 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-2xl bg-slate-100"
            />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-2xl bg-slate-100"
            />
          ))}
        </div>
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
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-black text-slate-950">
          {t("student.standards.errorTitle", "Standards unavailable")}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
          {t(
            "student.standards.errorDescription",
            "Your standards mastery could not be loaded right now.",
          )}
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={isFetching}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {t("common.retry", "Retry")}
        </button>
      </div>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${tone}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <p className="mt-2 text-2xl font-black text-slate-950">{value}</p>
    </div>
  );
}

function StandardCard({
  standard,
}: {
  standard: StudentStandardMastery;
}) {
  const { t } = useTranslation();
  const config = masteryConfig(t)[standard.mastery_level];
  const percent = clampPercent(standard.avg_score);
  const scoreLabel =
    standard.avg_score === null
      ? t("common.not_recorded", "Not recorded")
      : t("student.standards.scorePercent", "{{score}}%", {
          score: standard.avg_score,
        });

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${config.tone}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-slate-950">
            {standard.course_name ??
              t("student.standards.untitledCourse", "Untitled course")}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {t("student.standards.gradeCount", "{{count}} grade(s) recorded", {
              count: standard.grade_count,
            })}
          </p>
          <p className="mt-2 text-xs font-medium text-slate-500">
            {config.description}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full px-3 py-1 text-xs font-black ${config.badge}`}
        >
          {config.label}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/70">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${config.bar}`}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="w-24 text-end text-sm font-black text-slate-800">
          {scoreLabel}
        </span>
      </div>
    </div>
  );
}

function StudentStandardsView() {
  const { t } = useTranslation();
  const {
    data: standards = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useStudentStandards();

  if (isLoading) {
    return <LoadingState />;
  }

  if (isError) {
    return (
      <ErrorState isFetching={isFetching} onRetry={() => void refetch()} />
    );
  }

  const mastered = countByLevel(standards, "mastered");
  const proficient = countByLevel(standards, "proficient");
  const needsAttention =
    countByLevel(standards, "developing") +
    countByLevel(standards, "needs-improvement") +
    countByLevel(standards, "not-started");

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-4 md:p-6"
    >
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-950">
                {t("student.standards.title", "Standards Mastery")}
              </h1>
              <p className="text-sm text-slate-500">
                {t(
                  "student.standards.subtitle",
                  "Course mastery derived from your published grades.",
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <SummaryCard
            icon={BookOpenCheck}
            label={t("student.standards.totalCourses", "Total courses")}
            value={standards.length}
            tone="border-slate-100 bg-white"
          />
          <SummaryCard
            icon={Trophy}
            label={t("student.standards.mastered", "Mastered")}
            value={mastered}
            tone="border-emerald-100 bg-emerald-50/80"
          />
          <SummaryCard
            icon={Clock3}
            label={t("student.standards.needsAttention", "Needs attention")}
            value={needsAttention}
            tone="border-amber-100 bg-amber-50/80"
          />
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-950">
                {t("student.standards.courseBreakdown", "Course breakdown")}
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                {t(
                  "student.standards.breakdownDescription",
                  "Only published and finalized grades are included.",
                )}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t("student.standards.proficientCount", "{{count}} proficient", {
                count: proficient,
              })}
            </span>
          </div>

          {standards.length === 0 ? (
            <div className="py-14 text-center">
              <Target className="mx-auto mb-3 h-10 w-10 text-sky-200" />
              <p className="text-sm font-semibold text-slate-500">
                {t(
                  "student.standards.empty",
                  "No published grade data is available yet.",
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {standards.map((standard) => (
                <StandardCard
                  key={standard.course_id}
                  standard={standard}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function StudentStandards() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const isValidView = isStudentStandardsViewKey(slug);

  useEffect(() => {
    if (!isStudentStandardsViewKey(slug)) {
      navigate("/s/standards/mastery", { replace: true });
    }
  }, [slug, navigate]);

  if (!isValidView) {
    return null;
  }

  return <StudentStandardsView />;
}
