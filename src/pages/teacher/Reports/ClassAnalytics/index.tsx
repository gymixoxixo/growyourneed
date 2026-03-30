import { Activity, BarChart2, BookOpen, TrendingUp, Users } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTeacherAttendance } from "../../../../hooks/teacher/useTeacherAttendance";
import { useTeacherGrades } from "../../../../hooks/teacher/useTeacherGrades";
import type { AttendanceRecord, Grade } from "../../../../types";

// ── grade utilities ───────────────────────────────────────────────────────────

const GRADE_ORDER = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"];
const GRADE_PASS = new Set(["A", "A-", "B+", "B", "B-", "C+", "C", "C-"]);

const GRADE_COLORS: Record<string, string> = {
  A: "#10B981",
  "A-": "#34D399",
  "B+": "#3B82F6",
  B: "#60A5FA",
  "B-": "#93C5FD",
  "C+": "#F59E0B",
  C: "#FBBF24",
  "C-": "#FCD34D",
  D: "#F97316",
  F: "#EF4444",
};

const ATT_COLORS: Record<string, string> = {
  Present: "#10B981",
  Absent: "#EF4444",
  Late: "#F59E0B",
  Excused: "#6366F1",
};

// ── component ─────────────────────────────────────────────────────────────────

export default function ClassAnalytics() {
  const { data: gradesRaw, isLoading: gradesLoading } = useTeacherGrades();
  const { data: attRaw, isLoading: attLoading } = useTeacherAttendance();

  const grades = (gradesRaw ?? []) as Grade[];
  const attendance = (attRaw ?? []) as AttendanceRecord[];
  const isLoading = gradesLoading || attLoading;

  // ── derived stats ──────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const passCount = grades.filter((g) =>
      GRADE_PASS.has(g.grade ?? ""),
    ).length;
    const passRate = grades.length
      ? Math.round((passCount / grades.length) * 100)
      : null;
    const presentCount = attendance.filter(
      (a) => a.status === "present",
    ).length;
    const attRate = attendance.length
      ? Math.round((presentCount / attendance.length) * 100)
      : null;
    return {
      totalGrades: grades.length,
      passRate,
      totalAtt: attendance.length,
      attRate,
      presentCount,
    };
  }, [grades, attendance]);

  // ── grade distribution bar chart ───────────────────────────────────────
  const gradeDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    grades.forEach((g) => {
      if (g.grade) counts[g.grade] = (counts[g.grade] ?? 0) + 1;
    });
    return GRADE_ORDER.filter((g) => counts[g] != null).map((g) => ({
      grade: g,
      count: counts[g],
      fill: GRADE_COLORS[g] ?? "#6366F1",
    }));
  }, [grades]);

  // ── attendance pie chart ───────────────────────────────────────────────
  const attPieData = useMemo(() => {
    const counts: Record<string, number> = {};
    attendance.forEach((a) => {
      const key = a.status.charAt(0).toUpperCase() + a.status.slice(1);
      counts[key] = (counts[key] ?? 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({
        name,
        value,
        fill: ATT_COLORS[name] ?? "#6B7280",
      }));
  }, [attendance]);

  // ── grade breakdown by letter (A/B/C/D/F — for stacked bar) ───────────
  const gradeGroupData = useMemo(() => {
    const groups = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    grades.forEach((g) => {
      const letter = g.grade?.charAt(0).toUpperCase() as keyof typeof groups;
      if (letter in groups) groups[letter]++;
    });
    return [{ name: "Distribution", ...groups }];
  }, [grades]);

  const STAT_TILES = [
    {
      label: "Total Grades",
      value: isLoading ? "—" : stats.totalGrades,
      icon: <BookOpen className="w-4 h-4 text-indigo-400" />,
      color: "text-indigo-600",
    },
    {
      label: "Pass Rate",
      value: isLoading
        ? "—"
        : stats.passRate != null
          ? `${stats.passRate}%`
          : "—",
      icon: <TrendingUp className="w-4 h-4 text-emerald-400" />,
      color: "text-emerald-600",
    },
    {
      label: "Attendance Rate",
      value: isLoading
        ? "—"
        : stats.attRate != null
          ? `${stats.attRate}%`
          : "—",
      icon: <Activity className="w-4 h-4 text-blue-400" />,
      color: "text-blue-600",
    },
    {
      label: "Total Records",
      value: isLoading ? "—" : stats.totalAtt,
      icon: <Users className="w-4 h-4 text-violet-400" />,
      color: "text-violet-600",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-cyan-500 rounded-xl flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Class Analytics
            </h1>
            <p className="text-xs text-gray-400">
              Grade distribution &amp; attendance breakdown
            </p>
          </div>
        </div>

        {/* ── Stats strip ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {STAT_TILES.map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
            >
              <div className="flex items-center gap-2 mb-1">
                {s.icon}
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* ── Charts ── */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Grade distribution */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-1">
              Grade Distribution
            </h2>
            <p className="text-xs text-gray-400 mb-4">
              Number of students per grade
            </p>
            {grades.length === 0 ? (
              <div className="h-48 flex items-center justify-center">
                <p className="text-sm text-gray-400">No grade data yet</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={gradeDistribution} barCategoryGap="30%">
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#F3F4F6"
                    vertical={false}
                  />
                  <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: "#F9FAFB" }} />
                  <Bar dataKey="count" name="Students" radius={[6, 6, 0, 0]}>
                    {gradeDistribution.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Attendance pie */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-1">
              Attendance Breakdown
            </h2>
            <p className="text-xs text-gray-400 mb-4">
              Attendance status distribution
            </p>
            {attendance.length === 0 ? (
              <div className="h-48 flex items-center justify-center">
                <p className="text-sm text-gray-400">No attendance data yet</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={attPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                  >
                    {attPieData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [v, "Students"]} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Grade A/B/C/D/F stacked bar ── */}
        {grades.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-1">
              Grade Groups
            </h2>
            <p className="text-xs text-gray-400 mb-4">A/B/C/D/F count</p>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart
                data={gradeGroupData}
                layout="vertical"
                barCategoryGap="40%"
              >
                <XAxis
                  type="number"
                  tick={{ fontSize: 11 }}
                  allowDecimals={false}
                />
                <YAxis type="category" dataKey="name" hide />
                <Tooltip cursor={{ fill: "#F9FAFB" }} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12 }}
                />
                {(["A", "B", "C", "D", "F"] as const).map((g) => (
                  <Bar
                    key={g}
                    dataKey={g}
                    stackId="grades"
                    fill={GRADE_COLORS[g]}
                    name={`Grade ${g}`}
                    radius={
                      g === "A"
                        ? [6, 0, 0, 6]
                        : g === "F"
                          ? [0, 6, 6, 0]
                          : undefined
                    }
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </motion.div>
  );
}
