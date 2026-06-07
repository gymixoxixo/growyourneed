import {
  AlertCircle,
  Award,
  Brain,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import type { TeacherStudentProgressReport } from "../../../../../shared/teacher-reports";
import { useTeacherStudentProgressReport } from "../../../../hooks/teacher/useTeacherReports";

interface StudentTier {
  label: string;
  bg: string;
  text: string;
  bar: string;
  ring: string;
}

function tierOf(avg: number | null): StudentTier {
  if (avg === null) {
    return {
      label: "No Grades",
      bg: "bg-gray-50",
      text: "text-gray-600",
      bar: "bg-gray-300",
      ring: "stroke-gray-300",
    };
  }
  if (avg >= 90) {
    return {
      label: "Excellent",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      bar: "bg-emerald-500",
      ring: "stroke-emerald-500",
    };
  }
  if (avg >= 80) {
    return {
      label: "Good",
      bg: "bg-indigo-50",
      text: "text-indigo-700",
      bar: "bg-indigo-500",
      ring: "stroke-indigo-500",
    };
  }
  if (avg >= 70) {
    return {
      label: "Fair",
      bg: "bg-amber-50",
      text: "text-amber-700",
      bar: "bg-amber-500",
      ring: "stroke-amber-500",
    };
  }
  if (avg >= 60) {
    return {
      label: "Below Avg",
      bg: "bg-orange-50",
      text: "text-orange-700",
      bar: "bg-orange-500",
      ring: "stroke-orange-500",
    };
  }
  return {
    label: "At Risk",
    bg: "bg-red-50",
    text: "text-red-700",
    bar: "bg-red-500",
    ring: "stroke-red-500",
  };
}

function avatarBg(id: string): string {
  const n = id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const colors = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-sky-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
  ];
  return colors[n % colors.length];
}

function ScoreRing({ pct, tier }: { pct: number; tier: StudentTier }) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const dash = Math.min((pct / 100) * circumference, circumference);
  return (
    <svg width="52" height="52" className="-rotate-90">
      <circle
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        stroke="#f3f4f6"
        strokeWidth="5"
      />
      <circle
        cx="26"
        cy="26"
        r={radius}
        fill="none"
        strokeWidth="5"
        strokeDasharray={`${dash} ${circumference}`}
        strokeLinecap="round"
        className={`transition-all duration-700 ${tier.ring}`}
      />
    </svg>
  );
}

function formatScore(value: number | null): string {
  return value === null ? "-" : `${value}%`;
}

function StudentCard({
  student,
  rank,
}: {
  student: TeacherStudentProgressReport;
  rank: number;
}) {
  const tier = tierOf(student.average_score);
  const score = student.average_score ?? 0;
  const initials = student.student_name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const trend = student.trend_delta;
  const trendUp = trend !== null && trend > 0;
  const trendFlat = trend === null || trend === 0;

  return (
    <div className="relative bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden">
      {rank <= 3 && student.average_score !== null ? (
        <div
          className={`absolute top-3 inset-e-3 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
            rank === 1
              ? "bg-amber-400 text-white"
              : rank === 2
                ? "bg-gray-300 text-white"
                : "bg-orange-400 text-white"
          }`}
        >
          {rank}
        </div>
      ) : null}

      <div className="flex items-center gap-3 mb-4">
        <div
          className={`w-10 h-10 ${avatarBg(student.student_id)} rounded-xl flex items-center justify-center shrink-0`}
        >
          <span className="text-white text-sm font-bold">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate">
            {student.student_name}
          </p>
          <p className="text-xs text-gray-400 truncate">
            {student.student_email ?? "No email on record"}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <div className="relative">
          <ScoreRing pct={score} tier={tier} />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-700">
            {formatScore(student.average_score)}
          </span>
        </div>

        <div className="flex-1 ps-4 space-y-2">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-400">Avg Score</span>
              <span className="font-semibold text-gray-700">
                {formatScore(student.average_score)}
              </span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full ${tier.bar} rounded-full transition-all duration-700`}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-400">
              {student.grade_count} grade{student.grade_count !== 1 ? "s" : ""}
            </span>
            <span
              className={`flex items-center gap-0.5 font-medium ${
                trendFlat
                  ? "text-gray-400"
                  : trendUp
                    ? "text-emerald-600"
                    : "text-red-600"
              }`}
            >
              {trendFlat ? (
                "-"
              ) : trendUp ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {trendFlat ? "" : `${trendUp ? "+" : ""}${trend}`}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-gray-50">
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${tier.bg} ${tier.text}`}
        >
          <Award className="w-3 h-3" />
          {tier.label}
        </span>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 animate-pulse">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gray-100 rounded-xl" />
        <div className="flex-1 space-y-1">
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-1/2" />
        </div>
      </div>
      <div className="flex gap-3">
        <div className="w-14 h-14 bg-gray-100 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-gray-100 rounded" />
          <div className="h-2 bg-gray-100 rounded w-3/4" />
        </div>
      </div>
    </div>
  );
}

export default function StudentProgress() {
  const { data, isLoading, isError, refetch, isFetching } =
    useTeacherStudentProgressReport();
  const progressData = useMemo(
    () =>
      (data ?? []).slice().sort((left, right) => {
        const leftScore = left.average_score ?? -1;
        const rightScore = right.average_score ?? -1;
        return rightScore - leftScore;
      }),
    [data],
  );

  const overview = useMemo(() => {
    const scored = progressData.filter(
      (student) => student.average_score !== null,
    );
    if (scored.length === 0) {
      return { avg: null as number | null, excellent: 0, atRisk: 0 };
    }

    const avg = Math.round(
      scored.reduce((sum, student) => sum + (student.average_score ?? 0), 0) /
        scored.length,
    );
    const excellent = scored.filter(
      (student) => (student.average_score ?? 0) >= 90,
    ).length;
    const atRisk = progressData.filter(
      (student) => student.risk_level !== "on_track",
    ).length;
    return { avg, excellent, atRisk };
  }, [progressData]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-500 rounded-xl flex items-center justify-center shadow-sm">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Student Progress
              </h1>
              <p className="text-xs text-gray-400">
                API-backed progress, trend, and risk evidence for your students
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total Students",
              value: isLoading ? "-" : progressData.length,
              icon: <Users className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Class Average",
              value: isLoading ? "-" : formatScore(overview.avg),
              icon: <Brain className="w-4 h-4 text-purple-500" />,
              bg: "bg-purple-50",
            },
            {
              label: "Excellent (90+)",
              value: isLoading ? "-" : overview.excellent,
              icon: <Award className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "At Risk",
              value: isLoading ? "-" : overview.atRisk,
              icon: <TrendingDown className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
            },
          ].map((tile) => (
            <div
              key={tile.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-9 h-9 ${tile.bg} rounded-xl flex items-center justify-center shrink-0`}
              >
                {tile.icon}
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{tile.value}</p>
                <p className="text-xs text-gray-400">{tile.label}</p>
              </div>
            </div>
          ))}
        </div>

        {isError ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-5 text-red-700">
            <div className="flex items-center gap-2 text-sm font-bold">
              <AlertCircle className="h-4 w-4" />
              Could not load student progress
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-xl bg-red-100 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-200"
            >
              Try again
            </button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : progressData.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No student data yet</p>
            <p className="text-xs text-gray-400 mt-1">
              Enrolled students appear here once they are assigned to your courses.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {progressData.map((student, index) => (
              <StudentCard
                key={student.student_id}
                student={student}
                rank={index + 1}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
