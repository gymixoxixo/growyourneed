import { BarChart2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  Exam,
  ExamResult,
} from "../../../../hooks/teacher/useTeacherExams";
import {
  useTeacherExamResults,
  useTeacherExams,
} from "../../../../hooks/teacher/useTeacherExams";

export default function ExamResults() {
  const { data: exams } = useTeacherExams();
  const [examId, setExamId] = useState("");

  const examList = (exams as Exam[] | undefined) ?? [];
  const selectedExam = examList.find((e) => e.id === examId);
  const { data: results } = useTeacherExamResults(examId);
  const resultList = (results as ExamResult[] | undefined) ?? [];

  const avg = resultList.length
    ? Math.round(
        resultList.reduce((s, r) => s + r.marks_obtained, 0) /
          resultList.length,
      )
    : 0;
  const passCount = resultList.filter((r) => r.status === "pass").length;
  const passRate = resultList.length
    ? Math.round((passCount / resultList.length) * 100)
    : 0;

  const gradeBuckets: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  resultList.forEach((r) => {
    const g =
      r.grade ??
      (r.marks_obtained >= 90
        ? "A"
        : r.marks_obtained >= 80
          ? "B"
          : r.marks_obtained >= 70
            ? "C"
            : r.marks_obtained >= 60
              ? "D"
              : "F");
    gradeBuckets[g] = (gradeBuckets[g] ?? 0) + 1;
  });
  const chartData = Object.entries(gradeBuckets).map(([name, count]) => ({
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
          <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Exam Results</h1>
            <p className="text-xs text-gray-400">View scores & analytics</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
            Select Exam
          </label>
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-w-64"
          >
            <option value="">— Choose exam —</option>
            {examList.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title} ({e.date})
              </option>
            ))}
          </select>
        </div>

        {examId && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                {
                  label: "Total Students",
                  value: resultList.length,
                  color: "border-t-indigo-400",
                },
                {
                  label: "Average Score",
                  value: `${avg}/${selectedExam?.max_marks ?? "?"}`,
                  color: "border-t-blue-400",
                },
                {
                  label: "Pass Count",
                  value: passCount,
                  color: "border-t-green-400",
                },
                {
                  label: "Pass Rate",
                  value: `${passRate}%`,
                  color: "border-t-yellow-400",
                },
              ].map(({ label, value, color }) => (
                <div
                  key={label}
                  className={`bg-white rounded-2xl border border-gray-100 shadow-sm p-4 border-t-4 ${color}`}
                >
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {value || "—"}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">
                Grade Distribution
              </h2>
              {resultList.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">
                  No results for this exam yet.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
