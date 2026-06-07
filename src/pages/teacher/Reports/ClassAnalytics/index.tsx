import {
  Activity,
  AlertCircle,
  BarChart2,
  BookOpen,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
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
import { useTeacherClassAnalyticsReport } from "../../../../hooks/teacher/useTeacherReports";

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

const ATTENDANCE_COLORS: Record<string, string> = {
  Present: "#10B981",
  Absent: "#EF4444",
  Late: "#F59E0B",
  Excused: "#6366F1",
};

function formatPercent(value: number | null): string {
  return value === null ? "-" : `${value}%`;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function ClassAnalytics() {
  const { data, isLoading, isError, refetch, isFetching } =
    useTeacherClassAnalyticsReport();

  const summary = data?.summary;
  const gradeDistribution =
    data?.grade_distribution.map((bucket) => ({
      grade: bucket.grade,
      count: bucket.count,
      fill: GRADE_COLORS[bucket.grade] ?? "#6366F1",
    })) ?? [];
  const gradeGroups = data
    ? [
        data.grade_distribution.reduce(
          (acc, bucket) => {
            const group = bucket.grade.charAt(0).toUpperCase();
            if (group === "A" || group === "B" || group === "C" || group === "D") {
              acc[group] += bucket.count;
            } else {
              acc.F += bucket.count;
            }
            return acc;
          },
          { name: "Distribution", A: 0, B: 0, C: 0, D: 0, F: 0 },
        ),
      ]
    : [];
  const attendanceBreakdown =
    data?.attendance_breakdown.map((bucket) => {
      const name = titleCase(bucket.status);
      return {
        name,
        value: bucket.count,
        fill: ATTENDANCE_COLORS[name] ?? "#6B7280",
      };
    }) ?? [];

  const statTiles = [
    {
      label: "Total Grades",
      value: isLoading ? "-" : summary?.grade_record_count ?? 0,
      icon: <BookOpen className="w-4 h-4 text-indigo-400" />,
      color: "text-indigo-600",
    },
    {
      label: "Pass Rate",
      value: isLoading ? "-" : formatPercent(summary?.pass_rate ?? null),
      icon: <TrendingUp className="w-4 h-4 text-emerald-400" />,
      color: "text-emerald-600",
    },
    {
      label: "Attendance Rate",
      value: isLoading ? "-" : formatPercent(summary?.attendance_rate ?? null),
      icon: <Activity className="w-4 h-4 text-blue-400" />,
      color: "text-blue-600",
    },
    {
      label: "Visible Students",
      value: isLoading ? "-" : summary?.student_count ?? 0,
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
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-cyan-500 rounded-xl flex items-center justify-center shadow-sm">
              <BarChart2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Class Analytics
              </h1>
              <p className="text-xs text-gray-400">
                Live gradebook and attendance analytics for your assigned classes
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

        {isError ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-5 text-red-700">
            <div className="flex items-center gap-2 text-sm font-bold">
              <AlertCircle className="h-4 w-4" />
              Could not load class analytics
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-xl bg-red-100 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-200"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {statTiles.map((tile) => (
                <div
                  key={tile.label}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="flex items-center gap-2 mb-1">
                    {tile.icon}
                    <p className="text-xs text-gray-400">{tile.label}</p>
                  </div>
                  <p className={`text-2xl font-bold ${tile.color}`}>
                    {tile.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h2 className="text-sm font-semibold text-gray-700 mb-1">
                  Grade Distribution
                </h2>
                <p className="text-xs text-gray-400 mb-4">
                  Gradebook records grouped by grade
                </p>
                {isLoading ? (
                  <div className="h-48 rounded-xl bg-gray-100 animate-pulse" />
                ) : gradeDistribution.length === 0 ? (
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
                      <Bar dataKey="count" name="Records" radius={[6, 6, 0, 0]}>
                        {gradeDistribution.map((entry) => (
                          <Cell key={entry.grade} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h2 className="text-sm font-semibold text-gray-700 mb-1">
                  Attendance Breakdown
                </h2>
                <p className="text-xs text-gray-400 mb-4">
                  Attendance status distribution
                </p>
                {isLoading ? (
                  <div className="h-48 rounded-xl bg-gray-100 animate-pulse" />
                ) : attendanceBreakdown.length === 0 ? (
                  <div className="h-48 flex items-center justify-center">
                    <p className="text-sm text-gray-400">No attendance data yet</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={attendanceBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                        nameKey="name"
                      >
                        {attendanceBreakdown.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => [value, "Records"]} />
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

            {gradeGroups.length > 0 && summary?.grade_record_count ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h2 className="text-sm font-semibold text-gray-700 mb-1">
                  Grade Groups
                </h2>
                <p className="text-xs text-gray-400 mb-4">A/B/C/D/F count</p>
                <ResponsiveContainer width="100%" height={120}>
                  <BarChart data={gradeGroups} layout="vertical" barCategoryGap="40%">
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
                    {(["A", "B", "C", "D", "F"] as const).map((grade) => (
                      <Bar
                        key={grade}
                        dataKey={grade}
                        stackId="grades"
                        fill={GRADE_COLORS[grade]}
                        name={`Grade ${grade}`}
                        radius={
                          grade === "A"
                            ? [6, 0, 0, 6]
                            : grade === "F"
                              ? [0, 6, 6, 0]
                              : undefined
                        }
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : null}
          </>
        )}
      </div>
    </motion.div>
  );
}
