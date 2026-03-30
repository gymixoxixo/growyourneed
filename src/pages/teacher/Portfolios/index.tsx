import { ArrowLeft, BookUser, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import {
  usePortfolioStudents,
  useStudentPortfolio,
} from "../../../hooks/teacher/useTeacherPortfolios";

function PortfolioDetail({
  studentId,
  onBack,
}: {
  studentId: string;
  onBack: () => void;
}) {
  const { data: portfolio, isLoading } = useStudentPortfolio(studentId);

  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );

  if (!portfolio)
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
        <BookUser className="w-10 h-10 text-gray-200" />
        <p className="text-sm">No portfolio data available.</p>
      </div>
    );

  return (
    <div className="space-y-5">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800 cursor-pointer font-medium"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Students
      </button>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-indigo-700 text-base">
          {portfolio.student?.name?.charAt(0) ?? "S"}
        </div>
        <div>
          <h2 className="font-bold text-gray-900">{portfolio.student?.name}</h2>
          <p className="text-xs text-gray-400">{portfolio.student?.email}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Grades", value: portfolio.grades?.length ?? 0 },
          { label: "Assignments", value: portfolio.submissions?.length ?? 0 },
          { label: "Skills", value: portfolio.skills?.length ?? 0 },
          {
            label: "Attendance %",
            value: portfolio.attendance?.total_days
              ? `${Math.round((portfolio.attendance.present_days / portfolio.attendance.total_days) * 100)}%`
              : "â€”",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-center"
          >
            <p className="text-2xl font-bold text-indigo-600">{stat.value}</p>
            <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {portfolio.grades && portfolio.grades.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Recent Grades</h3>
          <div className="space-y-2">
            {portfolio.grades.slice(0, 5).map((g) => (
              <div
                key={g.id}
                className="flex justify-between items-center text-sm py-1.5 border-b border-gray-50 last:border-0"
              >
                <span className="text-gray-700">{g.course_name}</span>
                <span className="font-semibold text-indigo-600">
                  {g.grade_letter ?? g.grade_value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {portfolio.skills && portfolio.skills.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Skills</h3>
          <div className="flex flex-wrap gap-2">
            {portfolio.skills.map((s) => (
              <span
                key={s.id}
                className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-medium"
              >
                {s.skill_name} · {s.proficiency_level}
              </span>
            ))}
          </div>
        </div>
      )}

      {portfolio.wellness && portfolio.wellness.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <h3 className="font-semibold text-gray-800 mb-3">Wellness Records</h3>
          <div className="space-y-2">
            {portfolio.wellness.slice(0, 3).map((w) => (
              <div key={w.id} className="flex gap-3 text-sm py-1">
                <span className="px-2 py-0.5 text-[10px] bg-emerald-50 text-emerald-600 rounded-full font-medium">
                  Wellness
                </span>
                <span className="text-gray-600 flex-1 line-clamp-1">
                  {w.notes ?? "â€”"}
                </span>
                <span className="text-gray-400 text-xs shrink-0">
                  {w.entry_date}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Portfolios() {
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );
  const { data: students, isLoading } = usePortfolioStudents();

  if (selectedStudentId)
    return (
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
        className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
      >
        <div className="max-w-4xl mx-auto">
          <PortfolioDetail
            studentId={selectedStudentId}
            onBack={() => setSelectedStudentId(null)}
          />
        </div>
      </motion.div>
    );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <BookUser className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Student Portfolios
            </h1>
            <p className="text-xs text-gray-400">Student work showcase</p>
          </div>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !students?.length ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
            <BookUser className="w-12 h-12 text-gray-200" />
            <p className="text-sm">No students found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {students.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedStudentId(s.id)}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-start hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-indigo-700 text-base mb-3">
                  {s.name?.charAt(0) ?? "S"}
                </div>
                <p className="font-semibold text-gray-900 text-sm leading-tight">
                  {s.name}
                </p>
                {s.grade_level && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    Grade {s.grade_level}
                  </p>
                )}
                <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">
                  {s.email}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
