import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Building2,
  CreditCard,
  LifeBuoy,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ExecutiveDashboard } from "./ExecutiveDashboard";
import { providerGet } from "../api";
import { useProviderSubroute } from "../routing";
import { useProviderRealtime } from "../useProviderRealtime";
import {
  EmptyState,
  InlineErrorState,
  MetricCard,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDateTime,
  formatNumber,
} from "../ui";
import {
  PROVIDER_ACTIVITY_ENTITY_FILTERS,
  isProviderActivityEntityFilter,
} from "../../../types/provider";
import type {
  ProviderActivityEntityFilter,
  ProviderActivityPage,
  ProviderAlert,
  ProviderAnalyticsOverview,
  ProviderBillingInvoiceRow,
  ProviderGrowthOverview,
  ProviderOwnerCommandCenter,
  ProviderOverviewStats,
} from "../../../types/provider";

const overviewViews = ["dashboard", "alerts", "activity"] as const;
type ProviderActivityEntityOptionValue = ProviderActivityEntityFilter | "all";

const activityEntityFilterLabels: Record<
  ProviderActivityEntityOptionValue,
  { labelKey: string; defaultValue: string }
> = {
  all: {
    labelKey: "provider.overview.allEntities",
    defaultValue: "All entities",
  },
  SCHOOL: {
    labelKey: "provider.overview.schoolEvents",
    defaultValue: "School events",
  },
  INDIVIDUAL_ACCOUNT: {
    labelKey: "provider.overview.individualEvents",
    defaultValue: "Individual events",
  },
  USER: {
    labelKey: "provider.overview.identityEvents",
    defaultValue: "Identity events",
  },
  SUPPORT_TICKET: {
    labelKey: "provider.overview.supportEvents",
    defaultValue: "Support events",
  },
  PROVIDER_BROADCAST: {
    labelKey: "provider.overview.broadcastEvents",
    defaultValue: "Broadcast events",
  },
  PROVIDER_MARKETPLACE_MODULE: {
    labelKey: "provider.overview.marketplaceEvents",
    defaultValue: "Marketplace events",
  },
  PROVIDER_SETTINGS: {
    labelKey: "provider.overview.settingsEvents",
    defaultValue: "Settings events",
  },
  TRANSPORTATION: {
    labelKey: "provider.overview.transportEvents",
    defaultValue: "Transport events",
  },
};

const activityEntityFilterOptions = ([
  "all",
  ...PROVIDER_ACTIVITY_ENTITY_FILTERS,
] as const).map((value) => ({
  value,
  ...activityEntityFilterLabels[value],
}));

interface ProviderOverviewQueryData {
  stats: ProviderOverviewStats;
  alerts: ProviderAlert[];
  activity: ProviderActivityPage;
}

interface ProviderDashboardQueryData {
  analytics: ProviderAnalyticsOverview;
  growth: ProviderGrowthOverview;
  invoices: ProviderBillingInvoiceRow[];
}

function getProviderActivityRoute(
  item: ProviderActivityPage["items"][number],
): string {
  switch (item.entity_type) {
    case "SCHOOL":
      return "/pv/schools/all";
    case "INDIVIDUAL_ACCOUNT":
      return "/pv/clients/individuals";
    case "USER":
      return "/pv/clients/identity";
    case "SUPPORT_TICKET":
      return "/pv/support/tickets";
    case "PROVIDER_BROADCAST":
      return "/pv/broadcasts/history";
    case "PROVIDER_MARKETPLACE_MODULE":
      return "/pv/marketplace/modules";
    case "PROVIDER_SETTINGS":
      return item.entity_id === "provider_theme"
        ? "/pv/settings/theme"
        : "/pv/settings/profile";
    case "TRANSPORTATION":
      return "/pv/schools/usage";
    default:
      if (item.school_name) {
        return "/pv/schools/all";
      }
      if (item.individual_account_name) {
        return "/pv/clients/individuals";
      }
      return "/pv/overview/activity";
  }
}

