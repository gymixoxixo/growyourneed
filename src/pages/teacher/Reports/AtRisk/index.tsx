import { AlertCircle, Phone } from "lucide-react";
import { motion } from "motion/react";
import { useTeacherAttendance } from "../../../../hooks/teacher/useTeacherAttendance";
import { useTeacherGrades } from "../../../../hooks/teacher/useTeacherGrades";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";

interface StudentRecord {
  id: string;
  name: string;
  email: string;
}
interface GradeRow {
  id: string;
  student_id: string;
  score: number;
}
interface AttendanceRecord {
  id: string;
  student_id: string;
  status: string;
}

function riskLevel(
  avgScore: number,
  absences: number,
): { level: string; color: string; bg: string } {
  const risk =
    (avgScore < 60 ? 2 : avgScore < 70 ? 1 : 0) +
    (absences > 5 ? 2 : absences > 3 ? 1 : 0);
  if (risk >= 3)
    return { level: "High Risk", color: "text-red-700", bg: "bg-red-100" };
  if (risk >= 2)
    return {
      level: "Medium Risk",
      color: "text-orange-700",
      bg: "bg-orange-100",
    };
  if (risk >= 1)
    return { level: "Low Risk", color: "text-yellow-700", bg: "bg-yellow-100" };
  return { level: "On Track", color: "text-green-700", bg: "bg-green-100" };
}

export default function AtRisk() {
  const { data: students, isLoading } = useTeacherStudents();
  const { data: grades } = useTeacherGrades();
  const { data: attendance } = useTeacherAttendance();

  const studentList = (students as StudentRecord[] | undefined) ?? [];
  const gradeList = (grades as GradeRow[] | undefined) ?? [];
  const attList = (attendance as AttendanceRecord[] | undefined) ?? [];

  const atRisk = studentList
    .map((s) => {
      const sg = gradeList.filter((g) => g.student_id === s.id);
      const avgScore = sg.length
        ? Math.round(sg.reduce((sum, g) => sum + g.score, 0) / sg.length)
        : 0;
      const absences = attList.filter(
        (a) => a.student_id === s.id && a.status === "absent",
      ).length;
      return { ...s, avgScore, absences, risk: riskLevel(avgScore, absences) };
    })
    .filter((s) => s.risk.level !== "On Track")
    .sort((a, b) => {
      const order = { "High Risk": 3, "Medium Risk": 2, "Low Risk": 1 };
      return (
        (order[b.risk.level as keyof typeof order] ?? 0) -
        (order[a.risk.level as keyof typeof order] ?? 0)
      );
    });

  const highCount = atRisk.filter((s) => s.risk.level === "High Risk").length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-4">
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
                : "Monitoring student performance"}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-gray-400 text-sm bg-white rounded-2xl border border-gray-100">
            Loading…
          </div>
        ) : atRisk.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center text-gray-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-green-300" />
            <p className="text-sm font-medium text-green-600">
              All students are on track!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {atRisk.map((s) => (
              <div
                key={s.id}
                className={`bg-white rounded-2xl border shadow-sm p-5 ${s.risk.level === "High Risk" ? "border-red-200 border-l-4 border-l-red-500" : "border-gray-100"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-900">
                        {s.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-xs font-semibold ${s.risk.bg} ${s.risk.color}`}
                      >
                        {s.risk.level}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">{s.email}</p>
                    <div className="flex gap-4 mt-2 text-xs">
                      <span className="text-gray-600">
                        Avg:{" "}
                        <span
                          className={`font-bold ${s.avgScore < 60 ? "text-red-600" : "text-gray-800"}`}
                        >
                          {s.avgScore}%
                        </span>
                      </span>
                      <span className="text-gray-600">
                        Absences:{" "}
                        <span
                          className={`font-bold ${s.absences > 3 ? "text-red-600" : "text-gray-800"}`}
                        >
                          {s.absences}
                        </span>
                      </span>
                    </div>
                  </div>
                  <button className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer shrink-0">
                    <Phone className="w-3.5 h-3.5" />
                    Contact
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
