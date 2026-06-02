import {
  Award,
  BarChart2,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  ExamResult,
  StudentExam,
} from "../../../hooks/student/useStudentExams";
import {
  useStudentExamResults,
  useStudentExams,
} from "../../../hooks/student/useStudentExams";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

const EXAM_COLORS = [
  { from: "from-red-50", accent: "bg-red-500" },
  { from: "from-indigo-50", accent: "bg-indigo-500" },
  { from: "from-violet-50", accent: "bg-violet-500" },
  { from: "from-sky-50", accent: "bg-sky-500" },
  { from: "from-amber-50", accent: "bg-amber-500" },
  { from: "from-emerald-50", accent: "bg-emerald-500" },
];
function examColor(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return EXAM_COLORS[n % EXAM_COLORS.length];
}

// â”€â”€ score ring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ScoreRing({
  obtained,
  max,
}: {
  obtained: number;
  max: number;
}) {
  const pct = max > 0 ? Math.round((obtained / max) * 100) : 0;
  const r = 28;
  const circ = 2 * Math.PI * r;
  const fill = (Math.min(pct, 100) / 100) * circ;
  const color = pct >= 50 ? "#10b981" : "#ef4444";

  return (
    <div className="relative w-16 h-16">
      <svg className="-rotate-90 w-full h-full">
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth="6"
        />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeDasharray={`${fill} ${circ}`}
          strokeLinecap="round"
          stroke={color}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-black text-gray-900 leading-none">
          {pct}%
        </span>
      </div>
    </div>
  );
}