export default function ProviderOverview() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const activeView = useProviderSubroute(overviewViews, "dashboard");
  useProviderRealtime();
  const [activitySearch, setActivitySearch] = useState("");
  const [entityType, setEntityType] =
    useState<ProviderActivityEntityOptionValue>("all");
  const [activityPage, setActivityPage] = useState(1);

  const overviewQuery = useQuery<ProviderOverviewQueryData>({
    queryKey: [
      "provider",
      "overview",
      activeView,
      activitySearch,
      entityType,
      activityPage,
    ],
    queryFn: async (): Promise<ProviderOverviewQueryData> => {
      const [stats, alerts, activity] = await Promise.all([
        providerGet<ProviderOverviewStats>("/provider/stats"),
        providerGet<ProviderAlert[]>("/provider/alerts"),
        providerGet<ProviderActivityPage>("/provider/activity", {
          q: activeView === "activity" ? activitySearch || undefined : undefined,
          entity_type:
            activeView === "activity" && entityType !== "all"
              ? entityType
              : undefined,
          limit: activeView === "activity" ? 18 : 10,
          page: activeView === "activity" ? activityPage : 1,
        }),
      ]);
      return { stats, alerts, activity };
    },
    refetchOnMount: "always",
    retry: false,
  });

  const commandCenterQuery = useQuery<ProviderOwnerCommandCenter>({
    queryKey: ["provider", "overview", "command-center"],
    queryFn: async (): Promise<ProviderOwnerCommandCenter> => {
      const commandCenter = await providerGet<ProviderOwnerCommandCenter>(
        "/provider/command-center",
      );
      if (
        !commandCenter?.readiness ||
        !commandCenter.presence ||
        !commandCenter.operations ||
        !commandCenter.security
      ) {
        throw new Error("Provider command center response was empty.");
      }
      return commandCenter;
    },
    enabled: activeView === "dashboard",
    refetchOnMount: "always",
    retry: false,
  });

  const dashboardQuery = useQuery<ProviderDashboardQueryData>({
    queryKey: ["provider", "overview", "executive-dashboard"],
    queryFn: async (): Promise<ProviderDashboardQueryData> => {
      const [analytics, growth, invoices] = await Promise.all([
        providerGet<ProviderAnalyticsOverview>("/provider/analytics/overview"),
        providerGet<ProviderGrowthOverview>("/provider/growth/overview"),
        providerGet<ProviderBillingInvoiceRow[]>("/provider/billing/invoices", {
          limit: 12,
        }),
      ]);

      if (
        !Array.isArray(analytics?.monthlyRevenue) ||
        !Array.isArray(growth?.trends) ||
        !Array.isArray(invoices)
      ) {
        throw new Error("Provider executive dashboard response was empty.");
      }

      return { analytics, growth, invoices };
    },
    enabled: activeView === "dashboard",
    refetchOnMount: "always",
    retry: false,
  });

  const header = useMemo(() => {
    switch (activeView) {
      case "alerts":
        return {
          title: t("provider.overview.headerAlertsTitle"),
          subtitle: t("provider.overview.headerAlertsSubtitle"),
        };
      case "activity":
        return {
          title: t("provider.overview.headerActivityTitle"),
          subtitle: t("provider.overview.headerActivitySubtitle"),
        };
      default:
        return {
          title: t("provider.overview.headerDashboardTitle"),
          subtitle: t("provider.overview.headerDashboardSubtitle"),
        };
    }
  }, [activeView, t]);

  if (overviewQuery.isLoading) {
    return <PageLoader />;
  }

  if (overviewQuery.isError || overviewQuery.isRefetchError || !overviewQuery.data) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.overview.loadError")}
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  const data: ProviderOverviewQueryData = overviewQuery.data;
  const commandCenter: ProviderOwnerCommandCenter | null =
    commandCenterQuery.data ?? null;
  const dashboardData: ProviderDashboardQueryData | null =
    dashboardQuery.data ?? null;

  if (activeView === "dashboard") {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3 md:px-4 xl:h-full xl:overflow-hidden xl:px-4 xl:py-3"
        data-provider-view="overview-dashboard"
      >
        {commandCenterQuery.isLoading || dashboardQuery.isLoading ? (
          <PageLoader />
        ) : !commandCenter || !dashboardData ? (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <InlineErrorState
              title={t("provider.overview.ownerCommandUnavailableTitle", {
                defaultValue: "Owner command signals are unavailable",
              })}
              description={t(
                "provider.overview.ownerCommandUnavailableDescription",
                {
                  defaultValue:
                    "The provider dashboard is available, but executive aggregates could not be loaded.",
                },
              )}
              onRetry={() => {
                void commandCenterQuery.refetch();
                void dashboardQuery.refetch();
              }}
            />
          </div>
        ) : (
          <ExecutiveDashboard
            stats={data.stats}
            commandCenter={commandCenter}
            analytics={dashboardData.analytics}
            growth={dashboardData.growth}
            invoices={dashboardData.invoices}
            activity={data.activity}
            onNavigate={(href) => navigate(href)}
          />
        )}
      </div>
    );
  }

  const metrics = [
    {
      label: t("provider.overview.metricSchoolsLabel"),
      value: formatNumber(data.stats.totalSchools),
      meta: t("provider.overview.metricSchoolsMeta", {
        count: data.stats.activeSchools,
      }),
      icon: Building2,
      tone: "cyan" as const,
      href: "/pv/schools/all",
    },
    {
      label: t("provider.overview.metricIndividualsLabel"),
      value: formatNumber(data.stats.totalIndividuals),
      meta: t("provider.overview.metricIndividualsMeta", {
        count: data.stats.inquiriesThisMonth,
      }),
      icon: UserRound,
      tone: "gold" as const,
      href: "/pv/clients/individuals",
    },
    {
      label: t("provider.overview.metricRevenueLabel"),
      value: formatCurrency(data.stats.totalRevenue),
      meta: t("provider.overview.metricRevenueMeta", {
        amount: formatCurrency(data.stats.monthlyRevenue),
      }),
      icon: CreditCard,
      tone: "emerald" as const,
      href: "/pv/billing/revenue",
    },
    {
      label: t("provider.overview.metricSupportLabel"),
      value: formatNumber(data.stats.unresolvedTickets),
      meta: t("provider.overview.metricSupportMeta", {
        count: data.stats.overdueInvoices,
      }),
      icon: LifeBuoy,
      tone: "rose" as const,
      href: "/pv/support/tickets",
    },
  ];

  const renderActivityCards = (items: ProviderActivityPage["items"]) => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={Activity}
          title={t("provider.overview.emptyActivityTitle")}
          description={t("provider.overview.emptyActivityDescription")}
        />
      );
    }

    return (
      <div className="space-y-3">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(getProviderActivityRoute(item))}
            className="flex w-full items-start gap-3 rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4 text-start transition hover:bg-white/[0.06]"
          >
            <div className="mt-0.5 rounded-2xl bg-white/6 p-2">
              <Sparkles className="h-4 w-4 text-[var(--app-primary)]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-[var(--app-text)]">
                {item.user_name ||
                  item.user_email ||
                  t("provider.overview.systemActor")}{" "}
                <span className="text-[var(--app-text-muted)]">
                  {item.action.toLowerCase().replace(/_/g, " ")}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--app-text-muted)]">
                {item.details ||
                  [item.school_name, item.individual_account_name]
                    .filter(Boolean)
                    .join(" / ")}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {item.entity_type ? <StatusBadge status={item.entity_type} /> : null}
                <span className="text-xs text-[var(--app-text-muted)]">
                  {formatDateTime(item.created_at)}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`overview-${activeView}`}
    >
      <SectionCard title={header.title} subtitle={header.subtitle}>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          {metrics.map((metric) => (
            <MetricCard
              key={metric.label}
              label={metric.label}
              value={metric.value}
              meta={metric.meta}
              icon={metric.icon}
              tone={metric.tone}
              onClick={() => navigate(metric.href)}
            />
          ))}
        </div>
      </SectionCard>

      {activeView === "alerts" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr,0.9fr]">
          <SectionCard
            title={t("provider.overview.alertsQueueTitle")}
            subtitle={t("provider.overview.alertsQueueSubtitle")}
          >
            {data.alerts.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title={t("provider.overview.alertsEmptyTitle")}
                description={t("provider.overview.alertsEmptyDescription")}
              />
            ) : (
              <div className="space-y-3">
                {data.alerts.map((alert) => (
                  <button
                    key={alert.title}
                    type="button"
                    onClick={() => navigate(alert.href)}
                    className="w-full rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-5 text-start transition hover:bg-white/[0.06]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <StatusBadge status={alert.severity} />
                        <div className="mt-3 text-lg font-semibold text-[var(--app-text)]">
                          {alert.title}
                        </div>
                        <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                          {alert.description}
                        </p>
                      </div>
                      <div className="text-end">
                        <div className="text-3xl font-semibold text-[var(--app-text)]">
                          {formatNumber(alert.value)}
                        </div>
                        {alert.amount ? (
                          <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                            {formatCurrency(alert.amount)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={t("provider.overview.responsePlanTitle")}
            subtitle={t("provider.overview.responsePlanSubtitle")}
          >
            <div className="space-y-3">
              <ResponsePlanCard
                title={t("provider.overview.collectionsAttentionTitle")}
                description={t("provider.overview.collectionsAttentionDescription", {
                  count: data.stats.overdueInvoices,
                })}
              />
              <ResponsePlanCard
                title={t("provider.overview.supportWorkloadTitle")}
                description={t("provider.overview.supportWorkloadDescription", {
                  count: data.stats.unresolvedTickets,
                })}
              />
              <ResponsePlanCard
                title={t("provider.overview.trialPressureTitle")}
                description={t("provider.overview.trialPressureDescription", {
                  count: data.stats.trialSchools,
                })}
              />
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeView === "activity" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.35fr,0.75fr]">
          <SectionCard
            title={t("provider.overview.feedControlsTitle")}
            subtitle={t("provider.overview.feedControlsSubtitle")}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr,220px,auto]">
              <label className="relative">
                <Search className="pointer-events-none absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={activitySearch}
                  onChange={(event) => {
                    setActivitySearch(event.target.value);
                    setActivityPage(1);
                  }}
                  placeholder={t("provider.overview.searchPlaceholder")}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 py-3 pe-3 ps-10 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                />
              </label>
              <select
                value={entityType}
                onChange={(event) => {
                  setEntityType(
                    isProviderActivityEntityFilter(event.target.value)
                      ? event.target.value
                      : "all",
                  );
                  setActivityPage(1);
                }}
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
              >
                {activityEntityFilterOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.labelKey, { defaultValue: option.defaultValue })}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setActivitySearch("");
                  setEntityType("all");
                  setActivityPage(1);
                }}
                className="rounded-2xl border border-white/10 bg-white/6 px-4 py-3 text-sm text-[var(--app-text)] transition hover:bg-white/10"
              >
                {t("provider.overview.resetFilters")}
              </button>
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.overview.feedSummaryTitle")}
            subtitle={t("provider.overview.feedSummarySubtitle")}
          >
            <div className="grid grid-cols-2 gap-3">
              <SummaryValueCard
                label={t("provider.overview.visibleEvents")}
                value={formatNumber(data.activity.total)}
              />
              <SummaryValueCard
                label={t("provider.overview.currentPage")}
                value={`${formatNumber(data.activity.page)} / ${formatNumber(
                  data.activity.total_pages,
                )}`}
              />
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.overview.activityResultsTitle")}
            subtitle={t("provider.overview.activityResultsSubtitle")}
          >
            {renderActivityCards(data.activity.items)}
            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="text-sm text-[var(--app-text-muted)]">
                {t("provider.overview.showingPage", {
                  current: formatNumber(data.activity.page),
                  total: formatNumber(data.activity.total_pages),
                })}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActivityPage((current) => Math.max(current - 1, 1))}
                  disabled={data.activity.page <= 1}
                  className="rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10 disabled:opacity-50"
                >
                  {t("provider.overview.previous")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActivityPage((current) =>
                      current < data.activity.total_pages ? current + 1 : current,
                    )
                  }
                  disabled={data.activity.page >= data.activity.total_pages}
                  className="rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10 disabled:opacity-50"
                >
                  {t("provider.overview.next")}
                </button>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}

function ResponsePlanCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
      <div className="text-sm font-medium text-[var(--app-text)]">{title}</div>
      <p className="mt-2 text-sm text-[var(--app-text-muted)]">{description}</p>
    </div>
  );
}

function SummaryValueCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
      <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
        {value}
      </div>
    </div>
  );
}
