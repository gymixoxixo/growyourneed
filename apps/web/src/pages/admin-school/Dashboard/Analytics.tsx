import {
  AlertTriangle,
  Award,
  BookOpen,
  DollarSign,
  GraduationCap,
  Loader2,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AdminAnalyticsAcademic,
  AdminAnalyticsFinance,
  AdminAnalyticsOverview,
  AdminAnalyticsStaff,
  AdminAnalyticsStudents,
} from "../../../../shared/admin-analytics";
import ErrorState from "../../../components/ErrorState";
import {
  type AnalyticsPeriod,
  useAnalyticsAcademic,
  useAnalyticsFinance,
  useAnalyticsOverview,
  useAnalyticsStaff,
  useAnalyticsStudents,
} from "../../../hooks/admin-school/useAnalytics";

// ── Shared colours ────────────────────────────────────────────────────────────
const PALETTE = ["#4F46E5", "#06B6D4", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899"];

const CHART_STYLE = {
  contentStyle: {
    backgroundColor: "#fff",
    borderColor: "#F3F4F6",
    borderRadius: "16px",
    color: "#111827",
    boxShadow: "0 10px 25px -5px rgba(0,0,0,0.08)",
  },
  itemStyle: { color: "#111827", fontWeight: 600 },
};

const AXIS_TICK = { fill: "#9CA3AF", fontSize: 11, fontWeight: 600 };

type Tab = "overview" | "finance" | "students" | "staff" | "academic";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <TrendingUp className="w-4 h-4" /> },
  { id: "finance", label: "Finance", icon: <DollarSign className="w-4 h-4" /> },
  { id: "students", label: "Students", icon: <GraduationCap className="w-4 h-4" /> },
  { id: "staff", label: "Staff", icon: <Users className="w-4 h-4" /> },
  { id: "academic", label: "Academic", icon: <BookOpen className="w-4 h-4" /> },
];

const PERIODS: { value: AnalyticsPeriod; label: string }[] = [
  { value: "month", label: "30 Days" },
  { value: "quarter", label: "90 Days" },
  { value: "year", label: "1 Year" },
];

function retryQuery(refetch: () => unknown) {
  return () => {
    refetch();
  };
}

