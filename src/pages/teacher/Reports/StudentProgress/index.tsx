import { Award, Brain, TrendingDown, TrendingUp, Users } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useTeacherGrades } from "../../../../hooks/teacher/useTeacherGrades";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";

// â”€â”€ types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface StudentRecord {
  id: string;
  name: string;
  email: string;
}
interface GradeRow {
  id: string;
  student_id: string;
  score: number;
  created_at?: string;
}

interface StudentStat {
  id: string;
  name: string;
  email: string;
  avg: number;
  trend: number;
  count: number;
  tier: { label: string; bg: string; text: string; bar: string; ring: string };
}

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function tierOf(avg: number) {
  if (avg >= 90)
    return {
      label: "Excellent",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      bar: "bg-emerald-500",
      ring: "stroke-emerald-500",
    };
  if (avg >= 80)
    return {
      label: "Good",
      bg: "bg-indigo-50",
      text: "text-indigo-700",
      bar: "bg-indigo-500",
      ring: "stroke-indigo-500",
    };
  if (avg >= 70)
    return {
      label: "Fair",
      bg: "bg-amber-50",
      text: "text-amber-700",
      bar: "bg-amber-500",
      ring: "stroke-amber-500",
    };
  if (avg >= 60)
    return {
      label: "Below Avg",
      bg: "bg-orange-50",
      text: "text-orange-700",
      bar: "bg-orange-500",
      ring: "stroke-orange-500",
    };
  return {
    label: "At Risk",
    bg: "bg-red-50",
    text: "text-red-700",
    bar: "bg-red-500",
    ring: "stroke-red-500",
  };
}

function avatarBg(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-sky-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
  ];
  return COLORS[n % COLORS.length];
}

// â”€â”€ ring SVG â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ScoreRing({ pct, tier }: { pct: number; tier: StudentStat["tier"] }) {
  const r = 20;
  const circ = 2 * Math.PI * r;
  const dash = Math.min((pct / 100) * circ, circ);
  return (
    <svg width="52" height="52" className="-rotate-90">
      <circle
        cx="26"
        cy="26"
        r={r}
        fill="none"
        stroke="#f3f4f6"
        strokeWidth="5"
      />
      <circle
        cx="26"
        cy="26"
        r={r}
        fill="none"
        strokeWidth="5"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        className={`transition-all duration-700 ${tier.ring}`}
      />
    </svg>
  );
}

// â”€â”€ student card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function StudentCard({
  student,
  rank,
}: {
  student: StudentStat;
  rank: number;
}) {
  const { name, avg, trend, count, tier } = student;
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const trendUp = trend > 0;
  const trendFlat = trend === 0;

  return (
    <div
      className={`relative bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden`}
    >
      {/* Rank badge */}
      {rank <= 3 && (
        <div
          className={`absolute top-3 inset-e-3 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${rank === 1 ? "bg-amber-400 text-white" : rank === 2 ? "bg-gray-300 text-white" : "bg-orange-400 text-white"}`}
        >
          {rank}
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center gap-3 mb-4">
        <div
          className={`w-10 h-10 ${avatarBg(student.id)} rounded-xl flex items-center justify-center shrink-0`}
        >
          <span className="text-white text-sm font-bold">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate">{name}</p>
          <p className="text-xs text-gray-400 truncate">{student.email}</p>
        </div>
      </div>

      {/* Score area */}
      <div className="flex items-center justify-between mb-3">
        {/* Progress ring */}
        <div className="relative">
          <ScoreRing pct={avg} tier={tier} />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-700">
            {avg}%
          </span>
        </div>

        {/* Stats */}
        <div className="flex-1 ps-4 space-y-2">
          {/* Progress bar */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-400">Avg Score</span>
              <span className="font-semibold text-gray-700">{avg}%</span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full ${tier.bar} rounded-full transition-all duration-700`}
                style={{ width: `${avg}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-400">
              {count} grade{count !== 1 ? "s" : ""}
            </span>
            <span
              className={`flex items-center gap-0.5 font-medium ${trendFlat ? "text-gray-400" : trendUp ? "text-emerald-600" : "text-red-600"}`}
            >
              {trendFlat ? (
                "â€”"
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

      {/* Tier badge */}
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

// â”€â”€ page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function StudentProgress() {
  const { data: students, isLoading } = useTeacherStudents();
  const { data: grades } = useTeacherGrades();

  const progressData: StudentStat[] = useMemo(() => {
    const studentList = (students as StudentRecord[] | undefined) ?? [];
    const gradeList = (grades as GradeRow[] | undefined) ?? [];
    return studentList
      .map((s) => {
        const sg = gradeList.filter((g) => g.student_id === s.id);
        const avg = sg.length
          ? Math.round(sg.reduce((sum, g) => sum + g.score, 0) / sg.length)
          : 0;
        const trend =
          sg.length >= 2 ? sg[sg.length - 1].score - sg[0].score : 0;
        return { ...s, avg, trend, count: sg.length, tier: tierOf(avg) };
      })
      .sort((a, b) => b.avg - a.avg);
  }, [students, grades]);

  const overview = useMemo(() => {
    if (!progressData.length) return { avg: 0, excellent: 0, atRisk: 0 };
    const avg = Math.round(
      progressData.reduce((s, p) => s + p.avg, 0) / progressData.length,
    );
    const excellent = progressData.filter((p) => p.avg >= 90).length;
    const atRisk = progressData.filter((p) => p.avg < 60).length;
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
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-purple-500 rounded-xl flex items-center justify-center shadow-sm">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Student Progress
            </h1>
            <p className="text-xs text-gray-400">
              Track & compare individual student performance
            </p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total Students",
              value: progressData.length,
              icon: <Users className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Class Average",
              value: `${overview.avg}%`,
              icon: <Brain className="w-4 h-4 text-purple-500" />,
              bg: "bg-purple-50",
            },
            {
              label: "Excellent (â‰¥90)",
              value: overview.excellent,
              icon: <Award className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "At Risk (<60)",
              value: overview.atRisk,
              icon: <TrendingDown className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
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

        {/* Cards grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : progressData.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No student data yet</p>
            <p className="text-xs text-gray-400 mt-1">
              Grades will appear here once entered
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {progressData.map((s, i) => (
              <StudentCard key={s.id} student={s} rank={i + 1} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
