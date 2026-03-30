import { CalendarCheck, CalendarX, Clock, History, Users } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useTeacherAttendance } from "../../../../hooks/teacher/useTeacherAttendance";

// â”€â”€ types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type FilterStatus = "all" | "present" | "absent" | "late" | "excused";

interface EnrichedRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: string;
  notes?: string | null;
  class_name?: string | null;
}

// â”€â”€ config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    bg: string;
    text: string;
    icon: React.ReactNode;
    dot: string;
  }
> = {
  present: {
    label: "Present",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    icon: <CalendarCheck className="w-3.5 h-3.5" />,
    dot: "bg-emerald-500",
  },
  absent: {
    label: "Absent",
    bg: "bg-red-50",
    text: "text-red-700",
    icon: <CalendarX className="w-3.5 h-3.5" />,
    dot: "bg-red-500",
  },
  late: {
    label: "Late",
    bg: "bg-amber-50",
    text: "text-amber-700",
    icon: <Clock className="w-3.5 h-3.5" />,
    dot: "bg-amber-500",
  },
  excused: {
    label: "Excused",
    bg: "bg-sky-50",
    text: "text-sky-700",
    icon: <History className="w-3.5 h-3.5" />,
    dot: "bg-sky-500",
  },
};

const AVATAR_COLORS = [
  "bg-indigo-500",
  "bg-violet-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
];

function avatarBg(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return AVATAR_COLORS[n % AVATAR_COLORS.length];
}

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// â”€â”€ attendance card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AttendanceCard({ rec }: { rec: EnrichedRecord }) {
  const cfg = STATUS_CONFIG[rec.status] ?? {
    label: rec.status,
    bg: "bg-gray-50",
    text: "text-gray-700",
    icon: null,
    dot: "bg-gray-400",
  };
  const displayName = rec.student_name ?? rec.student_id ?? "Unknown";
  return (
    <div className="relative bg-white border border-gray-100 rounded-2xl p-4 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden">
      {/* left accent */}
      <div
        className={`absolute inset-y-0 inset-s-0 w-1 ${cfg.dot} rounded-s-2xl`}
      />

      <div className="flex items-center gap-3 ps-1">
        {/* Avatar */}
        <div
          className={`w-10 h-10 ${avatarBg(rec.student_id ?? rec.id)} rounded-xl flex items-center justify-center shrink-0`}
        >
          <span className="text-white text-sm font-bold">
            {initials(displayName)}
          </span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate">
            {displayName}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-gray-400">{rec.date}</span>
            {rec.class_name && (
              <span className="text-xs text-gray-400">· {rec.class_name}</span>
            )}
          </div>
        </div>

        {/* Status badge */}
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.text} shrink-0`}
        >
          {cfg.icon}
          {cfg.label}
        </span>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-4 animate-pulse flex items-center gap-3">
      <div className="w-10 h-10 bg-gray-100 rounded-xl shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 bg-gray-100 rounded w-1/2" />
        <div className="h-3 bg-gray-100 rounded w-1/3" />
      </div>
      <div className="h-6 w-16 bg-gray-100 rounded-full" />
    </div>
  );
}

// â”€â”€ page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FILTERS: FilterStatus[] = ["all", "present", "absent", "late", "excused"];

export default function AttendanceHistory() {
  const { data: attendance, isLoading } = useTeacherAttendance();
  const [filter, setFilter] = useState<FilterStatus>("all");

  const records = (attendance as EnrichedRecord[] | undefined) ?? [];
  const filtered =
    filter === "all" ? records : records.filter((r) => r.status === filter);

  const counts = {
    present: records.filter((r) => r.status === "present").length,
    absent: records.filter((r) => r.status === "absent").length,
    late: records.filter((r) => r.status === "late").length,
    excused: records.filter((r) => r.status === "excused").length,
  };
  const attendanceRate = records.length
    ? Math.round((counts.present / records.length) * 100)
    : 0;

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
          <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center shadow-sm">
            <History className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Attendance History
            </h1>
            <p className="text-xs text-gray-400">
              {records.length} records total
            </p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Attendance Rate",
              value: `${attendanceRate}%`,
              icon: <CalendarCheck className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "Present",
              value: counts.present,
              icon: <CalendarCheck className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "Absent",
              value: counts.absent,
              icon: <CalendarX className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
            },
            {
              label: "Late",
              value: counts.late,
              icon: <Clock className="w-4 h-4 text-amber-500" />,
              bg: "bg-amber-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
              >
                {s.icon}
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filter chips */}
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filter === f
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {f}
              {f !== "all" && ` (${counts[f as keyof typeof counts] ?? 0})`}
            </button>
          ))}
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
            <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No records found
            </p>
            <p className="text-xs text-gray-400 mt-1">Try a different filter</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.slice(0, 100).map((rec) => (
              <AttendanceCard key={rec.id} rec={rec} />
            ))}
            {filtered.length > 100 && (
              <p className="text-xs text-center text-gray-400 py-2">
                Showing 100 of {filtered.length} records
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
