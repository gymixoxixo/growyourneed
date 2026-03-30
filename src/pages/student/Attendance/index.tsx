import {
  AlertCircle,
  BarChart2,
  Calendar,
  CheckCircle2,
  Clock,
  TrendingDown,
  TrendingUp,
  UserCheck,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { StudentAttendance as AttendanceRecord } from "../../../hooks/student/useStudentAttendance";
import { useStudentAttendance } from "../../../hooks/student/useStudentAttendance";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    color: string;
    bg: string;
    border: string;
    icon: React.ElementType;
  }
> = {
  present: {
    label: "Present",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    icon: CheckCircle2,
  },
  absent: {
    label: "Absent",
    color: "text-red-700",
    bg: "bg-red-50",
    border: "border-red-200",
    icon: XCircle,
  },
  late: {
    label: "Late",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    icon: Clock,
  },
};

// â”€â”€ attendance ring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AttendanceRing({ rate }: { rate: number }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const fill = (Math.min(rate, 100) / 100) * circ;
  const stroke = rate >= 80 ? "#10b981" : rate >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div className="relative w-24 h-24">
      <svg className="-rotate-90 w-full h-full">
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeDasharray={`${fill} ${circ}`}
          strokeLinecap="round"
          stroke={stroke}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-black text-gray-900 leading-none">
          {rate}%
        </span>
        <span className="text-[10px] text-gray-400 font-medium mt-0.5">
          rate
        </span>
      </div>
    </div>
  );
}

// â”€â”€ stat card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function StatCard({
  label,
  value,
  from,
  accent,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  from: string;
  accent: string;
  icon: React.ElementType;
}) {
  return (
    <div
      className={`relative bg-linear-to-br ${from} to-white border border-gray-100 rounded-2xl p-4 flex items-center gap-3 overflow-hidden`}
    >
      <div
        className={`w-10 h-10 ${accent} rounded-xl flex items-center justify-center shrink-0 shadow-sm`}
      >
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-black text-gray-900 leading-none">
          {value}
        </p>
        <p className="text-xs text-gray-400 mt-0.5 font-medium">{label}</p>
      </div>
      <div
        className={`absolute -bottom-4 -inset-e-4 w-16 h-16 ${accent} rounded-full opacity-5`}
      />
    </div>
  );
}

// â”€â”€ record card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function RecordCard({ record }: { record: AttendanceRecord }) {
  const cfg = STATUS_CONFIG[record.status] ?? STATUS_CONFIG["present"];
  const Icon = cfg.icon;
  return (
    <div
      className={`bg-white border ${cfg.border} border-l-4 rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all duration-150`}
    >
      <div
        className={`w-10 h-10 ${cfg.bg} rounded-xl flex items-center justify-center shrink-0`}
      >
        <Icon className={`w-5 h-5 ${cfg.color}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-gray-900 truncate">
          {record.class_name ?? "Class"}
        </p>
        <p className="text-xs text-gray-400 mt-0.5">
          {record.date
            ? new Date(record.date).toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })
            : "â€”"}
        </p>
      </div>
      <span
        className={`text-xs font-bold px-3 py-1 rounded-full capitalize ${cfg.bg} ${cfg.color}`}
      >
        {record.status}
      </span>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center gap-4 animate-pulse">
      <div className="w-10 h-10 bg-gray-100 rounded-xl shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-gray-100 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/3" />
      </div>
    </div>
  );
}

// â”€â”€ FILTERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FILTERS = ["all", "present", "absent", "late"] as const;
type AttFilter = (typeof FILTERS)[number];

// â”€â”€ MyAttendance â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function MyAttendance() {
  const { data: result, isLoading } = useStudentAttendance();
  const [filter, setFilter] = useState<AttFilter>("all");

  const summary = result?.summary;
  const records = result?.data ?? [];
  const rate = summary?.rate ?? 0;

  const filtered = useMemo(
    () =>
      filter === "all" ? records : records.filter((r) => r.status === filter),
    [records, filter],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-sm">
            <UserCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">My Attendance</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {summary?.total ?? 0} total records
            </p>
          </div>
        </div>

        {/* Rate + stats row */}
        {!isLoading && (
          <div className="bg-linear-to-br from-white to-emerald-50/50 border border-gray-100 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="flex items-center gap-5">
              <AttendanceRing rate={rate} />
              <div>
                <p className="text-sm font-bold text-gray-900">Overall Rate</p>
                <div
                  className={`inline-flex items-center gap-1 mt-1 text-xs font-bold px-2.5 py-1 rounded-full ${rate >= 80 ? "bg-emerald-50 text-emerald-700" : rate >= 60 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}
                >
                  {rate >= 80 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {rate >= 80
                    ? "Good Standing"
                    : rate >= 60
                      ? "Needs Improvement"
                      : "At Risk"}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 flex-1 w-full">
              <StatCard
                label="Present"
                value={summary?.present ?? 0}
                from="from-emerald-50"
                accent="bg-emerald-500"
                icon={CheckCircle2}
              />
              <StatCard
                label="Absent"
                value={summary?.absent ?? 0}
                from="from-red-50"
                accent="bg-red-500"
                icon={XCircle}
              />
              <StatCard
                label="Late"
                value={summary?.late ?? 0}
                from="from-amber-50"
                accent="bg-amber-500"
                icon={Clock}
              />
            </div>
          </div>
        )}

        {/* Low attendance alert */}
        {!isLoading && rate < 75 && rate > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            <div>
              <p className="text-sm font-bold text-red-700">
                Attendance below 75%
              </p>
              <p className="text-xs text-red-500">
                Contact your teacher or school administration
              </p>
            </div>
          </div>
        )}

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap border transition-all duration-150 ${
                filter === f
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white text-gray-500 border-gray-200 hover:border-emerald-300"
              }`}
            >
              {f === "all"
                ? `All (${records.length})`
                : `${f} (${records.filter((r) => r.status === f).length})`}
            </button>
          ))}
        </div>

        {/* Records */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
            <UserCheck className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No {filter !== "all" ? filter : ""} records found
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((r: AttendanceRecord) => (
              <RecordCard key={r.id} record={r} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// â”€â”€ History â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function History() {
  const { data: result, isLoading } = useStudentAttendance();
  const records = result?.data ?? [];

  const byMonth = useMemo(() => {
    const groups: Record<string, AttendanceRecord[]> = {};
    records.forEach((r) => {
      const key = r.date
        ? new Date(r.date).toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })
        : "Unknown";
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });
    return groups;
  }, [records]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Attendance History
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {records.length} records across {Object.keys(byMonth).length}{" "}
              months
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
            <Calendar className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No history records
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(byMonth).map(([month, monthRecords]) => {
              const present = monthRecords.filter(
                (r) => r.status === "present",
              ).length;
              const monthRate = Math.round(
                (present / monthRecords.length) * 100,
              );
              return (
                <div key={month}>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      {month}
                    </h2>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${monthRate >= 80 ? "bg-emerald-50 text-emerald-700" : monthRate >= 60 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}
                    >
                      {monthRate}% present
                    </span>
                  </div>
                  <div className="space-y-2">
                    {monthRecords.map((r: AttendanceRecord) => (
                      <RecordCard key={r.id} record={r} />
                    ))}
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

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, React.ComponentType> = {
  "my-attendance": MyAttendance,
  history: History,
};

export default function StudentAttendance() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/attendance/my-attendance", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
