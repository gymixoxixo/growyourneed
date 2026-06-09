import type { TFunction } from "i18next";
import type { LucideIcon } from "lucide-react";
import { Activity, AlertCircle, BarChart2, Building2, GraduationCap, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  type SaasStats,
  type School,
  useSaasSchools,
  useSaasStats,
} from "../../../hooks/useSaasAdmin";

interface StatCardConfig {
  icon: LucideIcon;
  label: string;
  value: number | string;
  color: string;
  sub?: string;
}

interface PlanBreakdownItem {
  plan: School["plan"];
  count: number;
  color: string;
  text: string;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getRecentSchools(schools: School[] | undefined) {
  return schools
    ? [...schools]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 5)
    : [];
}

function getStatCards(t: TFunction, stats: SaasStats | undefined): StatCardConfig[] {
  return [
    {
      icon: Building2,
      label: t("saas.total_schools", "Total Schools"),
      value: stats?.total_schools ?? 0,
      color: "bg-indigo-100 text-indigo-600",
      sub: `${stats?.active_schools ?? 0} active`,
    },
    {
      icon: Activity,
      label: t("saas.trial_schools", "In Trial"),
      value: stats?.trial_schools ?? 0,
      color: "bg-yellow-100 text-yellow-600",
      sub: `${stats?.suspended_schools ?? 0} suspended`,
    },
    {
      icon: GraduationCap,
      label: t("saas.total_students", "Total Students"),
      value: stats?.total_students ?? 0,
      color: "bg-green-100 text-green-600",
    },
    {
      icon: Users,
      label: t("saas.total_staff", "Total Staff"),
      value: stats?.total_teachers ?? 0,
      color: "bg-blue-100 text-blue-600",
    },
  ];
}

function getPlanBreakdown(stats: SaasStats | undefined): PlanBreakdownItem[] {
  return [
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
  ];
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

  if (statsLoading || schoolsLoading) {
    return <StatsLoading />;
  }
  if (statsError) {
    return <StatsError t={t} onRetry={refetchStats} />;
  }
  return (
    <StatsContent
      t={t}
      cards={getStatCards(t, stats)}
      plans={getPlanBreakdown(stats)}
      recentSchools={getRecentSchools(schools)}
    />
  );
}

function StatsLoading() {
  return (
    <div className="p-4 md:p-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
      <div className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
    </div>
  );
}

function StatsError({ t, onRetry }: { t: TFunction; onRetry: () => void }) {
  return (
    <div className="p-6 flex flex-col items-center justify-center gap-4 text-center">
      <AlertCircle className="w-12 h-12 text-red-400" />
      <p className="text-gray-600">{t("common.error_loading", "Failed to load platform stats")}</p>
      <button
        type="button"
        onClick={onRetry}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
      >
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function StatsContent({
  t,
  cards,
  plans,
  recentSchools,
}: {
  t: TFunction;
  cards: StatCardConfig[];
  plans: PlanBreakdownItem[];
  recentSchools: School[];
}) {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <StatsHeader t={t} />
      <StatsCardGrid cards={cards} />
      <PlanBreakdown t={t} plans={plans} />
      <RecentSchoolsTable t={t} schools={recentSchools} />
    </div>
  );
}

function StatsHeader({ t }: { t: TFunction }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
        <BarChart2 className="w-5 h-5 text-indigo-600" />
      </div>
      <div>
        <h1 className="text-lg font-bold text-gray-900">
          {t("saas.platform_stats", "Platform Statistics")}
        </h1>
        <p className="text-xs text-gray-500">
          {t("saas.platform_stats_desc", "Aggregate metrics across all school tenants")}
        </p>
      </div>
    </div>
  );
}

function StatsCardGrid({ cards }: { cards: StatCardConfig[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((card) => (
        <StatCard key={card.label} card={card} />
      ))}
    </div>
  );
}

function StatCard({ card }: { card: StatCardConfig }) {
  const Icon = card.icon;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex items-center gap-4">
      <div
        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}
      >
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{card.value}</p>
        <p className="text-sm font-medium text-gray-600">{card.label}</p>
        {card.sub && <p className="text-xs text-gray-400 mt-0.5">{card.sub}</p>}
      </div>
    </div>
  );
}

function PlanBreakdown({ t, plans }: { t: TFunction; plans: PlanBreakdownItem[] }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <h2 className="text-sm font-bold text-gray-900 mb-4">
        {t("saas.plan_breakdown", "Schools by Plan")}
      </h2>
      <div className="grid grid-cols-3 gap-4">
        {plans.map((plan) => (
          <div key={plan.plan} className={`${plan.color} rounded-xl p-4 text-center`}>
            <p className={`text-3xl font-bold ${plan.text}`}>{plan.count}</p>
            <p className={`text-xs font-semibold capitalize mt-1 ${plan.text}`}>{plan.plan}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecentSchoolsTable({ t, schools }: { t: TFunction; schools: School[] }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-50">
        <h2 className="text-sm font-bold text-gray-900">
          {t("saas.recent_schools", "Recently Added Schools")}
        </h2>
      </div>
      {schools.length === 0 ? (
        <RecentSchoolsEmpty t={t} />
      ) : (
        <RecentSchoolsRows t={t} schools={schools} />
      )}
    </div>
  );
}

function RecentSchoolsEmpty({ t }: { t: TFunction }) {
  return (
    <div className="p-8 text-center text-sm text-gray-400">
      {t("saas.no_recent_schools", "No schools registered yet")}
    </div>
  );
}

function RecentSchoolsRows({ t, schools }: { t: TFunction; schools: School[] }) {
  const columns = ["school", "plan", "status", "students", "created"] as const;
  return (
    <table className="w-full text-sm">
      <thead className="bg-gray-50">
        <tr>
          {columns.map((column) => (
            <th
              key={column}
              className="text-start px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase"
            >
              {t(`saas.${column}`, column)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-50">
        {schools.map((school) => (
          <RecentSchoolRow key={school.id} school={school} />
        ))}
      </tbody>
    </table>
  );
}

function RecentSchoolRow({ school }: { school: School }) {
  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-5 py-3">
        <p className="font-medium text-gray-900">{school.name}</p>
        <p className="text-xs text-gray-400">{school.admin_email}</p>
      </td>
      <td className="px-5 py-3">
        <span className="text-xs font-semibold capitalize text-gray-600">{school.plan}</span>
      </td>
      <td className="px-5 py-3">
        <SchoolStatusBadge status={school.status} />
      </td>
      <td className="px-5 py-3 text-xs text-gray-600">
        {school.student_count}
        <span className="text-gray-400">/{school.max_students}</span>
      </td>
      <td className="px-5 py-3 text-xs text-gray-500">{formatDate(school.created_at)}</td>
    </tr>
  );
}

function SchoolStatusBadge({ status }: { status: School["status"] }) {
  const className =
    status === "active"
      ? "bg-green-100 text-green-700"
      : status === "trial"
        ? "bg-yellow-100 text-yellow-700"
        : status === "suspended"
          ? "bg-red-100 text-red-700"
          : "bg-gray-200 text-gray-500";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${className}`}
    >
      {status}
    </span>
  );
}
