import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  DollarSign,
  GraduationCap,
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

  // Map enrollment_trend { date, count } → { day, value } for chart compatibility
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
    .slice(0, 5);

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

  if (isLoading) return <OverviewSkeleton />;
  if (isError) return <ErrorState />;
  if (!data) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 min-h-0 grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-3 lg:gap-2.5 pb-6 lg:pb-0 auto-rows-auto lg:grid-rows-[auto_1fr_1fr] overflow-y-auto lg:overflow-hidden"
    >
      {/* ═══ ROW 1 — Stat Cards ═══ */}
      <div className="col-span-2 lg:col-span-3 bg-linear-to-br from-indigo-500 via-indigo-600 to-indigo-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-indigo-500/20 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all duration-300">
        <div className="absolute top-0 inset-e-0 w-28 h-28 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
        <div className="absolute bottom-0 inset-s-0 w-20 h-20 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
        <div className="flex justify-between items-start mb-3 relative z-10">
          <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
            <Users className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/25 text-white">
            {data.student_trend}
          </span>
        </div>
        <div className="relative z-10">
          <p className="text-[10px] uppercase tracking-[0.15em] text-indigo-100 font-semibold mb-1">
            {t("dashboard.total_students")}
          </p>
          <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
            {(data.total_students ?? 0).toLocaleString()}
          </h3>
        </div>
      </div>

      <div className="col-span-2 lg:col-span-3 bg-linear-to-br from-emerald-500 via-emerald-600 to-emerald-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-emerald-500/20 hover:shadow-xl hover:shadow-emerald-500/30 hover:-translate-y-0.5 transition-all duration-300">
        <div className="absolute top-0 inset-e-0 w-28 h-28 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
        <div className="absolute bottom-0 inset-s-0 w-20 h-20 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
        <div className="flex justify-between items-start mb-3 relative z-10">
          <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
            <DollarSign className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/25 text-white">
            {data.revenue_growth >= 0 ? "+" : ""}
            {data.revenue_growth}%
          </span>
        </div>
        <div className="relative z-10">
          <p className="text-[10px] uppercase tracking-[0.15em] text-emerald-100 font-semibold mb-1">
            {t("dashboard.total_revenue")}
          </p>
          <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
            ${((data.revenue ?? 0) / 1000).toFixed(1)}k
          </h3>
        </div>
      </div>

      <div className="col-span-2 lg:col-span-3 bg-linear-to-br from-sky-500 via-sky-600 to-cyan-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-sky-500/20 hover:shadow-xl hover:shadow-sky-500/30 hover:-translate-y-0.5 transition-all duration-300">
        <div className="absolute top-0 inset-e-0 w-28 h-28 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
        <div className="absolute bottom-0 inset-s-0 w-20 h-20 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
        <div className="flex justify-between items-start mb-3 relative z-10">
          <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/25 text-white flex items-center gap-1">
            <GraduationCap className="w-3 h-3" />
            Active
          </span>
        </div>
        <div className="relative z-10">
          <p className="text-[10px] uppercase tracking-[0.15em] text-sky-100 font-semibold mb-1">
            {t("dashboard.total_courses") || "Total Courses"}
          </p>
          <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
            {data.total_courses ?? 0}
          </h3>
        </div>
      </div>

      <div className="col-span-2 lg:col-span-3 bg-linear-to-br from-violet-500 via-violet-600 to-purple-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-violet-500/20 hover:shadow-xl hover:shadow-violet-500/30 hover:-translate-y-0.5 transition-all duration-300">
        <div className="absolute top-0 inset-e-0 w-28 h-28 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
        <div className="absolute bottom-0 inset-s-0 w-20 h-20 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
        <div className="flex justify-between items-start mb-3 relative z-10">
          <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
            <CheckCircle className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/25 text-white">
            {attendanceRate}%
          </span>
        </div>
        <div className="relative z-10">
          <p className="text-[10px] uppercase tracking-[0.15em] text-violet-100 font-semibold mb-1">
            Attendance Rate
          </p>
          <h3 className="text-xl lg:text-2xl font-bold tracking-tight text-white">
            {totalAttendanceCount.toLocaleString()} Records
          </h3>
        </div>
      </div>

      {/* ═══ ROW 2 — Enrollment Trend Chart (8col) + Fee & Absence Rates (4col) ═══ */}
      <div className="col-span-4 md:col-span-5 lg:col-span-8 bg-white rounded-2xl p-4 lg:p-5 overflow-clip flex flex-col min-h-55 lg:min-h-0 shadow-sm hover:shadow-md transition-shadow duration-300 border border-gray-100/80">
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
              <PieChart className="w-4 h-4 text-indigo-500" />
              Enrollment Trend
            </h2>
            <p className="text-base font-semibold text-gray-900 mt-1">
              Student Enrollments Over Time
            </p>
          </div>
          <div className="flex gap-1 bg-gray-50 p-1 rounded-xl border border-gray-100">
            {(["7d", "30d", "ytd"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setEngagementPeriod(p)}
                className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${engagementPeriod === p ? "text-gray-900 bg-white shadow-sm border border-gray-200" : "text-gray-500 hover:text-gray-700"}`}
              >
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 w-full min-h-0">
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
        </div>
      </div>

      <div className="col-span-4 md:col-span-3 lg:col-span-4 bg-white rounded-2xl p-4 lg:p-5 overflow-clip flex flex-col justify-center gap-5 min-h-0 shadow-sm hover:shadow-md transition-shadow duration-300 border border-gray-100/80">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-50 rounded-xl shrink-0">
            <Target className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Fee Payment Rate
            </p>
            <h3 className="text-2xl font-bold tracking-tight text-gray-900">
              {feeCollectionRate}%
            </h3>
          </div>
        </div>
        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-emerald-500 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${feeCollectionRate}%` }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </div>
        <div className="w-full h-px bg-gray-100" />
        <div className="flex items-center gap-3">
          <div className="p-3 bg-rose-50 rounded-xl shrink-0">
            <Zap className="w-5 h-5 text-rose-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Absence Rate
            </p>
            <h3 className="text-2xl font-bold tracking-tight text-gray-900">
              {absenceRate}%
            </h3>
          </div>
        </div>
        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-rose-400 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${absenceRate}%` }}
            transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
          />
        </div>
      </div>

      {/* ═══ School Pulse Score ═══ */}
      {pulseData && (
        <div className="col-span-4 md:col-span-8 lg:col-span-12">
          <PulseScore data={pulseData} compact />
        </div>
      )}

      {/* ═══ ROW 3 — Attendance Donut (4col) + Upcoming Events (4col) + Recent Activity & Quick Actions (4col) ═══ */}
      <div className="col-span-4 md:col-span-4 lg:col-span-4 bg-white rounded-2xl p-4 lg:p-5 overflow-clip flex flex-col min-h-55 lg:min-h-0 shadow-sm hover:shadow-md transition-shadow duration-300 border border-gray-100/80">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2 mb-3 shrink-0">
          <Activity className="w-4 h-4 text-violet-500" />
          Attendance Breakdown
        </h2>
        <div className="flex-1 flex flex-col items-center justify-center min-h-0">
          {totalAttendanceCount > 0 ? (
            <>
              <div className="w-full flex-1 min-h-0">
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
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2 shrink-0">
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

      <div className="col-span-4 md:col-span-4 lg:col-span-4 bg-white rounded-2xl p-4 lg:p-5 overflow-clip flex flex-col min-h-55 lg:min-h-0 shadow-sm hover:shadow-md transition-shadow duration-300 border border-gray-100/80">
        <div className="flex items-center justify-between mb-3 shrink-0">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-500" />
            Upcoming Events
          </h2>
          <button
            onClick={() => navigate("/school-life")}
            className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-700 transition-colors"
          >
            View All
          </button>
        </div>
        <div className="flex-1 overflow-y-auto no-scrollbar min-h-0">
          {upcomingEvents.length > 0 ? (
            <div className="space-y-2">
              {upcomingEvents.map((event, index) => (
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.06 }}
                  key={event.id}
                  className="flex items-start gap-3 p-2.5 rounded-xl bg-gray-50/60 border border-gray-100 hover:bg-gray-50 transition-colors group"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 text-white font-bold"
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
            <div className="flex flex-col items-center justify-center flex-1 h-full text-gray-400">
              <Calendar className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-xs font-medium">No upcoming events</p>
            </div>
          )}
        </div>
      </div>

      <div className="col-span-4 md:col-span-8 lg:col-span-4 bg-white rounded-2xl p-4 lg:p-5 overflow-clip flex flex-col min-h-55 lg:min-h-0 shadow-sm hover:shadow-md transition-shadow duration-300 border border-gray-100/80">
        <div className="flex items-center justify-between mb-3 shrink-0">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            {t("dashboard.recent_activity")}
          </h2>
          <button
            onClick={() => navigate("/activity-logs")}
            className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-700 transition-colors"
          >
            View All
          </button>
        </div>
        <div className="flex-1 overflow-y-auto no-scrollbar min-h-0">
          <div className="space-y-1.5">
            {(data.recent_activity ?? []).slice(0, 4).map((activity, index) => (
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                key={activity.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50/60 border border-gray-100 hover:bg-gray-50 transition-colors"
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
                        ? new Date(activity.created_at).toLocaleString()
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
        <div className="mt-3 pt-3 border-t border-gray-100 shrink-0 grid grid-cols-3 gap-1.5">
          <button
            onClick={() => navigate("/admissions")}
            className="flex flex-col items-center gap-1 p-2 rounded-xl bg-indigo-50/60 border border-indigo-100 hover:bg-indigo-50 transition-colors group"
          >
            <UserPlus className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition-transform" />
            <span className="text-[9px] font-semibold text-gray-700">
              Add Student
            </span>
          </button>
          <button
            onClick={() => navigate("/finance")}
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
