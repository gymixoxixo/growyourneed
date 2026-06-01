import { useQuery } from "@tanstack/react-query";
import { BarChart2, Building2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { providerGet } from "../api";
import { useProviderSubroute } from "../routing";
import { useProviderRealtime } from "../useProviderRealtime";
import {
  EmptyState,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatNumber,
} from "../ui";
import type { ProviderAnalyticsOverview } from "../../../types/provider";

const analyticsViews = ["adoption", "revenue", "schools"] as const;

export default function ProviderAnalytics() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(analyticsViews, "adoption");
  useProviderRealtime();
  const analyticsQuery = useQuery({
    queryKey: ["provider", "analytics"],
    queryFn: () =>
      providerGet<ProviderAnalyticsOverview>("/provider/analytics/overview"),
    refetchOnMount: "always",
    retry: false,
  });

  if (analyticsQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    analyticsQuery.isError ||
    analyticsQuery.isRefetchError ||
    !analyticsQuery.data
  ) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.analytics.loadError")}
        onRetry={() => void analyticsQuery.refetch()}
      />
    );
  }

  const data = analyticsQuery.data;
  const revenueMax = Math.max(
    ...data.monthlyRevenue.map((item) => item.revenue || 0),
    1,
  );

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`analytics-${activeView}`}
    >
      {activeView === "revenue" ? (
        <SectionCard
          title={t("provider.analytics.revenueVelocityTitle")}
          subtitle={t("provider.analytics.revenueVelocitySubtitle")}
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
      ) : null}

      {activeView === "adoption" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1fr]">
          <SectionCard
            title={t("provider.analytics.moduleAdoptionTitle")}
            subtitle={t("provider.analytics.moduleAdoptionSubtitle")}
          >
            {data.moduleAdoption.length === 0 ? (
              <EmptyState
                icon={BarChart2}
                title={t("provider.analytics.emptyAdoptionTitle")}
                description={t("provider.analytics.emptyAdoptionDescription")}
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
                          {t("provider.analytics.enabledTenants", {
                            count: module.enabled_count,
                          })}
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
            title={t("provider.analytics.growthSignalsTitle")}
            subtitle={t("provider.analytics.growthSignalsSubtitle")}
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
                      <span>
                        {t("provider.analytics.schoolsCount", {
                          count: item.count,
                        })}
                      </span>
                      <span>
                        {t("provider.analytics.individualsCount", {
                          count: data.monthlyIndividuals[index]?.count ?? 0,
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.analytics.engagementTitle")}
            subtitle={t("provider.analytics.engagementSubtitle")}
          >
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {[
                {
                  label: t("provider.analytics.pageViews"),
                  value: formatNumber(data.engagement.last_30_days.page_views),
                },
                {
                  label: t("provider.analytics.searches"),
                  value: formatNumber(data.engagement.last_30_days.searches),
                },
                {
                  label: t("provider.analytics.uploads"),
                  value: formatNumber(data.engagement.last_30_days.uploads),
                },
                {
                  label: t("provider.analytics.messages"),
                  value: formatNumber(data.engagement.last_30_days.messages_sent),
                },
                {
                  label: t("provider.analytics.activeUsers"),
                  value: formatNumber(data.engagement.last_30_days.active_users),
                },
                {
                  label: t("provider.analytics.activeSessions"),
                  value: formatNumber(data.engagement.last_30_days.active_sessions),
                },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                >
                  <div className="text-[11px] uppercase tracking-[0.16em] text-[var(--app-text-muted)]">
                    {metric.label}
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                    {metric.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              {data.engagement.by_role.map((role) => (
                <div
                  key={role.role}
                  className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-medium text-[var(--app-text)]">
                      {role.role}
                    </div>
                    <StatusBadge
                      status={t("provider.analytics.activeUsersBadge", {
                        count: role.users,
                      })}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-[var(--app-text-muted)]">
                    <span>
                      {t("provider.analytics.pageViewsCount", {
                        count: role.page_views,
                      })}
                    </span>
                    <span>
                      {t("provider.analytics.messagesCount", {
                        count: role.messages_sent,
                      })}
                    </span>
                    <span>
                      {t("provider.analytics.uploadsCount", {
                        count: role.uploads,
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeView === "schools" ? (
        <SectionCard
          title={t("provider.analytics.topSchoolsTitle")}
          subtitle={t("provider.analytics.topSchoolsSubtitle")}
        >
          {data.topSchools.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={t("provider.analytics.emptySchoolsTitle")}
              description={t("provider.analytics.emptySchoolsDescription")}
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
                        {t("provider.analytics.topSchoolMeta", {
                          students: formatNumber(school.student_count),
                          members: formatNumber(school.user_count),
                        })}
                      </div>
                    </div>
                    <StatusBadge status={school.plan} />
                  </div>
                  <div className="mt-3 text-sm text-[var(--app-text-muted)]">
                    {t("provider.analytics.recognizedRevenue", {
                      amount: formatCurrency(school.revenue),
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}
