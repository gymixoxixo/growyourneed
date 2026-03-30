import { BarChart2 } from "lucide-react";
import { motion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTeacherAttendance } from "../../../../hooks/teacher/useTeacherAttendance";
import type { AttendanceRecord } from "../../../../types";

export default function AttendanceReports() {
  const { data: attendance } = useTeacherAttendance();
  const records = (attendance as AttendanceRecord[] | undefined) ?? [];

  const present = records.filter((r) => r.status === "present").length;
  const absent = records.filter((r) => r.status === "absent").length;
  const late = records.filter((r) => r.status === "late").length;
  const total = records.length || 1;
  const rate = Math.round((present / total) * 100);

  const chartData = [
    { name: "Present", count: present, color: "#22c55e" },
    { name: "Absent", count: absent, color: "#ef4444" },
    { name: "Late", count: late, color: "#f59e0b" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Attendance Reports
            </h1>
            <p className="text-xs text-gray-400">Analytics & summary</p>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              label: "Total Records",
              value: total - 1,
              color: "border-t-indigo-400",
            },
            { label: "Present", value: present, color: "border-t-green-400" },
            { label: "Absent", value: absent, color: "border-t-red-400" },
            { label: "Rate", value: `${rate}%`, color: "border-t-blue-400" },
          ].map((item, i) => (
            <div
              key={i}
              className={`bg-white rounded-2xl border border-gray-100 border-t-4 ${item.color} shadow-sm p-4 text-center`}
            >
              <p className="text-2xl font-bold text-gray-900">{item.value}</p>
              <p className="text-xs text-gray-500 mt-1">{item.label}</p>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-4">
            Breakdown
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#f3f4f6"
              />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                {chartData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
}
