import { BarChart2 } from "lucide-react";
import { motion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTeacherGrades } from "../../../../hooks/teacher/useTeacherGrades";

interface GradeRow {
  id: string;
  score: number;
  created_at?: string;
  student_name?: string;
}

function scoreBucket(score: number): string {
  if (score >= 90) return "A (90-100)";
  if (score >= 80) return "B (80-89)";
  if (score >= 70) return "C (70-79)";
  if (score >= 60) return "D (60-69)";
  return "F (<60)";
}

export default function GradebookReports() {
  const { data: grades, isLoading } = useTeacherGrades();

  const gradeList = (grades as GradeRow[] | undefined) ?? [];
  const avg = gradeList.length
    ? Math.round(gradeList.reduce((s, g) => s + g.score, 0) / gradeList.length)
    : 0;
  const highest = gradeList.length
    ? Math.max(...gradeList.map((g) => g.score))
    : 0;
  const lowest = gradeList.length
    ? Math.min(...gradeList.map((g) => g.score))
    : 0;
  const passing = gradeList.filter((g) => g.score >= 60).length;
  const failRate = gradeList.length
    ? Math.round(((gradeList.length - passing) / gradeList.length) * 100)
    : 0;

  const bucketMap: Record<string, number> = {
    "A (90-100)": 0,
    "B (80-89)": 0,
    "C (70-79)": 0,
    "D (60-69)": 0,
    "F (<60)": 0,
  };
  gradeList.forEach((g) => {
    bucketMap[scoreBucket(g.score)]++;
  });
  const chartData = Object.entries(bucketMap).map(([name, count]) => ({
    name,
    count,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Grade Reports</h1>
            <p className="text-xs text-gray-400">Performance analytics</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Class Average",
              value: `${avg}%`,
              color: "border-t-indigo-400",
            },
            {
              label: "Highest Score",
              value: `${highest}%`,
              color: "border-t-green-400",
            },
            {
              label: "Lowest Score",
              value: `${lowest}%`,
              color: "border-t-red-400",
            },
            {
              label: "Fail Rate",
              value: `${failRate}%`,
              color: "border-t-orange-400",
            },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              className={`bg-white rounded-2xl border border-gray-100 shadow-sm p-4 border-t-4 ${color}`}
            >
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-2xl font-bold text-gray-900">
                {isLoading ? "—" : value}
              </p>
            </div>
          ))}
        </div>

        {/* Distribution chart */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">
            Grade Distribution
          </h2>
          {isLoading ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
              Loading…
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </motion.div>
  );
}
