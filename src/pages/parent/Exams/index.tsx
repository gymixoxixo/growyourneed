import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useParentExamResults,
  useParentExams,
} from "../../../hooks/parent/useParentExams";
import ParentDataErrorState from "../components/ParentDataErrorState";

// ── helpers ───────────────────────────────────────────────────────────────────

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000);
}

function resultColor(pct: number): { ring: string; text: string; bg: string } {
  if (pct >= 85)
    return {
      ring: "stroke-emerald-500",
      text: "text-emerald-600",
      bg: "bg-emerald-50",
    };
  if (pct >= 70)
    return { ring: "stroke-sky-500", text: "text-sky-600", bg: "bg-sky-50" };
  if (pct >= 50)
    return {
      ring: "stroke-amber-400",
      text: "text-amber-600",
      bg: "bg-amber-50",
    };
  return { ring: "stroke-red-400", text: "text-red-600", bg: "bg-red-50" };
}

// ── ScoreRing ─────────────────────────────────────────────────────────────────

function ScoreRing({ pct, size = 56 }: { pct: number; size?: number }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const dash = circ * Math.min(pct / 100, 1);
  const col = resultColor(pct);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={4}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          className={col.ring}
          strokeWidth={4}
          strokeDasharray={circ}
          strokeDashoffset={circ - dash}
          strokeLinecap="round"
        />
      </svg>
      <span className={`absolute text-xs font-black ${col.text}`}>{pct}%</span>
    </div>
  );
}

// ── ExamSchedule ──────────────────────────────────────────────────────────────

