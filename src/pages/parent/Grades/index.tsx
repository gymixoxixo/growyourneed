import {
  BarChart2,
  BookOpen,
  Printer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useParentGrades } from "../../../hooks/parent/useParentGrades";
import ParentDataErrorState from "../components/ParentDataErrorState";

function letterFromScore(score: number | null, grade: string): string {
  if (grade && /^[A-F]/.test(grade)) return grade.charAt(0);
  if (score == null) return "-";
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

function gradeColor(letter: string): {
  bg: string;
  text: string;
  pill: string;
} {
  const map: Record<string, { bg: string; text: string; pill: string }> = {
    A: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      pill: "bg-emerald-500",
    },
    B: { bg: "bg-sky-50", text: "text-sky-700", pill: "bg-sky-500" },
    C: { bg: "bg-amber-50", text: "text-amber-700", pill: "bg-amber-500" },
    D: { bg: "bg-orange-50", text: "text-orange-700", pill: "bg-orange-500" },
    F: { bg: "bg-red-50", text: "text-red-700", pill: "bg-red-500" },
  };
  return (
    map[letter] ?? {
      bg: "bg-gray-50",
      text: "text-gray-600",
      pill: "bg-gray-400",
    }
  );
}

function AllGrades() {
  const { t } = useTranslation();
  const {
    data: grades = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentGrades();

  const avgOverall = useMemo(() => {
    const scored = grades.filter((g) => g.score != null);
    if (!scored.length) return null;
    return (
      scored.reduce((s, g) => s + (g.score ?? 0), 0) / scored.length
    ).toFixed(1);
  }, [grades]);

  const highestGrade = useMemo(() => {
    if (!grades.length) return null;
    return grades.reduce((best, g) =>
      (g.score ?? 0) > (best.score ?? 0) ? g : best,
    );
  }, [grades]);

  const lowestGrade = useMemo(() => {
    const scored = grades.filter((g) => g.score != null);
    if (!scored.length) return null;
    return scored.reduce((worst, g) =>
      (g.score ?? 0) < (worst.score ?? 0) ? g : worst,
    );
  }, [grades]);

  // Group by student_name
  const grouped = useMemo(() => {
    const m = new Map<string, typeof grades>();
    for (const g of grades) {
      const key = g.student_name ?? g.student_id;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(g);
    }
    return m;
  }, [grades]);

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-48 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.grades.errorTitle", "Grades unavailable")}
        description={t(
          "parent.grades.errorDescription",
          "Your children's academic records could not be loaded right now.",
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
            <BookOpen className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">All Grades</h1>
              <p className="text-indigo-200 text-xs">
                {grades.length} grade{grades.length !== 1 ? "s" : ""} recorded
              </p>
            </div>
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              label: "Overall Average",
              value: avgOverall ? `${avgOverall}%` : "-",
              icon: <BarChart2 className="w-5 h-5" />,
              bg: "bg-linear-to-br from-indigo-50 to-white",
              iconBg: "bg-indigo-500",
              text: "text-indigo-700",
            },
            {
              label: "Best Subject",
              value:
                highestGrade?.course_name?.split(" ").slice(0, 2).join(" ") ??
                "-",
              sub:
                highestGrade?.score != null
                  ? `${highestGrade.score}%`
                  : undefined,
              icon: <TrendingUp className="w-5 h-5" />,
              bg: "bg-linear-to-br from-emerald-50 to-white",
              iconBg: "bg-emerald-500",
              text: "text-emerald-700",
            },
            {
              label: "Needs Attention",
              value:
                lowestGrade?.course_name?.split(" ").slice(0, 2).join(" ") ??
                "-",
              sub:
                lowestGrade?.score != null
                  ? `${lowestGrade.score}%`
                  : undefined,
              icon: <TrendingDown className="w-5 h-5" />,
              bg: "bg-linear-to-br from-red-50 to-white",
              iconBg: "bg-red-400",
              text: "text-red-600",
            },
          ].map((s) => (
            <div
              key={s.label}
              className={`${s.bg} rounded-2xl p-4 flex items-center gap-3`}
            >
              <div
                className={`w-10 h-10 ${s.iconBg} rounded-xl flex items-center justify-center text-white shrink-0`}
              >
                {s.icon}
              </div>
              <div>
                <p className={`text-lg font-black ${s.text} leading-tight`}>
                  {s.value}
                </p>
                {s.sub && <p className="text-xs text-gray-500">{s.sub}</p>}
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Grade cards per child */}
        {grades.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-indigo-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
              <BookOpen className="w-7 h-7 text-indigo-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No grades recorded yet
            </p>
            <p className="text-xs text-gray-400">
              Grades will appear here once posted
            </p>
          </div>
        ) : (
          Array.from(grouped.entries()).map(([childName, childGrades]) => {
            const childAvg =
              childGrades.filter((g) => g.score != null).length > 0
                ? (
                    childGrades.reduce((s, g) => s + (g.score ?? 0), 0) /
                    childGrades.filter((g) => g.score != null).length
                  ).toFixed(1)
                : null;

            return (
              <div
                key={childName}
                className="bg-white border border-gray-100 rounded-2xl overflow-hidden"
              >
                {/* Child header */}
                <div className="px-5 py-3 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-indigo-800">
                    {childName}
                  </h2>
                  {childAvg && (
                    <span className="text-xs font-bold bg-indigo-500 text-white px-2.5 py-0.5 rounded-full">
                      Avg {childAvg}%
                    </span>
                  )}
                </div>

                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {childGrades.map((g) => {
                    const letter = letterFromScore(g.score, g.grade);
                    const col = gradeColor(letter);
                    const pct = g.score ?? 0;

                    return (
                      <div
                        key={g.id}
                        className={`${col.bg} rounded-2xl p-3.5 relative overflow-hidden`}
                      >
                        {/* letter badge */}
                        <div
                          className={`absolute inset-e-3 top-3 w-9 h-9 ${col.pill} rounded-xl flex items-center justify-center text-white text-base font-black shadow-sm`}
                        >
                          {letter}
                        </div>

                        <p
                          className={`text-sm font-bold ${col.text} pr-12 leading-snug`}
                        >
                          {g.course_name ?? "Unknown course"}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {g.semester ?? "-"}
                        </p>

                        {/* Score bar */}
                        <div className="mt-3">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-400">Score</span>
                            <span className={`font-bold ${col.text}`}>
                              {g.score != null ? `${g.score}%` : "-"}
                            </span>
                          </div>
                          <div className="h-1.5 bg-white/60 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${col.pill} rounded-full transition-all duration-700`}
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                        </div>

                        {g.comments && (
                          <p className="text-[10px] text-gray-500 mt-2 italic line-clamp-2">
                            "{g.comments}"
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function ReportCard() {
  const { t } = useTranslation();
  const {
    data: grades = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentGrades();

  const grouped = useMemo(() => {
    const m = new Map<string, typeof grades>();
    for (const g of grades) {
      const key = g.student_name ?? g.student_id;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(g);
    }
    return m;
  }, [grades]);

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.grades.errorTitle", "Grades unavailable")}
        description={t(
          "parent.grades.errorDescription",
          "Your children's academic records could not be loaded right now.",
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
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <BarChart2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Report Cards</h1>
              <p className="text-xs text-gray-400">Detailed academic report</p>
            </div>
          </div>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-indigo-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-indigo-700 transition print:hidden"
          >
            <Printer className="w-4 h-4" /> Print report
          </button>
        </div>
        {grades.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-indigo-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
              <BarChart2 className="w-7 h-7 text-indigo-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No grades recorded yet
            </p>
            <p className="text-xs text-gray-400">
              Report cards will appear here once grades are posted
            </p>
          </div>
        ) : (
          Array.from(grouped.entries()).map(([childName, childGrades]) => {
            const bySemester = childGrades.reduce<
              Record<string, typeof childGrades>
            >((acc, g) => {
              const sem = g.semester ?? "General";
              if (!acc[sem]) acc[sem] = [];
              acc[sem].push(g);
              return acc;
            }, {});

            const gpa =
              childGrades.filter((g) => g.score != null).length > 0
                ? (
                    childGrades.reduce((s, g) => s + (g.score ?? 0), 0) /
                    childGrades.filter((g) => g.score != null).length
                  ).toFixed(1)
                : null;

            return (
              <div
                key={childName}
                className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm"
              >
                {/* Report card header */}
                <div className="bg-linear-to-br from-indigo-600 to-indigo-900 px-6 py-5 text-white">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-xl font-black">{childName}</h2>
                      <p className="text-indigo-200 text-sm">Academic Report</p>
                    </div>
                    {gpa && (
                      <div className="text-end">
                        <p className="text-3xl font-black">{gpa}%</p>
                        <p className="text-indigo-200 text-xs">GPA</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Table by semester */}
                {Object.entries(bySemester).map(([sem, semGrades]) => (
                  <div key={sem}>
                    <div className="px-5 py-2 bg-gray-50 border-y border-gray-100">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {sem}
                      </p>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-50">
                          <th className="text-start px-5 py-2.5 text-xs font-semibold text-gray-400">
                            Subject
                          </th>
                          <th className="text-center px-3 py-2.5 text-xs font-semibold text-gray-400">
                            Score
                          </th>
                          <th className="text-center px-3 py-2.5 text-xs font-semibold text-gray-400">
                            Grade
                          </th>
                          <th className="text-end px-5 py-2.5 text-xs font-semibold text-gray-400">
                            Remarks
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {semGrades.map((g) => {
                          const letter = letterFromScore(g.score, g.grade);
                          const col = gradeColor(letter);
                          return (
                            <tr key={g.id} className="hover:bg-gray-50/50">
                              <td className="px-5 py-3 font-medium text-gray-900">
                                {g.course_name ?? "-"}
                              </td>
                              <td className="px-3 py-3 text-center text-gray-500">
                                {g.score != null ? `${g.score}%` : "-"}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span
                                  className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-black text-white ${col.pill}`}
                                >
                                  {letter}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-end text-xs text-gray-400">
                                {g.comments ? (
                                  <span className="italic">{g.comments}</span>
                                ) : (
                                  <span className="text-gray-200">-</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "all-grades": AllGrades,
  "report-card": ReportCard,
};

export default function ParentGrades() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/grades/all-grades", { replace: true });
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
