import type { TFunction } from "i18next";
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
import type { ReactNode } from "react";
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
import type { AdminAnalyticsOverview } from "../../../../shared/admin-analytics";
import type { AdminDashboardOverview } from "../../../../shared/admin-dashboard-overview";
import ErrorState from "../../../components/ErrorState";
import PulseScore from "../../../components/PulseScore";
import { OverviewSkeleton } from "../../../components/Skeleton";
import { type SummaryChipItem, SummaryChipStrip } from "../../../components/SummaryChipStrip";
import { useAnalytics } from "../../../hooks/admin-school/useAnalytics";
import { useDashboardOverview } from "../../../hooks/admin-school/useDashboardOverview";
import type { SchoolEvent } from "../../../hooks/admin-school/useEvents";
import { useEvents } from "../../../hooks/admin-school/useEvents";
import { type PulseData, usePulseScore } from "../../../hooks/usePulseScore";

type EngagementPeriod = "7d" | "30d" | "ytd";

interface TrendPoint {
  day: string;
  value: number;
}

interface AttendanceMetrics {
  data: AdminAnalyticsOverview["attendance"];
  total: number;
  attendanceRate: number;
  absenceRate: number;
}

interface OverviewContentProps {
  data: AdminDashboardOverview;
  analyticsData?: AdminAnalyticsOverview;
  eventsData?: SchoolEvent[];
  pulseData?: PulseData;
}

const ATTENDANCE_COLORS: Record<string, string> = {
  present: "#10B981",
  absent: "#EF4444",
  late: "#F59E0B",
  excused: "#6366F1",
};

const SUMMARY_CHIP_STYLES = {
  students: {
    surfaceClassName: "border-indigo-100/80",
    iconContainerClassName:
      "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
    iconClassName: "text-indigo-600",
    metaClassName: "text-indigo-500/80",
    minWidthClassName: "min-w-[134px] lg:min-w-[140px]",
  },
  revenue: {
    surfaceClassName: "border-emerald-100/80",
    iconContainerClassName:
      "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
    iconClassName: "text-emerald-600",
    metaClassName: "text-emerald-500/80",
    minWidthClassName: "min-w-[134px] lg:min-w-[140px]",
  },
  courses: {
    surfaceClassName: "border-sky-100/80",
    iconContainerClassName:
      "from-sky-100 via-white to-sky-50 shadow-[0_10px_24px_-18px_rgba(14,165,233,0.45)]",
    iconClassName: "text-sky-600",
    metaClassName: "text-sky-500/80",
    minWidthClassName: "min-w-[130px] lg:min-w-[136px]",
  },
  attendance: {
    surfaceClassName: "border-violet-100/80",
    iconContainerClassName:
      "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
    iconClassName: "text-violet-600",
    metaClassName: "text-violet-500/80",
    minWidthClassName: "min-w-[138px] lg:min-w-[144px]",
  },
} as const;

function retryQuery(refetch: () => unknown) {
  return () => {
    refetch();
  };
}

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

function getAttendanceMetrics(analyticsData?: AdminAnalyticsOverview): AttendanceMetrics {
  const data = analyticsData?.attendance ?? [];
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const present = data.find((item) => item.status === "present")?.count ?? 0;
  const absent = data.find((item) => item.status === "absent")?.count ?? 0;

  return {
    data,
    total,
    attendanceRate: total > 0 ? Math.round((present / total) * 100) : 0,
    absenceRate: total > 0 ? Math.round((absent / total) * 100) : 0,
  };
}

function getEnrollmentTrend(analyticsData?: AdminAnalyticsOverview): TrendPoint[] {
  return (analyticsData?.enrollment_trend ?? []).map((entry) => ({
    day: entry.date,
    value: entry.count,
  }));
}

function getEngagementChartData(trend: TrendPoint[], period: EngagementPeriod): TrendPoint[] {
  if (period === "ytd") return trend;
  return trend.slice(period === "7d" ? -7 : -30);
}

function getUpcomingEvents(events: SchoolEvent[] = []): SchoolEvent[] {
  const now = Date.now();
  return events
    .filter((event) => new Date(event.start_date).getTime() >= now)
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime())
    .slice(0, 3);
}

function getFeeCollectionRate(data: AdminDashboardOverview): number {
  const totalFees = data.revenue + data.pending_revenue;
  return totalFees > 0 ? Math.round((data.revenue / totalFees) * 100) : 0;
}