// â”€â”€ exam schedule card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ExamCard({ exam }: { exam: StudentExam }) {
  const color = examColor(exam.id);
  const days = daysUntil(exam.date);
  const isPast = days !== null && days < 0;

  return (
    <div
      className={`relative bg-linear-to-br ${color.from} to-white border border-gray-100 rounded-2xl overflow-hidden hover:shadow-md transition-all duration-200 ${isPast ? "opacity-70" : "hover:-translate-y-0.5"}`}
    >
      <div className={`h-1 w-full ${color.accent}`} />
      <div className="p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className={`w-10 h-10 ${color.accent} rounded-xl flex items-center justify-center shrink-0`}
          >
            <FileCheck className="w-5 h-5 text-white" />
          </div>
          {days !== null && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                isPast
                  ? "bg-gray-100 text-gray-500"
                  : days === 0
                    ? "bg-red-50 text-red-700"
                    : days <= 3
                      ? "bg-amber-50 text-amber-700"
                      : "bg-sky-50 text-sky-700"
              }`}
            >
              {isPast ? "Past" : days === 0 ? "Today" : `${days}d away`}
            </span>
          )}
        </div>

        <h3 className="text-sm font-bold text-gray-900 mb-0.5">{exam.title}</h3>
        <p className="text-xs text-indigo-600 font-medium mb-3">
          {exam.course_name ?? "â€”"}
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {exam.date
              ? new Date(exam.date).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "TBD"}
          </div>
          {exam.duration && (
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {exam.duration} min
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100/80 text-xs">
          <span className="text-gray-500">
            Total:{" "}
            <span className="font-bold text-gray-700">
              {exam.total_marks} pts
            </span>
          </span>
          <span className="text-gray-500">
            Pass:{" "}
            <span className="font-bold text-gray-700">
              {exam.passing_marks} pts
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

// â”€â”€ result card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ResultCard({ result }: { result: ExamResult }) {
  const marksObtained = result.marks_obtained ?? 0;
  const isPassed =
    result.status !== "absent" &&
    result.status !== "disqualified" &&
    marksObtained >= 50;
  const isAbsent = result.status === "absent";

  return (
    <div
      className={`bg-white border rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden ${
        isPassed
          ? "border-emerald-200 border-l-4 border-l-emerald-500"
          : isAbsent
            ? "border-gray-200"
            : "border-red-200 border-l-4 border-l-red-500"
      }`}
    >
      <div className="flex items-center gap-4">
        {/* Score ring */}
        {!isAbsent && (
          <ScoreRing
            obtained={marksObtained}
            max={100}
          />
        )}
        {isAbsent && (
          <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center shrink-0">
            <XCircle className="w-7 h-7 text-gray-300" />
          </div>
        )}

        {/* Info */}
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 truncate">
            {result.exam_title ?? "Exam"}
          </h3>

          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {/* Status badge */}
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full capitalize ${
                isPassed
                  ? "bg-emerald-50 text-emerald-700"
                  : isAbsent
                    ? "bg-gray-100 text-gray-600"
                    : "bg-red-50 text-red-700"
              }`}
            >
              {isPassed ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <XCircle className="w-3 h-3" />
              )}
              {result.status}
            </span>

            {/* Grade badge */}
            {result.grade && (
              <span className="text-xs font-extrabold bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full border border-indigo-100">
                Grade {result.grade}
              </span>
            )}
          </div>

          {/* Score bar */}
          {!isAbsent && (
            <div className="mt-2">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">Score</span>
                <span className="font-bold text-gray-700">
                  {result.marks_obtained} pts
                </span>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${isPassed ? "bg-emerald-500" : "bg-red-500"}`}
                  style={{ width: `${Math.min(marksObtained, 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden animate-pulse">
      <div className="h-1 bg-gray-100" />
      <div className="p-5 space-y-3">
        <div className="flex gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-100 rounded w-3/4" />
            <div className="h-3 bg-gray-100 rounded w-1/2" />
          </div>
        </div>
      </div>
    </div>
  );
}

// â”€â”€ sub-pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function Schedule() {
  const { data: exams, isLoading } = useStudentExams();
  const list = exams ?? [];
  const today = new Date();
  const upcoming = list.filter((e) => !e.date || new Date(e.date) >= today);
  const past = list.filter((e) => e.date && new Date(e.date) < today);
  const soonCount = upcoming.filter((e) => {
    const d = daysUntil(e.date);
    return d !== null && d >= 0 && d <= 7;
  }).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-red-500 rounded-xl flex items-center justify-center shadow-sm">
            <FileCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Exam Schedule</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {upcoming.length} upcoming · {past.length} past
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Upcoming",
              value: upcoming.length,
              icon: <FileCheck className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
            },
            {
              label: "This Week",
              value: soonCount,
              icon: <Clock className="w-4 h-4 text-amber-500" />,
              bg: "bg-amber-50",
            },
            {
              label: "Past",
              value: past.length,
              icon: <Award className="w-4 h-4 text-gray-400" />,
              bg: "bg-gray-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-8 h-8 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
              >
                {s.icon}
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
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <FileCheck className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No exams scheduled
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {upcoming.length > 0 && (
              <div>
                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                  Upcoming
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {upcoming.map((e: StudentExam) => (
                    <ExamCard key={e.id} exam={e} />
                  ))}
                </div>
              </div>
            )}
            {past.length > 0 && (
              <div>
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                  Past
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {past.map((e: StudentExam) => (
                    <ExamCard key={e.id} exam={e} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Results() {
  const { data: results, isLoading } = useStudentExamResults();
  const list = results ?? [];

  const stats = useMemo(() => {
    const passed = list.filter(
      (r) =>
        r.status !== "absent" &&
        r.status !== "disqualified" &&
        (r.marks_obtained ?? 0) >= 50,
    ).length;
    const avg = list.length
      ? Math.round(
          list.reduce((s, r) => s + (r.marks_obtained ?? 0), 0) / list.length,
        )
      : 0;
    return { passed, failed: list.length - passed, avg };
  }, [list]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Exam Results</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {list.length} results
            </p>
          </div>
        </div>

        {!isLoading && list.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                label: "Passed",
                value: stats.passed,
                icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
                bg: "bg-emerald-50",
              },
              {
                label: "Failed",
                value: stats.failed,
                icon: <XCircle className="w-4 h-4 text-red-500" />,
                bg: "bg-red-50",
              },
              {
                label: "Avg Score",
                value: `${stats.avg}%`,
                icon: <TrendingUp className="w-4 h-4 text-indigo-500" />,
                bg: "bg-indigo-50",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
              >
                <div
                  className={`w-8 h-8 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
                >
                  {s.icon}
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900">{s.value}</p>
                  <p className="text-xs text-gray-400">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-24 bg-white rounded-2xl border border-gray-100 animate-pulse"
              />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <BarChart2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">No results yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((r: ExamResult) => (
              <ResultCard key={r.id} result={r} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, React.ComponentType> = {
  schedule: Schedule,
  results: Results,
};

export default function StudentExams() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/exams/schedule", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