// ── KPI Card ──────────────────────────────────────────────────────────────────
interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  icon?: React.ReactNode;
}
function KpiCard({ label, value, sub, color = "indigo", icon }: KpiCardProps) {
  const bg: Record<string, string> = {
    indigo: "bg-indigo-50",
    emerald: "bg-emerald-50",
    amber: "bg-amber-50",
    red: "bg-red-50",
    cyan: "bg-cyan-50",
    violet: "bg-violet-50",
  };
  const text: Record<string, string> = {
    indigo: "text-indigo-600",
    emerald: "text-emerald-600",
    amber: "text-amber-600",
    red: "text-red-600",
    cyan: "text-cyan-600",
    violet: "text-violet-600",
  };
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 flex items-center gap-4 shadow-sm">
      {icon && (
        <div className={`p-3 ${bg[color] ?? bg.indigo} rounded-xl shrink-0`}>
          <span className={text[color] ?? text.indigo}>{icon}</span>
        </div>
      )}
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-0.5">
          {label}
        </p>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Section wrapper ────────────────────────────────────────────────────────────
function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-3xl border border-gray-100 p-6 shadow-sm ${className}`}>
      {title && (
        <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-5">{title}</h3>
      )}
      {children}
    </div>
  );
}

// ── Overview Tab ──────────────────────────────────────────────────────────────
function OverviewTab({ period }: { period: AnalyticsPeriod }) {
  const { data, isLoading, isError, refetch } = useAnalyticsOverview(period);
  if (isLoading) return <TabLoader />;
  if (isError || !data) return <ErrorState onRetry={retryQuery(refetch)} />;

  return <OverviewTabContent data={data} />;
}

function OverviewTabContent({ data }: { data: AdminAnalyticsOverview }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <OverviewKpis data={data} />
      <EnrollmentTrendCard data={data} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GradeDistributionCard data={data} />
        <CoursePopularityCard data={data} />
      </div>
    </motion.div>
  );
}

function OverviewKpis({ data }: { data: AdminAnalyticsOverview }) {
  const totalAttendance = data.attendance.reduce((s, r) => s + r.count, 0);
  const presentCount = data.attendance.find((r) => r.status === "present")?.count ?? 0;
  const attendanceRate =
    totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

  const totalRevenue = data.revenue.reduce((s, r) => s + r.total, 0);
  const paidRevenue = data.revenue.find((r) => r.status === "paid")?.total ?? 0;
  const collectionRate = totalRevenue > 0 ? Math.round((paidRevenue / totalRevenue) * 100) : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <KpiCard
        label="Attendance Rate"
        value={`${attendanceRate}%`}
        color="emerald"
        icon={<Users className="w-5 h-5" />}
      />
      <KpiCard
        label="Collection Rate"
        value={`${collectionRate}%`}
        color="indigo"
        icon={<DollarSign className="w-5 h-5" />}
      />
      <KpiCard
        label="Total Revenue"
        value={`$${paidRevenue.toLocaleString()}`}
        color="cyan"
        icon={<TrendingUp className="w-5 h-5" />}
      />
      <KpiCard
        label="Grade Records"
        value={data.grade_distribution.reduce((s, r) => s + r.count, 0)}
        color="violet"
        icon={<Award className="w-5 h-5" />}
      />
    </div>
  );
}

function EnrollmentTrendCard({ data }: { data: AdminAnalyticsOverview }) {
  return (
    <Card title="Student Enrollment Trend" className="min-h-[280px]">
      {data.enrollment_trend.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart
            data={data.enrollment_trend}
            margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="gradEnroll" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
            <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={false} dy={8} />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_STYLE} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#4F46E5"
              strokeWidth={2.5}
              fill="url(#gradEnroll)"
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function GradeDistributionCard({ data }: { data: AdminAnalyticsOverview }) {
  return (
    <Card title="Grade Distribution">
      {data.grade_distribution.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={data.grade_distribution}
            margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
            <XAxis dataKey="grade" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_STYLE} />
            <Bar dataKey="count" fill="#4F46E5" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function CoursePopularityCard({ data }: { data: AdminAnalyticsOverview }) {
  return (
    <Card title="Course Popularity (Top 10)">
      {data.course_popularity.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={data.course_popularity}
            layout="vertical"
            margin={{ top: 0, right: 4, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" horizontal={false} />
            <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              dataKey="name"
              type="category"
              tick={{ ...AXIS_TICK, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={100}
            />
            <Tooltip {...CHART_STYLE} />
            <Bar dataKey="enrollment_count" fill="#06B6D4" radius={[0, 6, 6, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

// ── Finance Tab ───────────────────────────────────────────────────────────────
function FinanceTab({ period }: { period: AnalyticsPeriod }) {
  const { data, isLoading, isError, refetch } = useAnalyticsFinance(period);
  if (isLoading) return <TabLoader />;
  if (isError || !data) return <ErrorState onRetry={retryQuery(refetch)} />;

  return <FinanceTabContent data={data} />;
}

function FinanceTabContent({ data }: { data: AdminAnalyticsFinance }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <FinanceKpis data={data} />
      <RevenueTrendCard data={data} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <InvoiceAgingCard data={data} />
        <OutstandingStudentsCard data={data} />
      </div>
    </motion.div>
  );
}

function FinanceKpis({ data }: { data: AdminAnalyticsFinance }) {
  const cs = data.collection_summary;
  const collectionRate = cs.total > 0 ? Math.round((cs.collected / cs.total) * 100) : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <KpiCard
        label="Collected"
        value={`$${cs.collected.toLocaleString()}`}
        color="emerald"
        icon={<DollarSign className="w-5 h-5" />}
      />
      <KpiCard
        label="Outstanding"
        value={`$${cs.outstanding.toLocaleString()}`}
        color="red"
        icon={<AlertTriangle className="w-5 h-5" />}
      />
      <KpiCard
        label="Collection Rate"
        value={`${collectionRate}%`}
        color="indigo"
        icon={<TrendingUp className="w-5 h-5" />}
      />
      <KpiCard
        label="Total Invoices"
        value={cs.total_count}
        sub={`${cs.paid_count} paid`}
        color="cyan"
        icon={<Award className="w-5 h-5" />}
      />
    </div>
  );
}

function RevenueTrendCard({ data }: { data: AdminAnalyticsFinance }) {
  return (
    <Card title="Revenue Trend" className="min-h-[280px]">
      {data.revenue_trend.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data.revenue_trend} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
            <XAxis dataKey="month" tick={AXIS_TICK} tickLine={false} axisLine={false} dy={8} />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_STYLE} />
            <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
            <Bar dataKey="paid" name="Paid" fill="#10B981" radius={[4, 4, 0, 0]} stackId="a" />
            <Bar
              dataKey="pending"
              name="Pending"
              fill="#F59E0B"
              radius={[0, 0, 0, 0]}
              stackId="a"
            />
            <Bar
              dataKey="overdue"
              name="Overdue"
              fill="#EF4444"
              radius={[4, 4, 0, 0]}
              stackId="a"
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function InvoiceAgingCard({ data }: { data: AdminAnalyticsFinance }) {
  return (
    <Card title="Invoice Aging">
      {data.invoice_aging.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={data.invoice_aging}
            layout="vertical"
            margin={{ top: 0, right: 4, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" horizontal={false} />
            <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              dataKey="bucket"
              type="category"
              tick={{ ...AXIS_TICK, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={80}
            />
            <Tooltip {...CHART_STYLE} />
            <Bar
              dataKey="total"
              name="Amount ($)"
              fill="#EF4444"
              radius={[0, 6, 6, 0]}
              barSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function OutstandingStudentsCard({ data }: { data: AdminAnalyticsFinance }) {
  return (
    <Card title="Top Outstanding Students">
      {data.outstanding_by_student.length === 0 ? (
        <EmptyChart label="No outstanding balances" />
      ) : (
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          {data.outstanding_by_student.map((student, index) => (
            <div
              key={student.student_id ?? student.student_name ?? `outstanding-${index}`}
              className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
            >
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-xs flex items-center justify-center font-bold shrink-0">
                  {index + 1}
                </span>
                <span className="text-sm text-gray-700 truncate max-w-[140px]">
                  {student.student_name ?? student.student_id}
                </span>
              </div>
              <span className="text-sm font-bold text-red-600">
                ${student.total_outstanding.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Students Tab ──────────────────────────────────────────────────────────────
function StudentsTab({ period }: { period: AnalyticsPeriod }) {
  const { data, isLoading, isError, refetch } = useAnalyticsStudents(period);
  if (isLoading) return <TabLoader />;
  if (isError || !data) return <ErrorState onRetry={retryQuery(refetch)} />;

  return <StudentsTabContent data={data} />;
}

function StudentsTabContent({ data }: { data: AdminAnalyticsStudents }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <StudentKpis data={data} />
      <StudentOverviewCharts data={data} />
      <SubjectAveragesCard data={data} />
      <AtRiskStudentsCard data={data} />
    </motion.div>
  );
}

function StudentKpis({ data }: { data: AdminAnalyticsStudents }) {
  const totalAttendance = data.attendance_summary.reduce((s, r) => s + r.count, 0);
  const presentCount = data.attendance_summary.find((r) => r.status === "present")?.count ?? 0;
  const attendanceRate =
    totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;
  const activeCount = data.status_breakdown.find((r) => r.status === "active")?.count ?? 0;
  const totalStudents = data.status_breakdown.reduce((s, r) => s + r.count, 0);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <KpiCard
        label="Total Students"
        value={totalStudents}
        color="indigo"
        icon={<GraduationCap className="w-5 h-5" />}
      />
      <KpiCard
        label="Active"
        value={activeCount}
        color="emerald"
        icon={<Users className="w-5 h-5" />}
      />
      <KpiCard
        label="Attendance Rate"
        value={`${attendanceRate}%`}
        color="cyan"
        icon={<TrendingUp className="w-5 h-5" />}
      />
      <KpiCard
        label="At-Risk"
        value={data.at_risk_students.length}
        sub=">=20% absent"
        color="red"
        icon={<AlertTriangle className="w-5 h-5" />}
      />
    </div>
  );
}

function StudentOverviewCharts({ data }: { data: AdminAnalyticsStudents }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <StudentEnrollmentCurveCard data={data} />
      <StudentAttendanceSummaryCard data={data} />
    </div>
  );
}

function StudentEnrollmentCurveCard({ data }: { data: AdminAnalyticsStudents }) {
  return (
    <Card title="Enrollment Curve">
      {data.enrollment_curve.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart
            data={data.enrollment_curve}
            margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="gradStudent" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
            <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={false} dy={8} />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_STYLE} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#10B981"
              strokeWidth={2.5}
              fill="url(#gradStudent)"
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function StudentAttendanceSummaryCard({ data }: { data: AdminAnalyticsStudents }) {
  return (
    <Card title="Attendance Breakdown">
      {data.attendance_summary.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie
              data={data.attendance_summary}
              dataKey="count"
              nameKey="status"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label={({ name, percent }) => `${name} ${Math.round((percent ?? 0) * 100)}%`}
              labelLine={false}
            >
              {data.attendance_summary.map((row, index) => (
                <Cell key={row.status} fill={PALETTE[index % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip {...CHART_STYLE} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function SubjectAveragesCard({ data }: { data: AdminAnalyticsStudents }) {
  return (
    <Card title="Subject Score Averages">
      {data.subject_averages.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={data.subject_averages}
            layout="vertical"
            margin={{ top: 0, right: 4, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 100]}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              dataKey="subject"
              type="category"
              tick={{ ...AXIS_TICK, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={100}
            />
            <Tooltip {...CHART_STYLE} />
            <Bar
              dataKey="avg_score"
              name="Avg Score"
              fill="#8B5CF6"
              radius={[0, 6, 6, 0]}
              barSize={18}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function AtRiskStudentsCard({ data }: { data: AdminAnalyticsStudents }) {
  if (data.at_risk_students.length === 0) return null;

  return (
    <Card title={`At-Risk Students (${data.at_risk_students.length})`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-start py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Name
              </th>
              <th className="text-start py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Grade
              </th>
              <th className="text-end py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Absent Days
              </th>
              <th className="text-end py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Absent %
              </th>
            </tr>
          </thead>
          <tbody>
            {data.at_risk_students.map((student) => (
              <AtRiskStudentRow key={student.student_id} student={student} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function AtRiskStudentRow({
  student,
}: {
  student: AdminAnalyticsStudents["at_risk_students"][number];
}) {
  return (
    <tr className="border-b border-gray-50 hover:bg-gray-50/50">
      <td className="py-2.5 px-3 text-gray-700 font-medium">
        {student.name ?? student.student_id}
      </td>
      <td className="py-2.5 px-3 text-gray-500">{student.grade ?? "-"}</td>
      <td className="py-2.5 px-3 text-end text-gray-700">{student.absent_days}</td>
      <td className="py-2.5 px-3 text-end">
        <span
          className={`font-bold ${student.absent_pct >= 40 ? "text-red-600" : "text-amber-600"}`}
        >
          {student.absent_pct}%
        </span>
      </td>
    </tr>
  );
}

// ── Staff Tab ─────────────────────────────────────────────────────────────────
function StaffTab({ period }: { period: AnalyticsPeriod }) {
  const { data, isLoading, isError, refetch } = useAnalyticsStaff(period);
  if (isLoading) return <TabLoader />;
  if (isError || !data) return <ErrorState onRetry={retryQuery(refetch)} />;

  return <StaffTabContent data={data} />;
}

function StaffTabContent({ data }: { data: AdminAnalyticsStaff }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <StaffKpis data={data} />
      <StaffOverviewCharts data={data} />
      <RecruitmentPipelineCard data={data} />
    </motion.div>
  );
}

function StaffKpis({ data }: { data: AdminAnalyticsStaff }) {
  const lar = data.leave_approval_rate;
  const approvalRate = lar.total > 0 ? Math.round((lar.approved / lar.total) * 100) : 0;
  const totalStaff = data.headcount_by_role.reduce((s, r) => s + r.count, 0);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <KpiCard
        label="Total Staff"
        value={totalStaff}
        color="indigo"
        icon={<Users className="w-5 h-5" />}
      />
      <KpiCard
        label="Leave Requests"
        value={lar.total}
        sub={`${lar.pending} pending`}
        color="amber"
        icon={<AlertTriangle className="w-5 h-5" />}
      />
      <KpiCard
        label="Approval Rate"
        value={`${approvalRate}%`}
        color="emerald"
        icon={<TrendingUp className="w-5 h-5" />}
      />
      <KpiCard
        label="Rejected"
        value={lar.rejected}
        color="red"
        icon={<AlertTriangle className="w-5 h-5" />}
      />
    </div>
  );
}

function StaffOverviewCharts({ data }: { data: AdminAnalyticsStaff }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <HeadcountByRoleCard data={data} />
      <PayrollTrendCard data={data} />
    </div>
  );
}

function HeadcountByRoleCard({ data }: { data: AdminAnalyticsStaff }) {
  return (
    <Card title="Headcount by Role">
      {data.headcount_by_role.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie
              data={data.headcount_by_role}
              dataKey="count"
              nameKey="role"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label={({ name, value: v }) => `${name}: ${v}`}
              labelLine={false}
            >
              {data.headcount_by_role.map((row, index) => (
                <Cell key={row.role} fill={PALETTE[index % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip {...CHART_STYLE} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function PayrollTrendCard({ data }: { data: AdminAnalyticsStaff }) {
  return (
    <Card title="Payroll Trend">
      {data.payroll_trend.length === 0 ? (
        <EmptyChart label="No payroll records" />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data.payroll_trend} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
            <XAxis dataKey="month" tick={AXIS_TICK} tickLine={false} axisLine={false} dy={8} />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_STYLE} />
            <Bar dataKey="total" name="Payroll ($)" fill="#4F46E5" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function RecruitmentPipelineCard({ data }: { data: AdminAnalyticsStaff }) {
  if (data.recruitment_pipeline.length === 0) return null;

  return (
    <Card title="Recruitment Pipeline">
      <div className="flex flex-wrap gap-3">
        {data.recruitment_pipeline.map((row, index) => (
          <div
            key={row.status}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-100 bg-gray-50"
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: PALETTE[index % PALETTE.length] }}
            />
            <span className="text-sm font-medium text-gray-700 capitalize">{row.status}</span>
            <span className="text-sm font-bold text-gray-900">{row.count}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

// ── Academic Tab ──────────────────────────────────────────────────────────────
function AcademicTab() {
  const { data, isLoading, isError, refetch } = useAnalyticsAcademic();
  if (isLoading) return <TabLoader />;
  if (isError || !data) return <ErrorState onRetry={retryQuery(refetch)} />;

  return <AcademicTabContent data={data} />;
}

function AcademicTabContent({ data }: { data: AdminAnalyticsAcademic }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <AcademicKpis data={data} />
      <AcademicOverviewCharts data={data} />
      <SubjectPerformanceDetailCard data={data} />
    </motion.div>
  );
}

function AcademicKpis({ data }: { data: AdminAnalyticsAcademic }) {
  const stats = data.assignment_stats;
  const completionRate =
    stats.total_assignments > 0 ? Math.round((stats.submitted / stats.total_assignments) * 100) : 0;
  const avgPassRate =
    data.pass_rates.length > 0
      ? Math.round(data.pass_rates.reduce((s, r) => s + r.pass_rate, 0) / data.pass_rates.length)
      : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <KpiCard
        label="Avg Pass Rate"
        value={`${avgPassRate}%`}
        color="emerald"
        icon={<Award className="w-5 h-5" />}
      />
      <KpiCard
        label="Assignments"
        value={stats.total_assignments}
        color="indigo"
        icon={<BookOpen className="w-5 h-5" />}
      />
      <KpiCard
        label="Completion Rate"
        value={`${completionRate}%`}
        color="cyan"
        icon={<TrendingUp className="w-5 h-5" />}
      />
      <KpiCard
        label="Overdue"
        value={stats.overdue}
        color="red"
        icon={<AlertTriangle className="w-5 h-5" />}
      />
    </div>
  );
}

function AcademicOverviewCharts({ data }: { data: AdminAnalyticsAcademic }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <PassRateBySubjectCard data={data} />
      <AcademicCoursePopularityCard data={data} />
    </div>
  );
}

function PassRateBySubjectCard({ data }: { data: AdminAnalyticsAcademic }) {
  return (
    <Card title="Pass Rate by Subject">
      {data.pass_rates.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={data.pass_rates}
            layout="vertical"
            margin={{ top: 0, right: 4, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 100]}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              dataKey="subject"
              type="category"
              tick={{ ...AXIS_TICK, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={90}
            />
            <Tooltip {...CHART_STYLE} />
            <Bar
              dataKey="pass_rate"
              name="Pass Rate (%)"
              fill="#10B981"
              radius={[0, 6, 6, 0]}
              barSize={16}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function AcademicCoursePopularityCard({ data }: { data: AdminAnalyticsAcademic }) {
  return (
    <Card title="Course Popularity">
      {data.course_popularity.length === 0 ? (
        <EmptyChart />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={data.course_popularity.slice(0, 8)}
            layout="vertical"
            margin={{ top: 0, right: 4, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" horizontal={false} />
            <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              dataKey="name"
              type="category"
              tick={{ ...AXIS_TICK, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={90}
            />
            <Tooltip {...CHART_STYLE} />
            <Bar
              dataKey="active_enrollments"
              name="Active Enrollments"
              fill="#4F46E5"
              radius={[0, 6, 6, 0]}
              barSize={16}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

function SubjectPerformanceDetailCard({ data }: { data: AdminAnalyticsAcademic }) {
  if (data.pass_rates.length === 0) return null;

  return (
    <Card title="Subject Performance Detail">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <SubjectPerformanceHeader />
          </thead>
          <tbody>
            {data.pass_rates.map((row) => (
              <SubjectPerformanceRow key={row.subject} row={row} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SubjectPerformanceHeader() {
  return (
    <tr className="border-b border-gray-100">
      {["Subject", "Total", "Passed", "Pass Rate", "Avg Score"].map((label) => (
        <th
          key={label}
          className={`py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400 ${
            label === "Subject" ? "text-start" : "text-end"
          }`}
        >
          {label}
        </th>
      ))}
    </tr>
  );
}

function SubjectPerformanceRow({ row }: { row: AdminAnalyticsAcademic["pass_rates"][number] }) {
  const rateColor =
    row.pass_rate >= 70
      ? "text-emerald-600"
      : row.pass_rate >= 50
        ? "text-amber-600"
        : "text-red-600";

  return (
    <tr className="border-b border-gray-50 hover:bg-gray-50/50">
      <td className="py-2.5 px-3 text-gray-700 font-medium">{row.subject}</td>
      <td className="py-2.5 px-3 text-end text-gray-500">{row.total}</td>
      <td className="py-2.5 px-3 text-end text-gray-500">{row.passed}</td>
      <td className="py-2.5 px-3 text-end">
        <span className={`font-bold ${rateColor}`}>{row.pass_rate}%</span>
      </td>
      <td className="py-2.5 px-3 text-end text-gray-700 font-medium">{row.avg_score}</td>
    </tr>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function TabLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
    </div>
  );
}

function EmptyChart({ label = "No data available" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-gray-300">
      <TrendingUp className="w-8 h-8 mb-2" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function Analytics() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<AnalyticsPeriod>("month");

  return (
    <div className="flex flex-col gap-6 h-full overflow-y-auto no-scrollbar">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t("analytics.title", "Analytics Dashboard")}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {t("analytics.subtitle", "Real-time insights across all school modules")}
          </p>
        </div>

        {/* Period selector */}
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200 self-start">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(p.value)}
              className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-colors ${
                period === p.value
                  ? "bg-white text-gray-900 shadow-sm border border-gray-200"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl border border-gray-200 self-start shrink-0 flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm border border-gray-200"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 min-h-0">
        {activeTab === "overview" && <OverviewTab period={period} />}
        {activeTab === "finance" && <FinanceTab period={period} />}
        {activeTab === "students" && <StudentsTab period={period} />}
        {activeTab === "staff" && <StaffTab period={period} />}
        {activeTab === "academic" && <AcademicTab />}
      </div>
    </div>
  );
}