function buildSummaryItems({
  data,
  metrics,
  t,
}: {
  data: AdminDashboardOverview;
  metrics: AttendanceMetrics;
  t: TFunction;
}): SummaryChipItem[] {
  const revenueGrowthPrefix = data.revenue_growth > 0 ? "+" : "";

  return [
    {
      key: "students",
      label: t("dashboard.total_students"),
      value: data.total_students.toLocaleString(),
      meta: data.student_trend,
      icon: Users,
      ...SUMMARY_CHIP_STYLES.students,
    },
    {
      key: "revenue",
      label: t("dashboard.total_revenue"),
      value: `$${(data.revenue / 1000).toFixed(1)}k`,
      meta: `${revenueGrowthPrefix}${data.revenue_growth}%`,
      icon: DollarSign,
      ...SUMMARY_CHIP_STYLES.revenue,
    },
    {
      key: "courses",
      label: t("dashboard.total_courses") || "Total Courses",
      value: data.total_courses,
      meta: "Active",
      icon: BookOpen,
      ...SUMMARY_CHIP_STYLES.courses,
    },
    {
      key: "attendance",
      label: "Attendance Rate",
      value: `${metrics.attendanceRate}%`,
      meta: `${metrics.total.toLocaleString()} records`,
      icon: CheckCircle,
      ...SUMMARY_CHIP_STYLES.attendance,
    },
  ];
}

export default function Overview() {
  const { data, isLoading, isError, refetch } = useDashboardOverview();
  const { data: analyticsData } = useAnalytics();
  const { data: eventsData } = useEvents();
  const { data: pulseData } = usePulseScore();

  if (isLoading) return <OverviewSkeleton />;
  if (isError) return <ErrorState onRetry={retryQuery(refetch)} />;
  if (!data) return null;

  return (
    <OverviewContent
      data={data}
      analyticsData={analyticsData}
      eventsData={eventsData}
      pulseData={pulseData}
    />
  );
}

function OverviewContent({ data, analyticsData, eventsData, pulseData }: OverviewContentProps) {
  const { t } = useTranslation();
  const attendance = getAttendanceMetrics(analyticsData);
  const summaryItems = buildSummaryItems({ data, metrics: attendance, t });
  const upcomingEvents = getUpcomingEvents(eventsData);
  const recentActivities = data.recent_activity.slice(0, 2);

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
      <EnrollmentTrendCard analyticsData={analyticsData} />
      <OperationalPulseCard
        data={data}
        feeCollectionRate={getFeeCollectionRate(data)}
        absenceRate={attendance.absenceRate}
        pulseData={pulseData}
      />
      <AttendanceBreakdownCard metrics={attendance} />
      <UpcomingEventsCard events={upcomingEvents} />
      <RecentActivityCard activities={recentActivities} title={t("dashboard.recent_activity")} />
    </motion.div>
  );
}

function EnrollmentTrendCard({ analyticsData }: { analyticsData?: AdminAnalyticsOverview }) {
  const [engagementPeriod, setEngagementPeriod] = useState<EngagementPeriod>("7d");
  const enrollmentTrend = getEnrollmentTrend(analyticsData);
  const engagementChartData = getEngagementChartData(enrollmentTrend, engagementPeriod);

  return (
    <div className="col-span-4 md:col-span-5 lg:col-span-8 overflow-hidden rounded-[28px] border border-slate-200/80 bg-linear-to-br from-white via-indigo-50/20 to-sky-50/35 p-4 shadow-[0_18px_46px_-36px_rgba(15,23,42,0.5)] transition-shadow duration-300 hover:shadow-[0_24px_54px_-36px_rgba(79,70,229,0.28)] flex flex-col h-full lg:min-h-0">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <EnrollmentTrendHeading />
        <EngagementPeriodSelector
          engagementPeriod={engagementPeriod}
          onPeriodChange={setEngagementPeriod}
        />
      </div>
      <div className="h-44 w-full flex-1 min-h-0">
        {engagementChartData.length > 0 ? (
          <EnrollmentTrendChart data={engagementChartData} />
        ) : (
          <EmptyEnrollmentTrend />
        )}
      </div>
    </div>
  );
}

