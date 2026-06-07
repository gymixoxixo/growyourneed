import { AlertCircle, Phone, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import type {
  TeacherReportRiskLevel,
  TeacherReportRiskReason,
} from "../../../../../shared/teacher-reports";
import { useTeacherAtRiskStudents } from "../../../../hooks/teacher/useTeacherReports";

const riskStyles: Record<
  TeacherReportRiskLevel,
  { label: string; text: string; bg: string; border: string }
> = {
  high: {
    label: "High Risk",
    text: "text-red-700",
    bg: "bg-red-100",
    border: "border-red-200 border-l-4 border-l-red-500",
  },
  medium: {
    label: "Medium Risk",
    text: "text-orange-700",
    bg: "bg-orange-100",
    border: "border-orange-200 border-l-4 border-l-orange-500",
  },
  low: {
    label: "Low Risk",
    text: "text-yellow-700",
    bg: "bg-yellow-100",
    border: "border-yellow-200 border-l-4 border-l-yellow-500",
  },
  on_track: {
    label: "On Track",
    text: "text-green-700",
    bg: "bg-green-100",
    border: "border-gray-100",
  },
};

const reasonLabels: Record<TeacherReportRiskReason, string> = {
  low_average_score: "Low average score",
  falling_score_trend: "Falling score trend",
  high_absences: "High absences",
  low_attendance_rate: "Low attendance rate",
};

function formatPercent(value: number | null): string {
  return value === null ? "-" : `${value}%`;
}

export default function AtRisk() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch, isFetching } =
    useTeacherAtRiskStudents();
  const students = data ?? [];
  const highCount = students.filter((student) => student.risk_level === "high").length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center shadow-sm">
              <AlertCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                At-Risk Students
              </h1>
              <p className="text-xs text-gray-400">
                {highCount > 0
                  ? `${highCount} high risk identified`
                  : "Monitoring student performance and attendance"}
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
              Could not load at-risk students
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-xl bg-red-100 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-200"
            >
              Try again
            </button>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-28 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="h-full rounded-xl bg-gray-100 animate-pulse" />
              </div>
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center text-gray-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-green-300" />
            <p className="text-sm font-medium text-green-600">
              No currently flagged students
            </p>
            <p className="mt-1 text-xs text-gray-400">
              Risk appears here when grades, attendance, or trends cross the report thresholds.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {students.map((student) => {
              const style = riskStyles[student.risk_level];
              return (
                <div
                  key={student.student_id}
                  className={`bg-white rounded-2xl border shadow-sm p-5 ${style.border}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-semibold text-gray-900">
                          {student.student_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-semibold ${style.bg} ${style.text}`}
                        >
                          {style.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {student.student_email ?? "No email on record"}
                      </p>
                      <div className="flex flex-wrap gap-4 mt-2 text-xs">
                        <span className="text-gray-600">
                          Avg:{" "}
                          <span className="font-bold text-gray-800">
                            {formatPercent(student.average_score)}
                          </span>
                        </span>
                        <span className="text-gray-600">
                          Absences:{" "}
                          <span className="font-bold text-gray-800">
                            {student.absent_count}
                          </span>
                        </span>
                        <span className="text-gray-600">
                          Attendance:{" "}
                          <span className="font-bold text-gray-800">
                            {formatPercent(student.attendance_rate)}
                          </span>
                        </span>
                      </div>
                      {student.risk_reasons.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {student.risk_reasons.map((reason) => (
                            <span
                              key={reason}
                              className="rounded-lg bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-600"
                            >
                              {reasonLabels[reason]}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/t/messages/compose")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Compose
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
