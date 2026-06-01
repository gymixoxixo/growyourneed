import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  DollarSign,
  Info,
  Megaphone,
  PieChart,
  Target,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as RechartsPie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ErrorState from "../../../components/ErrorState";
import PulseScore from "../../../components/PulseScore";
import { OverviewSkeleton } from "../../../components/Skeleton";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import { useAnalytics } from "../../../hooks/admin-school/useAnalytics";
import { SchoolEvent, useEvents } from "../../../hooks/admin-school/useEvents";
import { usePulseScore } from "../../../hooks/usePulseScore";
import apiClient from "../../../lib/api-client";

interface OverviewData {
  active_users: number;
  total_students: number;
  total_courses: number;
  revenue: number;
  pending_revenue: number;
  system_status: string;
  user_growth: number;
  revenue_growth: number;
  student_trend: string;
  recent_activity: {
    id: string;
    action: string;
    created_at: string;
    user_name: string;
  }[];
}

const ATTENDANCE_COLORS: Record<string, string> = {
  present: "#10B981",
  absent: "#EF4444",
  late: "#F59E0B",
  excused: "#6366F1",
};

function getEventBadgeStyle(eventType: string): string {
  switch (eventType) {
    case "exam":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "holiday":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "meeting":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "sports":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }
}

function formatActivityTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function Overview() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["overview"],
    queryFn: async () => {
      const { data } = await apiClient.get("/overview");
      return data.data as OverviewData;
    },
  });

  const { data: analyticsData } = useAnalytics();
  const { data: eventsData } = useEvents();
  const { data: pulseData } = usePulseScore();
  const [engagementPeriod, setEngagementPeriod] = useState<
    "7d" | "30d" | "ytd"
  >("7d");

  // Map enrollment_trend { date, count } â†’ { day, value } for chart compatibility
  const mappedTrend = (analyticsData?.enrollment_trend ?? []).map((e) => ({
    day: e.date,
    value: e.count,
  }));
  const engagementChartData =
    engagementPeriod === "ytd"
      ? mappedTrend
      : mappedTrend.slice(engagementPeriod === "7d" ? -7 : -30);

  const upcomingEvents: SchoolEvent[] = (eventsData ?? [])
    .filter((e) => new Date(e.start_date) >= new Date())
    .sort(
      (a, b) =>
        new Date(a.start_date).getTime() - new Date(b.start_date).getTime(),
    )
    .slice(0, 3);

  const attendanceData = analyticsData?.attendance ?? [];
  const totalAttendanceCount = attendanceData.reduce(
    (sum, item) => sum + item.count,
    0,
  );

  const attendanceRate =
    totalAttendanceCount > 0
      ? Math.round(
          ((attendanceData.find((a) => a.status === "present")?.count ?? 0) /
            totalAttendanceCount) *
            100,
        )
      : 0;

  const absenceRate =
    totalAttendanceCount > 0
      ? Math.round(
          ((attendanceData.find((a) => a.status === "absent")?.count ?? 0) /
            totalAttendanceCount) *
            100,
        )
      : 0;

  const totalFees = (data?.revenue ?? 0) + (data?.pending_revenue ?? 0);
  const feeCollectionRate =
    totalFees > 0 ? Math.round(((data?.revenue ?? 0) / totalFees) * 100) : 0;
  const hasEngagementData = engagementChartData.length > 0;
  const recentActivities = (data?.recent_activity ?? []).slice(0, 2);

  const summaryItems = [
    {
      key: "students",
      label: t("dashboard.total_students"),
      value: (data?.total_students ?? 0).toLocaleString(),
      meta: data?.student_trend,
      icon: Users,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
      metaClassName: "text-indigo-500/80",
      minWidthClassName: "min-w-[134px] lg:min-w-[140px]",
    },
    {
      key: "revenue",
      label: t("dashboard.total_revenue"),
      value: `$${((data?.revenue ?? 0) / 1000).toFixed(1)}k`,
      meta: `${data?.revenue_growth && data.revenue_growth >= 0 ? "+" : ""}${data?.revenue_growth ?? 0}%`,
      icon: DollarSign,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
      metaClassName: "text-emerald-500/80",
      minWidthClassName: "min-w-[134px] lg:min-w-[140px]",
    },
    {
      key: "courses",
      label: t("dashboard.total_courses") || "Total Courses",
      value: data?.total_courses ?? 0,
      meta: "Active",
      icon: BookOpen,
      surfaceClassName: "border-sky-100/80",
      iconContainerClassName:
        "from-sky-100 via-white to-sky-50 shadow-[0_10px_24px_-18px_rgba(14,165,233,0.45)]",
      iconClassName: "text-sky-600",
      metaClassName: "text-sky-500/80",
      minWidthClassName: "min-w-[130px] lg:min-w-[136px]",
    },
    {
      key: "attendance",
      label: "Attendance Rate",
      value: `${attendanceRate}%`,
      meta: `${totalAttendanceCount.toLocaleString()} records`,
      icon: CheckCircle,
      surfaceClassName: "border-violet-100/80",
      iconContainerClassName:
        "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
      iconClassName: "text-violet-600",
      metaClassName: "text-violet-500/80",
      minWidthClassName: "min-w-[138px] lg:min-w-[144px]",
    },
  ];

  if (isLoading) return <OverviewSkeleton />;
  if (isError) return <ErrorState />;
  if (!data) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 min-h-0 grid auto-rows-min grid-cols-4 gap-2.5 overflow-y-auto pb-4 md:grid-cols-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr_1fr] lg:overflow-hidden lg:pb-0 lg:gap-3"
    >
      <div className="col-span-4 md:col-span-8 lg:col-span-12">
        <SummaryChipStrip
          items={summaryItems}
          className="gap-2"
          chipsClassName="gap-2 lg:flex-nowrap"
        />
      </div>

      <div className="col-span-4 md:col-span-5 lg:col-span-8 overflow-hidden rounded-[28px] border border-slate-200/80 bg-linear-to-br from-white via-indigo-50/20 to-sky-50/35 p-4 shadow-[0_18px_46px_-36px_rgba(15,23,42,0.5)] transition-shadow duration-300 hover:shadow-[0_24px_54px_-36px_rgba(79,70,229,0.28)] flex flex-col h-full lg:min-h-0">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
              <PieChart className="w-4 h-4 text-indigo-500" />
              Enrollment Trend
            </h2>
            <p className="mt-1 text-sm font-semibold text-gray-900 sm:text-base">
              Student Enrollments Over Time
            </p>
          </div>
          <div className="flex shrink-0 gap-1 rounded-xl border border-slate-200/80 bg-white/80 p-1 shadow-sm backdrop-blur">
            {(["7d", "30d", "ytd"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setEngagementPeriod(p)}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-all ${engagementPeriod === p ? "border border-slate-200 bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="h-44 w-full flex-1 min-h-0">
          {hasEngagementData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={engagementChartData}
                margin={{ top: 5, right: 5, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#F3F4F6"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  stroke="#9CA3AF"
                  tick={{ fill: "#6B7280", fontSize: 10, fontWeight: 500 }}
                  tickLine={false}
                  axisLine={false}
                  dy={5}
                />
                <YAxis
                  stroke="#9CA3AF"
                  tick={{ fill: "#6B7280", fontSize: 10, fontWeight: 500 }}
                  tickLine={false}
                  axisLine={false}
                  dx={-5}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#fff",
                    borderColor: "#E5E7EB",
                    borderRadius: "12px",
                    color: "#111827",
                    boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08)",
                    fontSize: 12,
                  }}
                  itemStyle={{ color: "#111827", fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorValue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-indigo-100 bg-linear-to-br from-indigo-50 via-white to-sky-50 text-center">
              <div className="max-w-xs px-6">
                <BookOpen className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
                <p className="text-sm font-semibold text-gray-700">
                  No enrollment trend data yet
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Once new enrollments start landing, the trend chart will fill
                  this space instead of leaving a blank panel.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="col-span-4 md:col-span-3 lg:col-span-4 overflow-hidden rounded-[28px] border border-slate-200/80 bg-linear-to-br from-white via-slate-50/80 to-indigo-50/25 p-3.5 shadow-[0_18px_46px_-36px_rgba(15,23,42,0.45)] transition-shadow duration-300 hover:shadow-[0_24px_54px_-36px_rgba(14,165,233,0.24)] flex flex-col justify-between h-full lg:min-h-0">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[24px] border border-emerald-100/90 bg-linear-to-br from-emerald-50 via-white to-emerald-50/70 p-3.5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-100 p-2 shadow-sm">
                <Target className="h-[18px] w-[18px] text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700/70">
                  Fee Payment Rate
                </p>
                <h3 className="text-xl font-bold tracking-tight text-gray-900">
                  {feeCollectionRate}%
                </h3>
              </div>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-emerald-100/80">
              <motion.div
                className="h-full rounded-full bg-emerald-500"
                initial={{ width: 0 }}
                animate={{ width: `${feeCollectionRate}%` }}
                transition={{ duration: 1, ease: "easeOut" }}
              />
            </div>
          </div>

          <div className="rounded-[24px] border border-rose-100/90 bg-linear-to-br from-rose-50 via-white to-rose-50/70 p-3.5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-rose-100 p-2 shadow-sm">
                <Zap className="h-[18px] w-[18px] text-rose-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-700/70">
                  Absence Rate
                </p>
                <h3 className="text-xl font-bold tracking-tight text-gray-900">
                  {absenceRate}%
                </h3>
              </div>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-rose-100/80">
              <motion.div
                className="h-full rounded-full bg-rose-400"
                initial={{ width: 0 }}
                animate={{ width: `${absenceRate}%` }}
                transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
              />
            </div>
          </div>
        </div>

        <div className="mt-2.5 rounded-[24px] border border-indigo-100/90 bg-linear-to-br from-slate-50 via-white to-indigo-50/80 p-3.5">
          {pulseData ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <PulseScore data={pulseData} compact />
              <div className="rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-right shadow-sm backdrop-blur sm:min-w-[112px]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Active Users
                </p>
                <p className="text-base font-bold text-slate-950">
                  {data.active_users.toLocaleString()}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  School Pulse
                </p>
                <p className="mt-1 text-sm font-medium text-gray-600">
                  Stable
                </p>
              </div>
              <div className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-semibold text-gray-500">
                No pulse data
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="col-span-4 md:col-span-4 lg:col-span-4 overflow-hidden rounded-[26px] border border-slate-200/80 bg-linear-to-br from-white via-violet-50/20 to-white p-3.5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.42)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-34px_rgba(124,58,237,0.22)] flex flex-col h-full lg:min-h-0">
        <h2 className="mb-2.5 flex shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
          <Activity className="w-4 h-4 text-violet-500" />
          Attendance Breakdown
        </h2>
        <div className="flex h-full flex-col items-center justify-center">
          {totalAttendanceCount > 0 ? (
            <>
              <div className="h-32 w-full flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie>
                    <Pie
                      data={attendanceData}
                      cx="50%"
                      cy="50%"
                      innerRadius="55%"
                      outerRadius="80%"
                      paddingAngle={3}
                      dataKey="count"
                      nameKey="status"
                      strokeWidth={0}
                    >
                      {attendanceData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={ATTENDANCE_COLORS[entry.status] ?? "#94A3B8"}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#fff",
                        borderColor: "#E5E7EB",
                        borderRadius: "12px",
                        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08)",
                        fontSize: 12,
                      }}
                      formatter={(value: number, name: string) => [
                        value,
                        name.charAt(0).toUpperCase() + name.slice(1),
                      ]}
                    />
                  </RechartsPie>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex shrink-0 flex-wrap justify-center gap-x-3 gap-y-1">
                {attendanceData.map((item) => (
                  <div key={item.status} className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor:
                          ATTENDANCE_COLORS[item.status] ?? "#94A3B8",
                      }}
                    />
                    <span className="text-[10px] font-semibold text-gray-600 capitalize">
                      {item.status}
                    </span>
                    <span className="text-[10px] font-bold text-gray-900">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center flex-1 text-gray-400">
              <Activity className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs font-medium">No attendance data yet</p>
            </div>
          )}
        </div>
      </div>

      <div className="col-span-4 md:col-span-4 lg:col-span-4 overflow-hidden rounded-[26px] border border-slate-200/80 bg-linear-to-br from-white via-sky-50/20 to-white p-3.5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.42)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-34px_rgba(14,165,233,0.22)] flex flex-col h-full lg:min-h-0">
        <div className="mb-2.5 flex shrink-0 items-center justify-between">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-500" />
            Upcoming Events
          </h2>
          <button
            onClick={() => navigate("/school-life/daily-life")}
            className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-700 transition-colors"
          >
            View All
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {upcomingEvents.length > 0 ? (
            <div className="space-y-2">
              {upcomingEvents.map((event, index) => (
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.06 }}
                  key={event.id}
                  className="group flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-white/75 p-2.5 shadow-sm transition-colors hover:bg-white"
                >
                  <div
                    className="h-9 w-9 shrink-0 rounded-xl flex flex-col items-center justify-center text-white font-bold"
                    style={{
                      backgroundColor: event.color || "#4F46E5",
                    }}
                  >
                    <span className="text-[9px] leading-none uppercase">
                      {new Date(event.start_date).toLocaleDateString("en", {
                        month: "short",
                      })}
                    </span>
                    <span className="text-sm leading-none">
                      {new Date(event.start_date).getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-900 truncate">
                      {event.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${getEventBadgeStyle(event.event_type)}`}
                      >
                        {event.event_type}
                      </span>
                      {event.location && (
                        <span className="text-[9px] text-gray-500 truncate">
                          {event.location}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-gray-400">
              <Calendar className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs font-medium">No upcoming events</p>
            </div>
          )}
        </div>
      </div>

      <div className="col-span-4 md:col-span-8 lg:col-span-4 overflow-hidden rounded-[26px] border border-slate-200/80 bg-linear-to-br from-white via-amber-50/20 to-white p-3.5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.42)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-34px_rgba(245,158,11,0.22)] flex flex-col h-full lg:min-h-0">
        <div className="mb-2.5 flex shrink-0 items-center justify-between">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            {t("dashboard.recent_activity")}
          </h2>
          <button
            onClick={() => navigate("/logs/recent")}
            className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-700 transition-colors"
          >
            View All
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto pb-2">
          <div className="space-y-1.5">
            {recentActivities.map((activity, index) => (
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                key={activity.id}
                className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white/80 p-2.5 shadow-sm transition-colors hover:bg-white"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-1.5 rounded-lg bg-indigo-50 border border-indigo-100 shrink-0">
                    <Info className="w-3.5 h-3.5 text-indigo-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-gray-900 truncate">
                      {activity.action}
                    </p>
                    <span className="text-[10px] text-gray-500">
                      {activity.created_at
                        ? formatActivityTimestamp(activity.created_at)
                        : ""}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full shrink-0 ms-2">
                  {activity.user_name ?? "System"}
                </span>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-2.5 grid shrink-0 grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5">
          <button
            onClick={() => navigate("/admissions/enroll")}
            className="flex flex-col items-center gap-1 p-2 rounded-xl bg-indigo-50/60 border border-indigo-100 hover:bg-indigo-50 transition-colors group"
          >
            <UserPlus className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition-transform" />
            <span className="text-[9px] font-semibold text-gray-700">
              Add Student
            </span>
          </button>
          <button
            onClick={() => navigate("/finance/payments")}
            className="flex flex-col items-center gap-1 p-2 rounded-xl bg-emerald-50/60 border border-emerald-100 hover:bg-emerald-50 transition-colors group"
          >
            <DollarSign className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
            <span className="text-[9px] font-semibold text-gray-700">
              Payments
            </span>
          </button>
          <button
            onClick={() => navigate("/platform/announcements")}
            className="flex flex-col items-center gap-1 p-2 rounded-xl bg-amber-50/60 border border-amber-100 hover:bg-amber-50 transition-colors group"
          >
            <Megaphone className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
            <span className="text-[9px] font-semibold text-gray-700">
              Announce
            </span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