function EnrollmentTrendHeading() {
  return (
    <div>
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
        <PieChart className="w-4 h-4 text-indigo-500" />
        Enrollment Trend
      </h2>
      <p className="mt-1 text-sm font-semibold text-gray-900 sm:text-base">
        Student Enrollments Over Time
      </p>
    </div>
  );
}

function EngagementPeriodSelector({
  engagementPeriod,
  onPeriodChange,
}: {
  engagementPeriod: EngagementPeriod;
  onPeriodChange: (period: EngagementPeriod) => void;
}) {
  return (
    <div className="flex shrink-0 gap-1 rounded-xl border border-slate-200/80 bg-white/80 p-1 shadow-sm backdrop-blur">
      {(["7d", "30d", "ytd"] as const).map((period) => (
        <button
          key={period}
          type="button"
          onClick={() => onPeriodChange(period)}
          className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-all ${
            engagementPeriod === period
              ? "border border-slate-200 bg-white text-slate-950 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          {period.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function EnrollmentTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
        <defs>
          <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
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
  );
}

function EmptyEnrollmentTrend() {
  return (
    <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-indigo-100 bg-linear-to-br from-indigo-50 via-white to-sky-50 text-center">
      <div className="max-w-xs px-6">
        <BookOpen className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
        <p className="text-sm font-semibold text-gray-700">No enrollment trend data yet</p>
        <p className="mt-1 text-xs text-gray-500">
          Once new enrollments start landing, the trend chart will fill this space instead of
          leaving a blank panel.
        </p>
      </div>
    </div>
  );
}

function OperationalPulseCard({
  data,
  feeCollectionRate,
  absenceRate,
  pulseData,
}: {
  data: AdminDashboardOverview;
  feeCollectionRate: number;
  absenceRate: number;
  pulseData?: PulseData;
}) {
  return (
    <div className="col-span-4 md:col-span-3 lg:col-span-4 overflow-hidden rounded-[28px] border border-slate-200/80 bg-linear-to-br from-white via-slate-50/80 to-indigo-50/25 p-3.5 shadow-[0_18px_46px_-36px_rgba(15,23,42,0.45)] transition-shadow duration-300 hover:shadow-[0_24px_54px_-36px_rgba(14,165,233,0.24)] flex flex-col justify-between h-full lg:min-h-0">
      <div className="grid grid-cols-2 gap-2.5">
        <OperationalMetricCard
          label="Fee Payment Rate"
          value={`${feeCollectionRate}%`}
          icon={<Target className="h-[18px] w-[18px] text-emerald-600" />}
          containerClassName="border-emerald-100/90 bg-linear-to-br from-emerald-50 via-white to-emerald-50/70"
          iconClassName="bg-emerald-100"
          labelClassName="text-emerald-700/70"
          trackClassName="bg-emerald-100/80"
          barClassName="bg-emerald-500"
          barWidth={feeCollectionRate}
        />
        <OperationalMetricCard
          label="Absence Rate"
          value={`${absenceRate}%`}
          icon={<Zap className="h-[18px] w-[18px] text-rose-600" />}
          containerClassName="border-rose-100/90 bg-linear-to-br from-rose-50 via-white to-rose-50/70"
          iconClassName="bg-rose-100"
          labelClassName="text-rose-700/70"
          trackClassName="bg-rose-100/80"
          barClassName="bg-rose-400"
          barWidth={absenceRate}
          delay={0.2}
        />
      </div>
      <SchoolPulsePanel data={data} pulseData={pulseData} />
    </div>
  );
}

function OperationalMetricCard({
  label,
  value,
  icon,
  containerClassName,
  iconClassName,
  labelClassName,
  trackClassName,
  barClassName,
  barWidth,
  delay = 0,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  containerClassName: string;
  iconClassName: string;
  labelClassName: string;
  trackClassName: string;
  barClassName: string;
  barWidth: number;
  delay?: number;
}) {
  return (
    <div className={`rounded-[24px] border p-3.5 ${containerClassName}`}>
      <div className="flex items-center gap-3">
        <div className={`rounded-xl p-2 shadow-sm ${iconClassName}`}>{icon}</div>
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${labelClassName}`}>
            {label}
          </p>
          <h3 className="text-xl font-bold tracking-tight text-gray-900">{value}</h3>
        </div>
      </div>
      <div className={`mt-2.5 h-2 w-full overflow-hidden rounded-full ${trackClassName}`}>
        <motion.div
          className={`h-full rounded-full ${barClassName}`}
          initial={{ width: 0 }}
          animate={{ width: `${barWidth}%` }}
          transition={{ duration: 1, ease: "easeOut", delay }}
        />
      </div>
    </div>
  );
}

function SchoolPulsePanel({
  data,
  pulseData,
}: {
  data: AdminDashboardOverview;
  pulseData?: PulseData;
}) {
  return (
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
        <EmptyPulseState />
      )}
    </div>
  );
}

function EmptyPulseState() {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">School Pulse</p>
        <p className="mt-1 text-sm font-medium text-gray-600">Stable</p>
      </div>
      <div className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-semibold text-gray-500">
        No pulse data
      </div>
    </div>
  );
}

function AttendanceBreakdownCard({ metrics }: { metrics: AttendanceMetrics }) {
  return (
    <div className="col-span-4 md:col-span-4 lg:col-span-4 overflow-hidden rounded-[26px] border border-slate-200/80 bg-linear-to-br from-white via-violet-50/20 to-white p-3.5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.42)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-34px_rgba(124,58,237,0.22)] flex flex-col h-full lg:min-h-0">
      <h2 className="mb-2.5 flex shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
        <Activity className="w-4 h-4 text-violet-500" />
        Attendance Breakdown
      </h2>
      <div className="flex h-full flex-col items-center justify-center">
        {metrics.total > 0 ? (
          <>
            <AttendancePieChart data={metrics.data} />
            <AttendanceLegend data={metrics.data} />
          </>
        ) : (
          <EmptyAttendanceState />
        )}
      </div>
    </div>
  );
}

function AttendancePieChart({ data }: { data: AdminAnalyticsOverview["attendance"] }) {
  return (
    <div className="h-32 w-full flex-1 min-h-0">
      <ResponsiveContainer width="100%" height="100%">
        <RechartsPie>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={3}
            dataKey="count"
            nameKey="status"
            strokeWidth={0}
          >
            {data.map((entry) => (
              <Cell key={entry.status} fill={ATTENDANCE_COLORS[entry.status] ?? "#94A3B8"} />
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
  );
}

function AttendanceLegend({ data }: { data: AdminAnalyticsOverview["attendance"] }) {
  return (
    <div className="mt-2 flex shrink-0 flex-wrap justify-center gap-x-3 gap-y-1">
      {data.map((item) => (
        <div key={item.status} className="flex items-center gap-1.5">
          <div
            className="w-2.5 h-2.5 rounded-full"
            style={{
              backgroundColor: ATTENDANCE_COLORS[item.status] ?? "#94A3B8",
            }}
          />
          <span className="text-[10px] font-semibold text-gray-600 capitalize">{item.status}</span>
          <span className="text-[10px] font-bold text-gray-900">{item.count}</span>
        </div>
      ))}
    </div>
  );
}

function EmptyAttendanceState() {
  return (
    <div className="flex flex-col items-center justify-center flex-1 text-gray-400">
      <Activity className="w-8 h-8 mb-2 opacity-40" />
      <p className="text-xs font-medium">No attendance data yet</p>
    </div>
  );
}

function UpcomingEventsCard({ events }: { events: SchoolEvent[] }) {
  const navigate = useNavigate();

  return (
    <div className="col-span-4 md:col-span-4 lg:col-span-4 overflow-hidden rounded-[26px] border border-slate-200/80 bg-linear-to-br from-white via-sky-50/20 to-white p-3.5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.42)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-34px_rgba(14,165,233,0.22)] flex flex-col h-full lg:min-h-0">
      <SectionHeader
        icon={<Calendar className="w-4 h-4 text-sky-500" />}
        title="Upcoming Events"
        onViewAll={() => navigate("/school-life/daily-life")}
      />
      <div className="flex-1 min-h-0 overflow-y-auto">
        {events.length > 0 ? <UpcomingEventList events={events} /> : <EmptyUpcomingEvents />}
      </div>
    </div>
  );
}

function SectionHeader({
  icon,
  title,
  onViewAll,
}: {
  icon: ReactNode;
  title: ReactNode;
  onViewAll: () => void;
}) {
  return (
    <div className="mb-2.5 flex shrink-0 items-center justify-between">
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
        {icon}
        {title}
      </h2>
      <button
        type="button"
        onClick={onViewAll}
        className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-700 transition-colors"
      >
        View All
      </button>
    </div>
  );
}

function UpcomingEventList({ events }: { events: SchoolEvent[] }) {
  return (
    <div className="space-y-2">
      {events.map((event, index) => (
        <UpcomingEventItem key={event.id} event={event} index={index} />
      ))}
    </div>
  );
}

function UpcomingEventItem({ event, index }: { event: SchoolEvent; index: number }) {
  const startDate = new Date(event.start_date);

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.06 }}
      className="group flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-white/75 p-2.5 shadow-sm transition-colors hover:bg-white"
    >
      <div
        className="h-9 w-9 shrink-0 rounded-xl flex flex-col items-center justify-center text-white font-bold"
        style={{ backgroundColor: event.color || "#4F46E5" }}
      >
        <span className="text-[9px] leading-none uppercase">
          {startDate.toLocaleDateString("en", { month: "short" })}
        </span>
        <span className="text-sm leading-none">{startDate.getDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-gray-900 truncate">{event.title}</p>
        <div className="flex items-center gap-2 mt-1">
          <span
            className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${getEventBadgeStyle(event.event_type)}`}
          >
            {event.event_type}
          </span>
          {event.location ? (
            <span className="text-[9px] text-gray-500 truncate">{event.location}</span>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

function EmptyUpcomingEvents() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-gray-400">
      <Calendar className="w-8 h-8 mb-2 opacity-40" />
      <p className="text-xs font-medium">No upcoming events</p>
    </div>
  );
}

function RecentActivityCard({
  activities,
  title,
}: {
  activities: AdminDashboardOverview["recent_activity"];
  title: string;
}) {
  const navigate = useNavigate();

  return (
    <div className="col-span-4 md:col-span-8 lg:col-span-4 overflow-hidden rounded-[26px] border border-slate-200/80 bg-linear-to-br from-white via-amber-50/20 to-white p-3.5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.42)] transition-shadow duration-300 hover:shadow-[0_24px_50px_-34px_rgba(245,158,11,0.22)] flex flex-col h-full lg:min-h-0">
      <SectionHeader
        icon={<Clock className="w-4 h-4 text-amber-500" />}
        title={title}
        onViewAll={() => navigate("/logs/recent")}
      />
      <RecentActivityList activities={activities} />
      <QuickActions />
    </div>
  );
}

function RecentActivityList({
  activities,
}: {
  activities: AdminDashboardOverview["recent_activity"];
}) {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto pb-2">
      <div className="space-y-1.5">
        {activities.map((activity, index) => (
          <RecentActivityItem key={activity.id} activity={activity} index={index} />
        ))}
      </div>
    </div>
  );
}

function RecentActivityItem({
  activity,
  index,
}: {
  activity: AdminDashboardOverview["recent_activity"][number];
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white/80 p-2.5 shadow-sm transition-colors hover:bg-white"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="p-1.5 rounded-lg bg-indigo-50 border border-indigo-100 shrink-0">
          <Info className="w-3.5 h-3.5 text-indigo-600" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-900 truncate">{activity.action}</p>
          <span className="text-[10px] text-gray-500">
            {activity.created_at ? formatActivityTimestamp(activity.created_at) : ""}
          </span>
        </div>
      </div>
      <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full shrink-0 ms-2">
        {activity.user_name ?? "System"}
      </span>
    </motion.div>
  );
}

function QuickActions() {
  const navigate = useNavigate();

  return (
    <div className="mt-2.5 grid shrink-0 grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5">
      <QuickActionButton
        icon={
          <UserPlus className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition-transform" />
        }
        label="Add Student"
        className="bg-indigo-50/60 border-indigo-100 hover:bg-indigo-50"
        onClick={() => navigate("/admissions/enroll")}
      />
      <QuickActionButton
        icon={
          <DollarSign className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
        }
        label="Payments"
        className="bg-emerald-50/60 border-emerald-100 hover:bg-emerald-50"
        onClick={() => navigate("/finance/payments")}
      />
      <QuickActionButton
        icon={
          <Megaphone className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
        }
        label="Announce"
        className="bg-amber-50/60 border-amber-100 hover:bg-amber-50"
        onClick={() => navigate("/platform/announcements")}
      />
    </div>
  );
}

function QuickActionButton({
  icon,
  label,
  className,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  className: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-colors group ${className}`}
    >
      {icon}
      <span className="text-[9px] font-semibold text-gray-700">{label}</span>
    </button>
  );
}
