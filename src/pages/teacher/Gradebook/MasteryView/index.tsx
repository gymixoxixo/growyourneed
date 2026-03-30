import { CheckCircle, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { useTeacherGrades } from "../../../../hooks/teacher/useTeacherGrades";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";

interface StudentRecord {
  id: string;
  name: string;
}
interface GradeRow {
  id: string;
  student_id: string;
  score: number;
}

const masteryLevel = (
  avg: number,
): {
  label: string;
  color: string;
  bg: string;
  gradient: string;
  accent: string;
} => {
  if (avg >= 90)
    return {
      label: "Mastered",
      color: "text-emerald-700",
      bg: "bg-emerald-100",
      gradient: "from-emerald-50",
      accent: "bg-emerald-500",
    };
  if (avg >= 75)
    return {
      label: "Proficient",
      color: "text-sky-700",
      bg: "bg-sky-100",
      gradient: "from-sky-50",
      accent: "bg-sky-500",
    };
  if (avg >= 60)
    return {
      label: "Developing",
      color: "text-amber-700",
      bg: "bg-amber-100",
      gradient: "from-amber-50",
      accent: "bg-amber-500",
    };
  return {
    label: "Needs Support",
    color: "text-red-700",
    bg: "bg-red-100",
    gradient: "from-red-50",
    accent: "bg-red-500",
  };
};

export default function MasteryView() {
  const { data: students, isLoading } = useTeacherStudents();
  const { data: grades } = useTeacherGrades();

  const studentList = (students as StudentRecord[] | undefined) ?? [];
  const gradeList = (grades as GradeRow[] | undefined) ?? [];

  const studentMastery = studentList.map((s) => {
    const studentGrades = gradeList.filter((g) => g.student_id === s.id);
    const avg = studentGrades.length
      ? Math.round(
          studentGrades.reduce((sum, g) => sum + g.score, 0) /
            studentGrades.length,
        )
      : 0;
    return {
      ...s,
      avg,
      mastery: masteryLevel(avg),
      gradeCount: studentGrades.length,
    };
  });

  const counts = {
    Mastered: studentMastery.filter((s) => s.mastery.label === "Mastered")
      .length,
    Proficient: studentMastery.filter((s) => s.mastery.label === "Proficient")
      .length,
    Developing: studentMastery.filter((s) => s.mastery.label === "Developing")
      .length,
    "Needs Support": studentMastery.filter(
      (s) => s.mastery.label === "Needs Support",
    ).length,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Mastery View</h1>
            <p className="text-xs text-gray-400">
              {studentList.length} students tracked
            </p>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {(
            ["Mastered", "Proficient", "Developing", "Needs Support"] as const
          ).map((level) => {
            const cfg = masteryLevel(
              level === "Mastered"
                ? 95
                : level === "Proficient"
                  ? 80
                  : level === "Developing"
                    ? 65
                    : 40,
            );
            return (
              <div
                key={level}
                className={`bg-linear-to-br ${cfg.gradient} to-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all duration-200`}
              >
                <div className={`h-1 ${cfg.accent}`} />
                <div className="p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      className={`w-8 h-8 rounded-lg ${cfg.accent} flex items-center justify-center`}
                    >
                      <CheckCircle className="w-4 h-4 text-white" />
                    </div>
                    <p className="text-xs text-gray-500 font-semibold">
                      {level}
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">
                    {counts[level]}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Student mastery table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              Loading…
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-linear-to-r from-gray-50 to-white">
                  <th className="text-start px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Student
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Avg Score
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Grades
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Mastery Level
                  </th>
                </tr>
              </thead>
              <tbody>
                {studentMastery.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-gray-400"
                    >
                      No student data
                    </td>
                  </tr>
                ) : (
                  studentMastery.map((s) => (
                    <tr
                      key={s.id}
                      className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {s.name}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 bg-gray-200 rounded-full h-1.5">
                            <div
                              className="h-1.5 rounded-full bg-indigo-500"
                              style={{ width: `${Math.min(s.avg, 100)}%` }}
                            />
                          </div>
                          <span className="text-gray-700 font-semibold">
                            {s.avg}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {s.gradeCount}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold ${s.mastery.bg} ${s.mastery.color}`}
                        >
                          <CheckCircle className="w-3 h-3" />
                          {s.mastery.label}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </motion.div>
  );
}
