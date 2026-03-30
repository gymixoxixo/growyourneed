import { useQuery } from "@tanstack/react-query";
import { BarChart2, Building2 } from "lucide-react";
import { providerGet } from "../api";
import {
  EmptyState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatNumber,
} from "../ui";

interface AnalyticsOverview {
  monthlySchools: Array<{ month: string; count: number }>;
  monthlyIndividuals: Array<{ month: string; count: number }>;
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  moduleAdoption: Array<{
    key: string;
    label: string;
    enabled_count: number;
    adoption_rate: number;
  }>;
  topSchools: Array<{
    id: string;
    name: string;
    plan: string;
    student_count: number;
    user_count: number;
    revenue: number;
  }>;
}

export default function ProviderAnalytics() {
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "analytics"],
    queryFn: () => providerGet<AnalyticsOverview>("/provider/analytics/overview"),
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  const revenueMax = Math.max(
    ...data.monthlyRevenue.map((item) => item.revenue || 0),
    1,
  );

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr,0.9fr]">
        <SectionCard
          title="Revenue Velocity"
          subtitle="Trailing monthly paid-invoice volume across the platform."
        >
          <div className="flex h-72 items-end gap-3">
            {data.monthlyRevenue.map((item) => (
              <div key={item.month} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-[1rem] bg-linear-to-t from-cyan-400 via-sky-300 to-amber-100"
                  style={{
                    height: `${Math.max((item.revenue / revenueMax) * 100, 6)}%`,
                  }}
                />
                <div className="text-center text-[11px] text-[var(--app-text-muted)]">
                  <div>{item.month.slice(5)}</div>
                  <div>{formatCurrency(item.revenue)}</div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Growth Signals"
          subtitle="New tenants and direct individuals by month."
        >
          <div className="space-y-4">
            {data.monthlySchools.map((item, index) => (
              <div
                key={item.month}
                className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-[var(--app-text)]">
                    {item.month}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[var(--app-text-muted)]">
                    <span>{formatNumber(item.count)} schools</span>
                    <span>
                      {formatNumber(data.monthlyIndividuals[index]?.count ?? 0)} individuals
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1fr]">
        <SectionCard
          title="Module Adoption"
          subtitle="Explicit module activation across school tenants."
        >
          {data.moduleAdoption.length === 0 ? (
            <EmptyState
              icon={BarChart2}
              title="No module adoption data"
              description="Module enablement will show up here once schools start toggling features."
            />
          ) : (
            <div className="space-y-3">
              {data.moduleAdoption.slice(0, 8).map((module) => (
                <div
                  key={module.key}
                  className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {module.label}
                      </div>
                      <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {formatNumber(module.enabled_count)} tenants enabled
                      </div>
                    </div>
                    <StatusBadge status={`${module.adoption_rate}%`} />
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white/6">
                    <div
                      className="h-2 rounded-full bg-amber-200"
                      style={{ width: `${Math.max(module.adoption_rate, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Top Schools"
          subtitle="Highest-earning and highest-volume school tenants."
        >
          {data.topSchools.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No schools onboarded"
              description="Top-tenant rankings will appear here once the provider portfolio starts growing."
            />
          ) : (
            <div className="space-y-3">
              {data.topSchools.map((school) => (
                <div
                  key={school.id}
                  className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {school.name}
                      </div>
                      <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {formatNumber(school.student_count)} students ·{" "}
                        {formatNumber(school.user_count)} members
                      </div>
                    </div>
                    <StatusBadge status={school.plan} />
                  </div>
                  <div className="mt-3 text-sm text-[var(--app-text-muted)]">
                    {formatCurrency(school.revenue)} recognized revenue
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
