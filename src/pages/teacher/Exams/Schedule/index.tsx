import { Calendar, Clock, FileCheck } from "lucide-react";
import { motion } from "motion/react";
import type { Exam } from "../../../../hooks/teacher/useTeacherExams";
import { useTeacherExams } from "../../../../hooks/teacher/useTeacherExams";

const statusColors: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-700",
  ongoing: "bg-yellow-100 text-yellow-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

export default function ExamsSchedule() {
  const { data: exams, isLoading } = useTeacherExams();
  const list = (exams as Exam[] | undefined) ?? [];
  const upcoming = [...list].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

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
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Exam Schedule</h1>
            <p className="text-xs text-gray-400">Manage exam dates & times</p>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total Exams",
              value: list.length,
              color: "border-t-indigo-400",
            },
            {
              label: "Scheduled",
              value: list.filter((e) => e.status === "scheduled").length,
              color: "border-t-blue-400",
            },
            {
              label: "Completed",
              value: list.filter((e) => e.status === "completed").length,
              color: "border-t-green-400",
            },
            {
              label: "Ongoing",
              value: list.filter((e) => e.status === "ongoing").length,
              color: "border-t-yellow-400",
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

        {/* Exam list */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              Loading…
            </div>
          ) : upcoming.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <FileCheck className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p className="text-sm">No exams scheduled</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Exam
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Time
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Room
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Marks
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((exam) => (
                  <tr
                    key={exam.id}
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {exam.title}
                    </td>
                    <td className="px-4 py-3 text-gray-500 capitalize">
                      {exam.exam_type ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{exam.date}</td>
                    <td className="px-4 py-3 text-gray-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {exam.start_time}–{exam.end_time}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {exam.room ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {exam.max_marks}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-xs font-semibold capitalize ${statusColors[exam.status] ?? "bg-gray-100 text-gray-600"}`}
                      >
                        {exam.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </motion.div>
  );
}
