import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useParentAttendance } from "../../../hooks/parent/useParentAttendance";
import ParentDataErrorState from "../components/ParentDataErrorState";

type AttStatus = "present" | "absent" | "late" | string;

interface StatusProps {
  bg: string;
  text: string;
  icon: React.ReactNode;
}

function statusStyle(s: AttStatus): StatusProps {
  const map: Record<string, StatusProps> = {
    present: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    absent: {
      bg: "bg-red-50",
      text: "text-red-600",
      icon: <XCircle className="w-3.5 h-3.5" />,
    },
    late: {
      bg: "bg-amber-50",
      text: "text-amber-700",
      icon: <Clock className="w-3.5 h-3.5" />,
    },
  };
  return (
    map[s] ?? {
      bg: "bg-gray-50",
      text: "text-gray-500",
      icon: <AlertCircle className="w-3.5 h-3.5" />,
    }
  );
}

function Summary() {
  const { t } = useTranslation();
  const { data: att, isError, isFetching, isLoading, refetch } =
    useParentAttendance();
  const records = att?.data ?? [];
  const summary = att?.summary ?? {
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    rate: 0,
  };

  const recentRecords = useMemo(
    () =>
      [...records]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 8),
    [records],
  );

  type KpiItem = {
    label: string;
    value: number | string;
    bg: string;
    iconBg: string;
    text: string;
    icon: React.ReactNode;
  };

  const kpis: KpiItem[] = [
    {
      label: "Total Days",
      value: summary.total,
      bg: "bg-linear-to-br from-indigo-50 to-white",
      iconBg: "bg-indigo-500",
      text: "text-indigo-700",
      icon: <CalendarDays className="w-5 h-5" />,
    },
    {
      label: "Present",
      value: summary.present,
      bg: "bg-linear-to-br from-emerald-50 to-white",
      iconBg: "bg-emerald-500",
      text: "text-emerald-700",
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
    {
      label: "Absent",
      value: summary.absent,
      bg: "bg-linear-to-br from-red-50 to-white",
      iconBg: "bg-red-400",
      text: "text-red-600",
      icon: <XCircle className="w-5 h-5" />,
    },
    {
      label: "Attendance Rate",
      value: `${summary.rate}%`,
      bg:
        summary.rate >= 80
          ? "bg-linear-to-br from-emerald-50 to-white"
          : "bg-linear-to-br from-amber-50 to-white",
      iconBg: summary.rate >= 80 ? "bg-emerald-500" : "bg-amber-500",
      text: summary.rate >= 80 ? "text-emerald-700" : "text-amber-700",
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
  ];

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
        <div className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.attendance.errorTitle", "Attendance unavailable")}
        description={t(
          "parent.attendance.errorDescription",
          "Your children's attendance records could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="sky"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-sky-600 to-cyan-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <CalendarDays className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <CalendarDays className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Attendance Summary</h1>
              <p className="text-sky-200 text-xs">
                {summary.total} days recorded
              </p>
            </div>
          </div>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={`${k.bg} rounded-2xl border border-gray-100 p-4 flex items-center gap-3`}
            >
              <div
                className={`w-10 h-10 ${k.iconBg} rounded-xl flex items-center justify-center text-white shrink-0`}
              >
                {k.icon}
              </div>
              <div>
                <p className={`text-xl font-black ${k.text}`}>{k.value}</p>
                <p className="text-xs text-gray-400">{k.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Progress bar */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-gray-700">Attendance Rate</h2>
            <span
              className={`text-sm font-black ${
                summary.rate >= 90
                  ? "text-emerald-600"
                  : summary.rate >= 75
                    ? "text-amber-600"
                    : "text-red-500"
              }`}
            >
              {summary.rate}%
            </span>
          </div>
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                summary.rate >= 90
                  ? "bg-emerald-500"
                  : summary.rate >= 75
                    ? "bg-amber-500"
                    : "bg-red-400"
              }`}
              style={{ width: `${summary.rate}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1.5">
            <span>0%</span>
            <span className="text-amber-500 font-medium">75% threshold</span>
            <span>100%</span>
          </div>

          {summary.rate < 75 && (
            <div className="mt-3 flex items-start gap-2 bg-red-50 rounded-xl p-3 text-red-600">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <p className="text-xs font-medium">
                Attendance is below the 75% requirement. Please contact the
                school for more information.
              </p>
            </div>
          )}
        </div>

        {/* Breakdown donut-style */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Present",
              value: summary.present,
              total: summary.total,
              color: "bg-emerald-500",
            },
            {
              label: "Absent",
              value: summary.absent,
              total: summary.total,
              color: "bg-red-400",
            },
            {
              label: "Late",
              value: summary.late,
              total: summary.total,
              color: "bg-amber-400",
            },
          ].map((s) => {
            const pct =
              summary.total > 0
                ? Math.round((s.value / summary.total) * 100)
                : 0;
            return (
              <div
                key={s.label}
                className="bg-white border border-gray-100 rounded-2xl p-4"
              >
                <div className="h-1.5 bg-gray-100 rounded-full mb-3 overflow-hidden">
                  <div
                    className={`h-full ${s.color} rounded-full transition-all duration-700`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-2xl font-black text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
                <p className="text-xs font-semibold text-gray-500">{pct}%</p>
              </div>
            );
          })}
        </div>

        {/* Recent records */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-50 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-500 flex items-center justify-center shadow-sm">
              <CalendarDays className="w-3.5 h-3.5 text-white" />
            </div>
            <h2 className="text-sm font-bold text-gray-700">Recent Records</h2>
          </div>
          {recentRecords.length === 0 ? (
            <div className="flex flex-col items-center p-10 gap-2 bg-linear-to-br from-sky-50 to-white">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 flex items-center justify-center">
                <CalendarDays className="w-6 h-6 text-sky-400" />
              </div>
              <p className="text-sm text-gray-400 font-medium">
                No attendance records found
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {recentRecords.map((r) => {
                const st = statusStyle(r.status);
                return (
                  <div key={r.id} className="px-5 py-3 flex items-center gap-3">
                    <div
                      className={`w-7 h-7 ${st.bg} rounded-lg flex items-center justify-center ${st.text}`}
                    >
                      {st.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {r.student_name ?? "-"}
                      </p>
                      <p className="text-xs text-gray-400">
                        {r.class_name ?? "-"} -{" "}
                        {new Date(r.date).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${st.bg} ${st.text}`}
                    >
                      {r.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function History() {
  const { t } = useTranslation();
  const { data: att, isError, isFetching, isLoading, refetch } =
    useParentAttendance();
  const records = att?.data ?? [];
  const [filter, setFilter] = useState<"all" | "present" | "absent" | "late">(
    "all",
  );

  const sorted = useMemo(
    () =>
      [...records].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    [records],
  );

  const filtered = useMemo(
    () =>
      filter === "all" ? sorted : sorted.filter((r) => r.status === filter),
    [sorted, filter],
  );

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.attendance.errorTitle", "Attendance unavailable")}
        description={t(
          "parent.attendance.errorDescription",
          "Your children's attendance records could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="sky"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center shadow-sm">
            <CalendarDays className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Attendance History
            </h1>
            <p className="text-xs text-gray-400">{sorted.length} records</p>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2">
          {(["all", "present", "absent", "late"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs font-bold px-4 py-1.5 rounded-full cursor-pointer transition-all ${
                filter === f
                  ? "bg-sky-500 text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-500 hover:border-sky-300"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {f === "all" && ` (${sorted.length})`}
              {f !== "all" &&
                ` (${sorted.filter((r) => r.status === f).length})`}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-100 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <CalendarDays className="w-8 h-8 text-gray-100 mx-auto mb-2" />
              <p className="text-sm text-gray-400">
                No records match this filter
              </p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-50">
                  <th className="text-start px-5 py-3 text-xs font-semibold text-gray-400">
                    Date
                  </th>
                  <th className="text-start px-3 py-3 text-xs font-semibold text-gray-400">
                    Student
                  </th>
                  <th className="text-start px-3 py-3 text-xs font-semibold text-gray-400">
                    Class
                  </th>
                  <th className="text-center px-3 py-3 text-xs font-semibold text-gray-400">
                    Status
                  </th>
                  <th className="text-end px-5 py-3 text-xs font-semibold text-gray-400">
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((r) => {
                  const st = statusStyle(r.status);
                  return (
                    <tr key={r.id} className="hover:bg-gray-50/50">
                      <td className="px-5 py-3 font-medium text-gray-700">
                        {new Date(r.date).toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="px-3 py-3 text-gray-600">
                        {r.student_name ?? "-"}
                      </td>
                      <td className="px-3 py-3 text-gray-400">
                        {r.class_name ?? "-"}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${st.bg} ${st.text}`}
                        >
                          {st.icon}
                          {r.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-end text-xs text-gray-400 italic">
                        {r.notes ?? "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

const componentMap: Record<string, ComponentType> = {
  summary: Summary,
  history: History,
};

export default function ParentAttendance() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/attendance/summary", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
