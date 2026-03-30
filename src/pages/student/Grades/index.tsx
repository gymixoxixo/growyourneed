import {
  Award,
  BarChart2,
  FileText,
  Minus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { StudentGrade } from "../../../hooks/student/useStudentGrades";
import { useStudentGrades } from "../../../hooks/student/useStudentGrades";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function letterFromScore(score: number | null, grade: string): string {
  if (grade && /^[A-F]/.test(grade)) return grade.charAt(0);
  if (score == null) return "â€”";
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

interface GradeStyle {
  bg: string;
  text: string;
  bar: string;
  glow: string;
}

function gradeStyle(letter: string): GradeStyle {
  switch (letter) {
    case "A":
      return {
        bg: "bg-emerald-50",
        text: "text-emerald-700",
        bar: "bg-emerald-500",
        glow: "ring-emerald-200",
      };
    case "B":
      return {
        bg: "bg-indigo-50",
        text: "text-indigo-700",
        bar: "bg-indigo-500",
        glow: "ring-indigo-200",
      };
    case "C":
      return {
        bg: "bg-amber-50",
        text: "text-amber-700",
        bar: "bg-amber-500",
        glow: "ring-amber-200",
      };
    case "D":
      return {
        bg: "bg-orange-50",
        text: "text-orange-700",
        bar: "bg-orange-500",
        glow: "ring-orange-200",
      };
    case "F":
      return {
        bg: "bg-red-50",
        text: "text-red-700",
        bar: "bg-red-500",
        glow: "ring-red-200",
      };
    default:
      return {
        bg: "bg-gray-50",
        text: "text-gray-600",
        bar: "bg-gray-400",
        glow: "ring-gray-200",
      };
  }
}

// â”€â”€ GPA ring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function GpaRing({ avg }: { avg: number }) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const fill = Math.min((avg / 100) * circ, circ);
  const color =
    avg >= 85
      ? "#10b981"
      : avg >= 70
        ? "#6366f1"
        : avg >= 55
          ? "#f59e0b"
          : "#ef4444";
  const letter = letterFromScore(avg, "");

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-24 h-24">
        <svg className="-rotate-90 w-full h-full">
          <circle
            cx="48"
            cy="48"
            r={r}
            fill="none"
            stroke="#f3f4f6"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeDasharray={`${fill} ${circ}`}
            strokeLinecap="round"
            stroke={color}
            className="transition-all duration-1000"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-gray-900">
            {avg.toFixed(0)}
          </span>
          <span className="text-xs text-gray-400 -mt-0.5">/ 100</span>
        </div>
      </div>
      <span
        className={`mt-2 text-sm font-bold px-3 py-0.5 rounded-full ${gradeStyle(letter).bg} ${gradeStyle(letter).text}`}
      >
        Grade {letter}
      </span>
    </div>
  );
}

// â”€â”€ grade card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function GradeCard({
  grade,
  prev,
}: {
  grade: StudentGrade;
  prev: StudentGrade | undefined;
}) {
  const score = grade.score ?? 0;
  const letter = letterFromScore(grade.score, grade.grade);
  const st = gradeStyle(letter);
  const trend = prev?.score != null ? score - prev.score : 0;

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden">
      {/* Top accent */}
      <div className={`h-1 -mx-5 -mt-5 mb-4 ${st.bar}`} />

      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold text-gray-900 leading-snug">
            {grade.course_name ?? "â€”"}
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">{grade.semester ?? ""}</p>
        </div>
        <span
          className={`text-xl font-black px-3 py-1 rounded-xl ${st.bg} ${st.text} ring-2 ${st.glow} shrink-0`}
        >
          {letter}
        </span>
      </div>

      {/* Score bar */}
      <div className="mb-3">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-gray-400">Score</span>
          <span className="font-semibold text-gray-700">{score}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full ${st.bar} rounded-full transition-all duration-700`}
            style={{ width: `${score}%` }}
          />
        </div>
      </div>

      {/* Trend & comments */}
      <div className="flex items-center justify-between text-xs">
        {trend !== 0 ? (
          <span
            className={`flex items-center gap-1 font-medium ${trend > 0 ? "text-emerald-600" : "text-red-500"}`}
          >
            {trend > 0 ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" />
            )}
            {trend > 0 ? "+" : ""}
            {trend.toFixed(0)} pts
          </span>
        ) : (
          <span className="flex items-center gap-1 text-gray-400">
            <Minus className="w-3 h-3" />
            Stable
          </span>
        )}
        {grade.comments && (
          <span className="text-gray-400 truncate max-w-30">
            {grade.comments}
          </span>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 animate-pulse">
      <div className="h-1 -mx-5 -mt-5 mb-4 bg-gray-100" />
      <div className="flex justify-between mb-4">
        <div className="space-y-1 flex-1">
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-1/3" />
        </div>
        <div className="w-12 h-10 bg-gray-100 rounded-xl" />
      </div>
      <div className="h-2 bg-gray-100 rounded-full mb-3" />
      <div className="flex justify-between">
        <div className="h-3 bg-gray-100 rounded w-1/4" />
        <div className="h-3 bg-gray-100 rounded w-1/3" />
      </div>
    </div>
  );
}

// â”€â”€ sub-pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function MyGrades() {
  const { data: grades, isLoading } = useStudentGrades();
  const list = grades ?? [];

  const avg = useMemo(() => {
    const scored = list.filter((g) => g.score != null);
    if (!scored.length) return 0;
    return scored.reduce((s, g) => s + (g.score ?? 0), 0) / scored.length;
  }, [list]);

  const countByLetter = useMemo(() => {
    const map: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    list.forEach((g) => {
      const l = letterFromScore(g.score, g.grade);
      if (l in map) map[l]++;
    });
    return map;
  }, [list]);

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
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">My Grades</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {list.length} grade records
            </p>
          </div>
        </div>

        {/* Overview panel */}
        {!isLoading && list.length > 0 && (
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <GpaRing avg={avg} />
              <div className="flex-1 grid grid-cols-5 gap-2 w-full">
                {(["A", "B", "C", "D", "F"] as const).map((letter) => {
                  const st = gradeStyle(letter);
                  return (
                    <div
                      key={letter}
                      className={`${st.bg} rounded-xl p-3 text-center`}
                    >
                      <p className={`text-xl font-black ${st.text}`}>
                        {countByLetter[letter]}
                      </p>
                      <p className={`text-xs font-bold ${st.text}`}>{letter}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Grade cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <BarChart2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No grades available yet
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((g: StudentGrade, i: number) => (
              <GradeCard key={g.id} grade={g} prev={list[i - 1]} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Transcript() {
  const { data: grades, isLoading } = useStudentGrades();
  const list = grades ?? [];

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
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Transcript</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {list.length} records
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-50 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <Award className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>No transcript records</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  {["Course", "Grade", "Score", "Semester", "Comments"].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-start px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {list.map((g: StudentGrade) => {
                  const letter = letterFromScore(g.score, g.grade);
                  const st = gradeStyle(letter);
                  return (
                    <tr
                      key={g.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-5 py-3 font-semibold text-gray-800">
                        {g.course_name ?? "â€”"}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${st.bg} ${st.text}`}
                        >
                          {letter}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-700 font-bold">
                        {g.score != null ? `${g.score}%` : "â€”"}
                      </td>
                      <td className="px-5 py-3 text-gray-500">
                        {g.semester ?? "â€”"}
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">
                        {g.comments ?? "â€”"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, React.ComponentType> = {
  "my-grades": MyGrades,
  transcript: Transcript,
};

export default function StudentGrades() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/grades/my-grades", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
