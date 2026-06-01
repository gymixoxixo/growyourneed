import {
  BarChart2,
  BookOpen,
  Calendar,
  CheckCircle2,
  DollarSign,
} from "lucide-react";
import { motion } from "motion/react";
import { ElementType, useMemo } from "react";
import {
  isParentAssignmentCompleted,
  useParentAssignments,
} from "../../../hooks/parent/useParentAssignments";
import { useParentAttendance } from "../../../hooks/parent/useParentAttendance";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import { useParentFees } from "../../../hooks/parent/useParentFees";
import { useParentGrades } from "../../../hooks/parent/useParentGrades";

interface ChildStats {
  id: string;
  name: string;
  grade: string | null;
  gpa: number | null;
  attendanceRate: number | null;
  pendingAssignments: number;
  outstandingFees: number;
}

function StatCell({
  value,
  label,
  icon: Icon,
  color,
}: {
  value: string;
  label: string;
  icon: ElementType;
  color: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 py-2">
      <div
        className={`w-7 h-7 rounded-lg ${color.replace("text-", "bg-").replace("-500", "-100")} flex items-center justify-center mb-0.5`}
      >
        <Icon className={`w-3.5 h-3.5 ${color}`} />
      </div>
      <span className="text-lg font-black text-gray-900">{value}</span>
      <span className="text-xs text-gray-400">{label}</span>
    </div>
  );
}

function CompareView() {
  const { data: children = [], isLoading: loadingChildren } =
    useParentChildren();
  const { data: grades = [], isLoading: loadingGrades } = useParentGrades();
  const { data: attendanceData, isLoading: loadingAtt } = useParentAttendance();
  const { data: assignments = [], isLoading: loadingAssign } =
    useParentAssignments();
  const { data: fees = [], isLoading: loadingFees } = useParentFees();

  const attendance = attendanceData?.data ?? [];

  const isLoading =
    loadingChildren ||
    loadingGrades ||
    loadingAtt ||
    loadingAssign ||
    loadingFees;

  const stats = useMemo<ChildStats[]>(() => {
    return children.map((child) => {
      // GPA = average numeric score
      const childGrades = grades.filter((g) => g.student_id === child.id);
      const numericScores = childGrades
        .map((g) => Number(g.score))
        .filter((n) => !isNaN(n) && n > 0);
      const gpa =
        numericScores.length > 0
          ? numericScores.reduce((a, b) => a + b, 0) / numericScores.length
          : null;

      // Attendance rate
      const childAtt = attendance.filter((a) => a.student_id === child.id);
      const present = childAtt.filter((a) => a.status === "present").length;
      const attRate =
        childAtt.length > 0 ? (present / childAtt.length) * 100 : null;

      // Pending assignments
      const pending = assignments.filter(
        (a) => a.student_id === child.id && !isParentAssignmentCompleted(a),
      ).length;

      // Outstanding fees
      const outstanding = fees
        .filter((f) => f.student_id === child.id && f.status !== "paid")
        .reduce((s, f) => s + Number(f.amount || 0), 0);

      return {
        id: child.id,
        name: child.name,
        grade: child.grade,
        gpa,
        attendanceRate: attRate,
        pendingAssignments: pending,
        outstandingFees: outstanding,
      };
    });
  }, [children, grades, attendance, assignments, fees]);

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-40 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center gap-2 mt-10 bg-linear-to-br from-teal-50 to-white rounded-2xl border border-gray-100">
        <div className="w-14 h-14 rounded-2xl bg-teal-100 flex items-center justify-center">
          <BarChart2 className="w-7 h-7 text-teal-400" />
        </div>
        <p className="text-sm font-medium text-gray-500">No children found</p>
        <p className="text-xs text-gray-400">
          Add children to compare their performance
        </p>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-teal-600 to-emerald-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <BarChart2 className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <BarChart2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Compare Children</h1>
              <p className="text-teal-200 text-xs">
                Side-by-side performance overview
              </p>
            </div>
          </div>
        </div>

        {/* Side-by-side cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {stats.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
            >
              {/* Header */}
              <div className="bg-linear-to-br from-emerald-50 to-teal-50 px-4 py-3 border-b border-gray-100">
                <p className="font-black text-gray-800 text-base">{s.name}</p>
                {s.grade && (
                  <p className="text-xs text-gray-500">Grade {s.grade}</p>
                )}
              </div>
              {/* Stats grid */}
              <div className="grid grid-cols-2 divide-x divide-y divide-gray-100">
                <StatCell
                  value={s.gpa !== null ? s.gpa.toFixed(1) : "—"}
                  label="Avg Score"
                  icon={BookOpen}
                  color="text-blue-500"
                />
                <StatCell
                  value={
                    s.attendanceRate !== null
                      ? `${s.attendanceRate.toFixed(0)}%`
                      : "—"
                  }
                  label="Attendance"
                  icon={Calendar}
                  color="text-emerald-500"
                />
                <StatCell
                  value={String(s.pendingAssignments)}
                  label="Pending Tasks"
                  icon={CheckCircle2}
                  color={
                    s.pendingAssignments > 3
                      ? "text-rose-500"
                      : "text-amber-500"
                  }
                />
                <StatCell
                  value={`$${s.outstandingFees.toFixed(0)}`}
                  label="Owed"
                  icon={DollarSign}
                  color={
                    s.outstandingFees > 0 ? "text-rose-500" : "text-emerald-500"
                  }
                />
              </div>
            </div>
          ))}
        </div>

        {/* Summary Table */}
        {stats.length > 1 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center">
                <BarChart2 className="w-3.5 h-3.5 text-gray-500" />
              </div>
              <p className="font-semibold text-gray-700 text-sm">
                Side-by-Side Summary
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-linear-to-r from-gray-50 to-white">
                    <th className="text-start px-4 py-2.5 font-semibold text-gray-500 text-xs">
                      Metric
                    </th>
                    {stats.map((s) => (
                      <th
                        key={s.id}
                        className="text-center px-4 py-2.5 font-semibold text-gray-700 text-xs"
                      >
                        {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-4 py-2.5 text-gray-500">Avg Score</td>
                    {stats.map((s) => (
                      <td
                        key={s.id}
                        className="px-4 py-2.5 text-center font-semibold text-gray-800"
                      >
                        {s.gpa !== null ? s.gpa.toFixed(1) : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-gray-50/50">
                    <td className="px-4 py-2.5 text-gray-500">Attendance</td>
                    {stats.map((s) => (
                      <td
                        key={s.id}
                        className="px-4 py-2.5 text-center font-semibold text-gray-800"
                      >
                        {s.attendanceRate !== null
                          ? `${s.attendanceRate.toFixed(0)}%`
                          : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-gray-500">Pending Tasks</td>
                    {stats.map((s) => (
                      <td
                        key={s.id}
                        className={`px-4 py-2.5 text-center font-semibold ${
                          s.pendingAssignments > 3
                            ? "text-rose-500"
                            : "text-gray-800"
                        }`}
                      >
                        {s.pendingAssignments}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-gray-50/50">
                    <td className="px-4 py-2.5 text-gray-500">
                      Outstanding Fees
                    </td>
                    {stats.map((s) => (
                      <td
                        key={s.id}
                        className={`px-4 py-2.5 text-center font-semibold ${
                          s.outstandingFees > 0
                            ? "text-rose-500"
                            : "text-emerald-600"
                        }`}
                      >
                        ${s.outstandingFees.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ParentCompare() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <CompareView />
    </motion.div>
  );
}
