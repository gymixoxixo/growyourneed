import { BarChart2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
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
  usePublishTeacherExamResult,
  useTeacherExamResults,
  useTeacherExams,
  useWithholdTeacherExamResult,
} from "../../../../hooks/teacher/useTeacherExams";

export default function ExamResults() {
  const { t } = useTranslation();
  const { data: exams } = useTeacherExams();
  const [examId, setExamId] = useState("");

  const examList = (exams as Exam[] | undefined) ?? [];
  const selectedExam = examList.find((e) => e.id === examId);
  const { data: results } = useTeacherExamResults(examId);
  const publishResult = usePublishTeacherExamResult();
  const withholdResult = useWithholdTeacherExamResult();
  const resultList = (results as ExamResult[] | undefined) ?? [];

  const isPassingResult = (result: ExamResult) =>
    result.status !== "absent" &&
    result.status !== "disqualified" &&
    result.marks_obtained !== null &&
    result.marks_obtained >= (selectedExam?.passing_marks ?? 50);

  const avg = resultList.length
    ? Math.round(
        resultList.reduce((s, r) => s + (r.marks_obtained ?? 0), 0) /
          resultList.length,
      )
    : 0;
  const passCount = resultList.filter(isPassingResult).length;
  const passRate = resultList.length
    ? Math.round((passCount / resultList.length) * 100)
    : 0;

  const gradeBuckets: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  resultList.forEach((r) => {
    const marksObtained = r.marks_obtained ?? 0;
    const g =
      r.grade ??
      (marksObtained >= 90
        ? "A"
        : marksObtained >= 80
          ? "B"
          : marksObtained >= 70
            ? "C"
            : marksObtained >= 60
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

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-700">
                  {t("teacher.exams.result_publishing", "Result Publishing")}
                </h2>
              </div>
              {resultList.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">
                  {t(
                    "teacher.exams.no_publishable_results",
                    "No result rows to publish.",
                  )}
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {resultList.map((result) => (
                    <div
                      key={result.id}
                      className="flex items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900">
                          {result.student_name ?? result.student_id.slice(0, 8)}
                        </p>
                        <p className="text-xs text-gray-400">
                          {result.marks_obtained ?? "-"} marks -{" "}
                          {result.publish_status}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          if (result.publish_status === "published") {
                            withholdResult.mutate(
                              { id: result.id, examId },
                              {
                                onSuccess: () =>
                                  toast.success(
                                    t(
                                      "teacher.exams.result_withheld",
                                      "Result withheld",
                                    ),
                                  ),
                                onError: () =>
                                  toast.error(
                                    t(
                                      "teacher.exams.result_withhold_error",
                                      "Failed to withhold result",
                                    ),
                                  ),
                              },
                            );
                          } else {
                            publishResult.mutate(
                              { id: result.id, examId },
                              {
                                onSuccess: () =>
                                  toast.success(
                                    t(
                                      "teacher.exams.result_published",
                                      "Result published",
                                    ),
                                  ),
                                onError: () =>
                                  toast.error(
                                    t(
                                      "teacher.exams.result_publish_error",
                                      "Failed to publish result",
                                    ),
                                  ),
                              },
                            );
                          }
                        }}
                        disabled={
                          publishResult.isPending || withholdResult.isPending
                        }
                        className="shrink-0 rounded-xl border border-indigo-100 px-3 py-1.5 text-xs font-bold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
                      >
                        {result.publish_status === "published"
                          ? t("teacher.exams.withhold_result", "Withhold")
                          : t("teacher.exams.publish_result", "Publish")}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