function ExamSchedule() {
  const { t } = useTranslation();
  const { data: exams = [], isError, isFetching, isLoading, refetch } =
    useParentExams();

  const sorted = [...exams].sort((a, b) => {
    const da = a.exam_date ? new Date(a.exam_date).getTime() : Infinity;
    const db = b.exam_date ? new Date(b.exam_date).getTime() : Infinity;
    return da - db;
  });

  const upcoming = sorted.filter(
    (e) => !e.exam_date || new Date(e.exam_date) >= new Date(),
  );
  const past = sorted.filter(
    (e) => e.exam_date && new Date(e.exam_date) < new Date(),
  );

  function ExamCard({ exam }: { exam: (typeof exams)[number] }) {
    const days = daysUntil(exam.exam_date);
    const isPast = days !== null && days < 0;
    const isToday = days === 0;
    const isSoon = days !== null && days > 0 && days <= 3;

    return (
      <div
        className={`bg-white border-2 rounded-2xl overflow-hidden hover:shadow-md transition-all hover:-translate-y-0.5 ${
          isPast
            ? "border-gray-100"
            : isSoon || isToday
              ? "border-amber-200"
              : "border-gray-100"
        }`}
      >
        <div
          className={`h-1 w-full ${isPast ? "bg-gray-200" : isSoon || isToday ? "bg-amber-400" : "bg-indigo-500"}`}
        />
        <div className="p-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center shrink-0 ${
                isPast ? "bg-gray-100" : "bg-indigo-50"
              }`}
            >
              {exam.exam_date ? (
                <>
                  <span
                    className={`text-[10px] font-bold uppercase ${isPast ? "text-gray-400" : "text-indigo-400"}`}
                  >
                    {new Date(exam.exam_date).toLocaleDateString("en-US", {
                      month: "short",
                    })}
                  </span>
                  <span
                    className={`text-lg font-black leading-none ${isPast ? "text-gray-500" : "text-indigo-700"}`}
                  >
                    {new Date(exam.exam_date).getDate()}
                  </span>
                </>
              ) : (
                <Calendar className="w-5 h-5 text-gray-300" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-gray-900 leading-snug">
                  {exam.title}
                </h3>
                {days != null && !isPast && (
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                      isToday
                        ? "bg-orange-100 text-orange-700"
                        : isSoon
                          ? "bg-amber-100 text-amber-700"
                          : "bg-indigo-50 text-indigo-700"
                    }`}
                  >
                    {isToday ? "TODAY" : `${days}d`}
                  </span>
                )}
              </div>
              {exam.subject && (
                <p className="text-xs text-gray-400 mt-0.5">{exam.subject}</p>
              )}
              {exam.student_name && (
                <p className="text-[11px] font-semibold text-indigo-500 mt-0.5">
                  {exam.student_name}
                </p>
              )}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="bg-gray-50 rounded-xl py-1.5">
              <p className="text-xs font-bold text-gray-700">
                {exam.start_time ? exam.start_time.slice(0, 5) : "—"}
              </p>
              <p className="text-[10px] text-gray-400">Time</p>
            </div>
            <div className="bg-gray-50 rounded-xl py-1.5">
              <p className="text-xs font-bold text-gray-700">
                {exam.duration_minutes ? `${exam.duration_minutes}m` : "—"}
              </p>
              <p className="text-[10px] text-gray-400">Duration</p>
            </div>
            <div className="bg-gray-50 rounded-xl py-1.5">
              <p className="text-xs font-bold text-gray-700">
                {exam.total_marks ?? "—"}
              </p>
              <p className="text-[10px] text-gray-400">Marks</p>
            </div>
          </div>

          {exam.room && (
            <p className="mt-2 text-[10px] text-gray-400 flex items-center gap-1">
              <BookOpen className="w-3 h-3" /> Room: {exam.room}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-52 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.exams.errorTitle", "Exam schedule unavailable")}
        description={t(
          "parent.exams.errorDescription",
          "Your family's exam schedule could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="indigo"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-indigo-600 to-violet-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <Calendar className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Exam Schedule</h1>
              <p className="text-indigo-200 text-xs">
                {exams.length} exam{exams.length !== 1 ? "s" : ""} total
              </p>
            </div>
          </div>
        </div>

        {exams.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-3 bg-linear-to-br from-indigo-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
              <Calendar className="w-7 h-7 text-indigo-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No exams scheduled
            </p>
            <p className="text-xs text-gray-400">
              Upcoming exams will appear here
            </p>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-indigo-700 flex items-center gap-1.5 mb-3">
                  <div className="w-6 h-6 rounded-lg bg-indigo-500 flex items-center justify-center">
                    <Clock className="w-3 h-3 text-white" />
                  </div>
                  Upcoming Exams ({upcoming.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {upcoming.map((e) => (
                    <ExamCard key={`${e.id}-${e.student_id ?? "school"}`} exam={e} />
                  ))}
                </div>
              </div>
            )}
            {past.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-gray-400 flex items-center gap-1.5 mb-3">
                  <div className="w-6 h-6 rounded-lg bg-gray-200 flex items-center justify-center">
                    <CheckCircle2 className="w-3 h-3 text-white" />
                  </div>
                  Past Exams ({past.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {past.map((e) => (
                    <ExamCard key={`${e.id}-${e.student_id ?? "school"}`} exam={e} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── ExamResults ───────────────────────────────────────────────────────────────

function ExamResults() {
  const { t } = useTranslation();
  const {
    data: results = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentExamResults();

  if (isLoading) {
    return (
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.exams.resultsErrorTitle", "Exam results unavailable")}
        description={t(
          "parent.exams.resultsErrorDescription",
          "Your family's published exam results could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="amber"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shadow-sm">
            <Award className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Exam Results</h1>
            <p className="text-xs text-gray-400">
              {results.length} result{results.length !== 1 ? "s" : ""} available
            </p>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-3 bg-linear-to-br from-amber-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 flex items-center justify-center">
              <FileText className="w-7 h-7 text-amber-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No results available yet
            </p>
            <p className="text-xs text-gray-400">
              Results will appear after exams are graded
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {results.map((r) => {
              const pct =
                r.marks_obtained != null ? Math.round(r.marks_obtained) : 0;
              const col = resultColor(pct);
              const passed = r.status === "graded" && pct >= 50;

              return (
                <div
                  key={r.id}
                  className={`bg-white border-2 ${passed ? "border-emerald-100" : "border-red-100"} rounded-2xl overflow-hidden hover:shadow-md transition-all hover:-translate-y-0.5`}
                >
                  <div
                    className={`h-1 w-full ${passed ? "bg-emerald-400" : "bg-red-400"}`}
                  />
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-gray-900 truncate">
                          {r.exam_title ?? "Exam"}
                        </h3>
                        <p className="text-xs text-gray-400">
                          {r.student_name ?? "—"}
                        </p>
                      </div>
                      {r.marks_obtained != null && <ScoreRing pct={pct} />}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className={`${col.bg} rounded-xl p-2.5 text-center`}>
                        <p className={`text-base font-black ${col.text}`}>
                          {r.marks_obtained ?? "—"}
                        </p>
                        <p className="text-[10px] text-gray-400">Marks</p>
                      </div>
                      <div
                        className={`${passed ? "bg-emerald-50" : "bg-red-50"} rounded-xl p-2.5 text-center`}
                      >
                        <div
                          className={`flex items-center justify-center gap-1 ${passed ? "text-emerald-600" : "text-red-500"}`}
                        >
                          {passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <p className="text-xs font-black">
                            {r.grade ?? (passed ? "Pass" : "Fail")}
                          </p>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          Result
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  schedule: ExamSchedule,
  results: ExamResults,
};

export default function ParentExams() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/exams/schedule", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
