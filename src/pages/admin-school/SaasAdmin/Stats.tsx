import {
  Activity,
  AlertCircle,
  BarChart2,
  Building2,
  GraduationCap,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSaasSchools, useSaasStats } from "../../../hooks/useSaasAdmin";

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: string;
  sub?: string;
}

function StatCard({ icon: Icon, label, value, color, sub }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex items-center gap-4">
      <div
        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}
      >
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm font-medium text-gray-600">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function Stats() {
  const { t } = useTranslation();
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useSaasStats();
  const { data: schools, isLoading: schoolsLoading } = useSaasSchools();

  const isLoading = statsLoading || schoolsLoading;

  if (isLoading) {
    return (
      <div className="p-4 md:p-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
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

  if (statsError) {
    return (
      <div className="p-6 flex flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <p className="text-gray-600">
          {t("common.error_loading", "Failed to load platform stats")}
        </p>
        <button
          onClick={() => refetchStats()}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
        >
          {t("common.retry", "Retry")}
        </button>
      </div>
    );
  }

  const recentSchools = schools
    ? [...schools]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .slice(0, 5)
    : [];

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
          <BarChart2 className="w-5 h-5 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">
            {t("saas.platform_stats", "Platform Statistics")}
          </h1>
          <p className="text-xs text-gray-500">
            {t(
              "saas.platform_stats_desc",
              "Aggregate metrics across all school tenants",
            )}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={Building2}
          label={t("saas.total_schools", "Total Schools")}
          value={stats?.total_schools ?? 0}
          color="bg-indigo-100 text-indigo-600"
          sub={`${stats?.active_schools ?? 0} active`}
        />
        <StatCard
          icon={Activity}
          label={t("saas.trial_schools", "In Trial")}
          value={stats?.trial_schools ?? 0}
          color="bg-yellow-100 text-yellow-600"
          sub={`${stats?.suspended_schools ?? 0} suspended`}
        />
        <StatCard
          icon={GraduationCap}
          label={t("saas.total_students", "Total Students")}
          value={stats?.total_students ?? 0}
          color="bg-green-100 text-green-600"
        />
        <StatCard
          icon={Users}
          label={t("saas.total_staff", "Total Staff")}
          value={stats?.total_teachers ?? 0}
          color="bg-blue-100 text-blue-600"
        />
      </div>

      {/* Plan Breakdown */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h2 className="text-sm font-bold text-gray-900 mb-4">
          {t("saas.plan_breakdown", "Schools by Plan")}
        </h2>
        <div className="grid grid-cols-3 gap-4">
          {(
            [
              {
                plan: "starter",
                count: stats?.starter_schools ?? 0,
                color: "bg-gray-100",
                text: "text-gray-700",
              },
              {
                plan: "professional",
                count: stats?.professional_schools ?? 0,
                color: "bg-blue-100",
                text: "text-blue-700",
              },
              {
                plan: "enterprise",
                count: stats?.enterprise_schools ?? 0,
                color: "bg-purple-100",
                text: "text-purple-700",
              },
            ] as const
          ).map(({ plan, count, color, text }) => (
            <div key={plan} className={`${color} rounded-xl p-4 text-center`}>
              <p className={`text-3xl font-bold ${text}`}>{count}</p>
              <p className={`text-xs font-semibold capitalize mt-1 ${text}`}>
                {plan}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Schools */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50">
          <h2 className="text-sm font-bold text-gray-900">
            {t("saas.recent_schools", "Recently Added Schools")}
          </h2>
        </div>
        {recentSchools.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">
            {t("saas.no_recent_schools", "No schools registered yet")}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-start px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase">
                  {t("saas.school", "School")}
                </th>
                <th className="text-start px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase">
                  {t("saas.plan", "Plan")}
                </th>
                <th className="text-start px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase">
                  {t("saas.status", "Status")}
                </th>
                <th className="text-start px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase">
                  {t("saas.students", "Students")}
                </th>
                <th className="text-start px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase">
                  {t("saas.created", "Created")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {recentSchools.map((school) => (
                <tr
                  key={school.id}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-5 py-3">
                    <p className="font-medium text-gray-900">{school.name}</p>
                    <p className="text-xs text-gray-400">
                      {school.admin_email}
                    </p>
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-xs font-semibold capitalize text-gray-600">
                      {school.plan}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
                        school.status === "active"
                          ? "bg-green-100 text-green-700"
                          : school.status === "trial"
                            ? "bg-yellow-100 text-yellow-700"
                            : school.status === "suspended"
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-200 text-gray-500"
                      }`}
                    >
                      {school.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-600">
                    {school.student_count}
                    <span className="text-gray-400">
                      /{school.max_students}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-500">
                    {new Date(school.created_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
