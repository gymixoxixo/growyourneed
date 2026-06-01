import {
  Activity,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  FileText,
  Globe2,
  Landmark,
  LifeBuoy,
  LineChart,
  ReceiptText,
  School,
  ServerCog,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";
import type { ElementType, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type {
  ProviderActivityPage,
  ProviderAnalyticsOverview,
  ProviderBillingInvoiceRow,
  ProviderGrowthOverview,
  ProviderOwnerActionItem,
  ProviderOwnerCommandCenter,
  ProviderOverviewStats,
} from "../../../types/provider";
import { StatusBadge, formatCurrency, formatDateTime, formatNumber } from "../ui";

type DashboardTone =
  | "blue"
  | "cyan"
  | "emerald"
  | "violet"
  | "rose"
  | "amber"
  | "slate";

interface ExecutiveDashboardProps {
  stats: ProviderOverviewStats;
  commandCenter: ProviderOwnerCommandCenter;
  analytics: ProviderAnalyticsOverview;
  growth: ProviderGrowthOverview;
  invoices: ProviderBillingInvoiceRow[];
  activity: ProviderActivityPage;
  onNavigate: (href: string) => void;
}

interface KpiConfig {
  label: string;
  value: string;
  meta: string;
  icon: ElementType;
  tone: DashboardTone;
  href: string;
  trendValue: number;
  sparkline: number[];
}

const toneClasses: Record<DashboardTone, string> = {
  blue: "text-blue-600 bg-blue-500/10",
  cyan: "text-cyan-600 bg-cyan-500/10",
  emerald: "text-emerald-600 bg-emerald-500/10",
  violet: "text-violet-600 bg-violet-500/10",
  rose: "text-rose-600 bg-rose-500/10",
  amber: "text-amber-600 bg-amber-500/10",
  slate: "text-slate-600 bg-slate-500/10",
};

const lineColors: Record<DashboardTone, string> = {
  blue: "#2563eb",
  cyan: "#0891b2",
  emerald: "#10b981",
  violet: "#8b5cf6",
  rose: "#f43f5e",
  amber: "#f59e0b",
  slate: "#64748b",
};

export function ExecutiveDashboard({
  stats,
  commandCenter,
  analytics,
  growth,
  invoices,
  activity,
  onNavigate,
}: ExecutiveDashboardProps) {
  const { t } = useTranslation();
  const revenueSeries = analytics.monthlyRevenue.map((item) =>
    Number(item.revenue ?? 0),
  );
  const latestRevenue =
    revenueSeries[revenueSeries.length - 1] ?? commandCenter.revenue.this_month;
  const previousRevenue = revenueSeries[revenueSeries.length - 2] ?? 0;
  const revenueChange = percentChange(latestRevenue, previousRevenue);
  const activeAccounts =
    commandCenter.portfolio.active_schools +
    commandCenter.portfolio.active_individuals;
  const totalAccounts = Math.max(
    commandCenter.portfolio.total_schools +
      commandCenter.portfolio.total_individuals,
    1,
  );
  const subscriptionHealth = Math.round((activeAccounts / totalAccounts) * 100);
  const successfulLogins = commandCenter.security.logins_24h;
  const failedLogins = commandCenter.security.failed_logins_24h;
  const loginHealth =
    successfulLogins + failedLogins > 0
      ? Math.round((successfulLogins / (successfulLogins + failedLogins)) * 100)
      : 100;
  const invoiceSparkline = invoices
    .slice(0, 8)
    .map((invoice) => Number(invoice.amount_due ?? 0))
    .reverse();

  const kpiCards: KpiConfig[] = [
    {
      label: t("provider.overview.exec.totalRevenue", {
        defaultValue: "Total Revenue",
      }),
      value: formatCurrency(commandCenter.revenue.lifetime),
      meta: t("provider.overview.exec.revenueMeta", {
        defaultValue: "{{change}} vs last month",
        change: formatPercent(revenueChange),
      }),
      icon: CircleDollarSign,
      tone: "blue",
      href: "/pv/billing/revenue",
      trendValue: revenueChange,
      sparkline: revenueSeries,
    },
    {
      label: t("provider.overview.exec.totalSchools", {
        defaultValue: "Total Schools",
      }),
      value: formatNumber(commandCenter.portfolio.total_schools),
      meta: t("provider.overview.exec.schoolMeta", {
        defaultValue: "{{active}} active / {{trials}} trials",
        active: formatNumber(commandCenter.portfolio.active_schools),
        trials: formatNumber(commandCenter.portfolio.trial_schools),
      }),
      icon: School,
      tone: "violet",
      href: "/pv/schools/all",
      trendValue: stats.newSchoolsThisMonth,
      sparkline: analytics.monthlySchools.map((item) => item.count),
    },
    {
      label: t("provider.overview.exec.activeUsers", {
        defaultValue: "Active Users",
      }),
      value: formatNumber(commandCenter.portfolio.total_users),
      meta: t("provider.overview.exec.userMeta", {
        defaultValue: "{{sessions}} active sessions",
        sessions: formatNumber(commandCenter.security.active_sessions),
      }),
      icon: Users,
      tone: "emerald",
      href: "/pv/clients/directory",
      trendValue: commandCenter.security.active_sessions,
      sparkline: [
        commandCenter.security.expired_sessions,
        commandCenter.security.revoked_sessions,
        commandCenter.security.active_sessions,
      ],
    },
    {
      label: t("provider.overview.exec.subscriptionHealth", {
        defaultValue: "Subscription Health",
      }),
      value: `${formatNumber(subscriptionHealth)}%`,
      meta: t("provider.overview.exec.subscriptionMeta", {
        defaultValue: "{{overdue}} overdue / {{trials}} trials",
        overdue: formatNumber(commandCenter.revenue.overdue_count),
        trials: formatNumber(commandCenter.portfolio.trial_schools),
      }),
      icon: CreditCard,
      tone: commandCenter.revenue.overdue_count > 0 ? "amber" : "emerald",
      href: "/pv/billing/invoices",
      trendValue: subscriptionHealth,
      sparkline: [
        commandCenter.revenue.overdue_count,
        commandCenter.portfolio.trial_schools,
        activeAccounts,
      ],
    },
    {
      label: t("provider.overview.exec.monthlyRevenue", {
        defaultValue: "Monthly Revenue",
      }),
      value: formatCurrency(commandCenter.revenue.this_month),
      meta: t("provider.overview.exec.monthlyMeta", {
        defaultValue: "{{pending}} pending",
        pending: formatCurrency(commandCenter.revenue.pending),
      }),
      icon: LineChart,
      tone: "amber",
      href: "/pv/analytics/revenue",
      trendValue: revenueChange,
      sparkline:
        revenueSeries.length > 0
          ? revenueSeries
          : [0, commandCenter.revenue.this_month],
    },
  ];

  const paidInvoices = invoices.filter(
    (invoice) => invoice.status.toLowerCase() === "paid",
  );
  const openInvoices = invoices.filter(
    (invoice) => invoice.status.toLowerCase() !== "paid",
  );
  const ownerInsights = buildOwnerInsights(commandCenter.action_items, t);

  return (
    <div className="grid min-h-[1120px] grid-cols-1 gap-3 pb-3 xl:h-full xl:min-h-0 xl:grid-cols-12 xl:grid-rows-[92px_minmax(0,1.05fr)_minmax(0,1.22fr)_minmax(0,1.08fr)] xl:overflow-hidden xl:pb-0 2xl:grid-rows-[96px_minmax(0,1.1fr)_minmax(0,1.24fr)_minmax(0,1.12fr)]">
      <div className="grid min-h-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:col-span-12 xl:grid-cols-5">
        {kpiCards.map((card) => (
          <KpiCard
            key={card.label}
            config={card}
            onClick={() => onNavigate(card.href)}
          />
        ))}
      </div>

      <RevenueAnalyticsCard
        title={t("provider.overview.exec.revenueAnalytics", {
          defaultValue: "Revenue Analytics",
        })}
        monthlyRevenue={analytics.monthlyRevenue}
        revenueChange={revenueChange}
        forecast={commandCenter.revenue.this_month + commandCenter.revenue.pending}
        onNavigate={() => onNavigate("/pv/analytics/revenue")}
      />

      <LiveActivityCard
        items={activity.items.slice(0, 5)}
        onNavigate={() => onNavigate("/pv/overview/activity")}
      />

      <GlobalPresenceCard
        commandCenter={commandCenter}
        onNavigate={() => onNavigate("/pv/analytics/schools")}
      />

      <InsightsCard
        insights={ownerInsights}
        onNavigate={(href) => onNavigate(href)}
      />

      <FinancialOverviewCard
        commandCenter={commandCenter}
        onNavigate={() => onNavigate("/pv/billing/revenue")}
      />

      <SupportOverviewCard
        commandCenter={commandCenter}
        onNavigate={() => onNavigate("/pv/support/tickets")}
      />

      <SystemHealthCard
        commandCenter={commandCenter}
        loginHealth={loginHealth}
        onNavigate={() => onNavigate("/pv/settings/integrations")}
      />

      <GrowthFunnelCard
        growth={growth}
        onNavigate={() => onNavigate("/pv/growth/funnel")}
      />

      <PaymentQueueCard
        invoices={openInvoices}
        onNavigate={() => onNavigate("/pv/billing/invoices")}
      />

      <TopSchoolsCard
        schools={commandCenter.top_schools.slice(0, 3)}
        onNavigate={() => onNavigate("/pv/analytics/schools")}
      />

      <RecentTransactionsCard
        invoices={(paidInvoices.length > 0 ? paidInvoices : invoices).slice(0, 4)}
        sparkline={invoiceSparkline}
        onNavigate={() => onNavigate("/pv/billing/invoices")}
      />
    </div>
  );
}

function KpiCard({
  config,
  onClick,
}: {
  config: KpiConfig;
  onClick: () => void;
}) {
  const TrendIcon = config.trendValue >= 0 ? TrendingUp : TrendingDown;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-0 flex-col overflow-hidden rounded-[20px] border border-slate-200/80 bg-white/95 p-3 text-start shadow-[0_12px_30px_rgba(15,23,42,0.07)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(15,23,42,0.1)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`rounded-full p-1.5 ${toneClasses[config.tone]}`}>
              <config.icon className="h-3.5 w-3.5" />
            </span>
            <span className="truncate text-[11px] font-semibold text-slate-600">
              {config.label}
            </span>
          </div>
          <div className="mt-2 truncate text-xl font-bold text-slate-950 2xl:text-2xl">
            {config.value}
          </div>
        </div>
      </div>
      <div className="mt-auto flex min-h-0 items-end justify-between gap-2 pt-1">
        <div className="min-w-0">
          <div
            className={`flex items-center gap-1 text-[11px] font-semibold ${
              config.trendValue >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            <TrendIcon className="h-3 w-3" />
            <span className="truncate">{config.meta}</span>
          </div>
        </div>
        <MiniSparkline
          values={config.sparkline}
          stroke={lineColors[config.tone]}
          className="h-8 w-20 shrink-0"
        />
      </div>
    </button>
  );
}

function DashboardCard({
  title,
  icon: Icon,
  action,
  children,
  className = "",
  bodyClassName = "",
}: {
  title: string;
  icon?: ElementType;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden rounded-[20px] border border-slate-200/80 bg-white/95 p-3 shadow-[0_12px_30px_rgba(15,23,42,0.07)] ${className}`}
    >
      <div className="mb-2 flex shrink-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {Icon ? (
            <span className="rounded-full bg-blue-500/10 p-1.5 text-blue-600">
              <Icon className="h-3.5 w-3.5" />
            </span>
          ) : null}
          <h2 className="truncate text-[12px] font-bold text-slate-800">
            {title}
          </h2>
        </div>
        {action}
      </div>
      <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

function RevenueAnalyticsCard({
  title,
  monthlyRevenue,
  revenueChange,
  forecast,
  onNavigate,
}: {
  title: string;
  monthlyRevenue: ProviderAnalyticsOverview["monthlyRevenue"];
  revenueChange: number;
  forecast: number;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const values = monthlyRevenue.map((item) => item.revenue);
  const latestRevenue = values[values.length - 1] ?? 0;

  return (
    <DashboardCard
      title={title}
      icon={LineChart}
      className="xl:col-span-5"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200"
        >
          {t("provider.overview.exec.thisMonth", { defaultValue: "This Month" })}
        </button>
      }
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-end justify-between gap-3">
          <div>
            <div className="text-xl font-bold text-slate-950">
              {formatCurrency(latestRevenue)}
            </div>
            <div
              className={`mt-1 flex items-center gap-1 text-[11px] font-semibold ${
                revenueChange >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {revenueChange >= 0 ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {formatPercent(revenueChange)}
            </div>
          </div>
          <div className="rounded-2xl bg-violet-50 px-3 py-2 text-end">
            <div className="text-[10px] font-semibold text-violet-500">
              {t("provider.overview.exec.forecast", {
                defaultValue: "Forecast",
              })}
            </div>
            <div className="text-xs font-bold text-violet-700">
              {formatCurrency(forecast)}
            </div>
          </div>
        </div>
        <LineChartSvg
          values={values}
          labels={monthlyRevenue.map((item) => item.month.slice(5))}
          className="mt-2 min-h-0 flex-1"
        />
      </div>
    </DashboardCard>
  );
}

function LiveActivityCard({
  items,
  onNavigate,
}: {
  items: ProviderActivityPage["items"];
  onNavigate: () => void;
}) {
  const { t } = useTranslation();

  return (
    <DashboardCard
      title={t("provider.overview.exec.liveActivity", {
        defaultValue: "Live Platform Activity",
      })}
      icon={Activity}
      className="xl:col-span-3"
      action={
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-600">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {t("provider.overview.exec.live", { defaultValue: "Live" })}
        </span>
      }
    >
      <div className="space-y-2 overflow-hidden">
        {items.length > 0 ? (
          items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={onNavigate}
              className="flex w-full min-w-0 items-center gap-2 text-start"
            >
              <span
                className={`shrink-0 rounded-full p-1.5 ${
                  index % 3 === 0
                    ? "bg-violet-100 text-violet-600"
                    : index % 3 === 1
                      ? "bg-emerald-100 text-emerald-600"
                      : "bg-amber-100 text-amber-600"
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-slate-800">
                  {item.school_name ||
                    item.individual_account_name ||
                    item.user_name ||
                    item.entity_type ||
                    t("provider.overview.systemActor")}
                </span>
                <span className="block truncate text-[10px] text-slate-500">
                  {item.action.toLowerCase().replace(/_/g, " ")}
                </span>
              </span>
              <span className="shrink-0 text-[10px] text-slate-400">
                {formatDateTime(item.created_at)}
              </span>
            </button>
          ))
        ) : (
          <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
            {t("provider.overview.emptyActivityTitle")}
          </div>
        )}
      </div>
    </DashboardCard>
  );
}

function GlobalPresenceCard({
  commandCenter,
  onNavigate,
}: {
  commandCenter: ProviderOwnerCommandCenter;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const countries = commandCenter.presence.countries;
  const maxCount = Math.max(
    ...countries.map((country) => country.total_accounts),
    1,
  );

  return (
    <DashboardCard
      title={t("provider.overview.exec.globalPresence", {
        defaultValue: "Global Presence",
      })}
      icon={Globe2}
      className="xl:col-span-4"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.viewMap", { defaultValue: "View" })}
        </button>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-[1fr,0.78fr] gap-3">
        <div className="relative min-h-0 overflow-hidden rounded-2xl bg-linear-to-br from-blue-50 via-slate-50 to-rose-50">
          <div className="absolute inset-3 rounded-[35%] border border-blue-100/80" />
          <div className="absolute inset-x-8 top-8 h-16 rounded-[50%] bg-blue-100/70" />
          <div className="absolute inset-x-12 bottom-7 h-14 rounded-[45%] bg-amber-100/80" />
          {countries.slice(0, 5).map((country, index) => (
            <div
              key={country.country}
              className="absolute flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[10px] font-bold text-blue-700 shadow-[0_8px_18px_rgba(37,99,235,0.16)]"
              style={{
                left: `${[17, 58, 38, 74, 25][index] ?? 50}%`,
                top: `${[30, 24, 58, 66, 70][index] ?? 50}%`,
              }}
              title={country.country}
            >
              {formatNumber(country.total_accounts)}
            </div>
          ))}
        </div>
        <div className="flex min-h-0 flex-col">
          <div className="grid grid-cols-2 gap-2">
            <SmallStat
              label={t("provider.overview.exec.countries", {
                defaultValue: "Countries",
              })}
              value={formatNumber(commandCenter.presence.total_countries)}
            />
            <SmallStat
              label={t("provider.overview.exec.topCountry", {
                defaultValue: "Top Country",
              })}
              value={commandCenter.presence.top_country || "-"}
            />
          </div>
          <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-hidden">
            {countries.slice(0, 4).map((country) => (
              <ProgressRow
                key={country.country}
                label={country.country}
                value={formatNumber(country.total_accounts)}
                percent={(country.total_accounts / maxCount) * 100}
                color="bg-blue-500"
              />
            ))}
          </div>
        </div>
      </div>
    </DashboardCard>
  );
}

function InsightsCard({
  insights,
  onNavigate,
}: {
  insights: Array<{
    title: string;
    value: string;
    href: string;
    tone: ProviderOwnerActionItem["tone"];
  }>;
  onNavigate: (href: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <DashboardCard
      title={t("provider.overview.exec.ownerInsights", {
        defaultValue: "Owner Insights",
      })}
      icon={Sparkles}
      className="xl:col-span-3"
      action={
        <span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-600">
          {t("provider.overview.exec.smart", { defaultValue: "Smart" })}
        </span>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-2 gap-2">
        {insights.slice(0, 4).map((insight) => (
          <button
            key={insight.title}
            type="button"
            onClick={() => onNavigate(insight.href)}
            className={`min-h-0 rounded-2xl p-2 text-start ${
              insight.tone === "danger"
                ? "bg-rose-50 text-rose-700"
                : insight.tone === "warning"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <div className="truncate text-[11px] font-bold">{insight.value}</div>
            <div className="mt-1 max-h-8 overflow-hidden text-[10px] text-slate-600">
              {insight.title}
            </div>
          </button>
        ))}
      </div>
    </DashboardCard>
  );
}

function FinancialOverviewCard({
  commandCenter,
  onNavigate,
}: {
  commandCenter: ProviderOwnerCommandCenter;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const rows = [
    {
      label: t("provider.overview.exec.grossRevenue", {
        defaultValue: "Gross Revenue",
      }),
      value: formatCurrency(commandCenter.revenue.lifetime),
      color: "bg-emerald-500",
    },
    {
      label: t("provider.overview.exec.thisMonthRevenue", {
        defaultValue: "This Month",
      }),
      value: formatCurrency(commandCenter.revenue.this_month),
      color: "bg-blue-500",
    },
    {
      label: t("provider.overview.exec.schoolRevenue", {
        defaultValue: "School Revenue",
      }),
      value: formatCurrency(commandCenter.revenue.school_revenue),
      color: "bg-violet-500",
    },
    {
      label: t("provider.overview.exec.directRevenue", {
        defaultValue: "Direct Revenue",
      }),
      value: formatCurrency(commandCenter.revenue.individual_revenue),
      color: "bg-amber-500",
    },
    {
      label: t("provider.overview.exec.outstandingInvoices", {
        defaultValue: "Outstanding Invoices",
      }),
      value: formatCurrency(commandCenter.revenue.pending),
      color: "bg-rose-500",
    },
  ];

  return (
    <DashboardCard
      title={t("provider.overview.exec.financialOverview", {
        defaultValue: "Financial Overview",
      })}
      icon={Landmark}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.details", { defaultValue: "Details" })}
        </button>
      }
    >
      <div className="space-y-1.5 overflow-hidden">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${row.color}`} />
              <span className="truncate text-[11px] font-medium text-slate-600">
                {row.label}
              </span>
            </div>
            <span className="shrink-0 text-[11px] font-bold text-slate-900">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}

function SupportOverviewCard({
  commandCenter,
  onNavigate,
}: {
  commandCenter: ProviderOwnerCommandCenter;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const totalSupport = Math.max(
    commandCenter.support.open + commandCenter.support.in_progress,
    1,
  );

  return (
    <DashboardCard
      title={t("provider.overview.exec.supportOverview", {
        defaultValue: "Support Overview",
      })}
      icon={LifeBuoy}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.viewAll", { defaultValue: "View all" })}
        </button>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-[0.9fr,1fr] items-center gap-3">
        <DonutGauge
          value={Math.round(
            ((totalSupport - commandCenter.support.sla_breached) /
              totalSupport) *
              100,
          )}
          label={t("provider.overview.exec.sla", { defaultValue: "SLA" })}
          tone="amber"
        />
        <div className="space-y-1.5">
          <SmallStat
            label={t("provider.overview.exec.openTickets", {
              defaultValue: "Open Tickets",
            })}
            value={formatNumber(commandCenter.support.open)}
          />
          <ProgressRow
            label={t("provider.overview.exec.slaBreached", {
              defaultValue: "SLA Breached",
            })}
            value={formatNumber(commandCenter.support.sla_breached)}
            percent={(commandCenter.support.sla_breached / totalSupport) * 100}
            color="bg-rose-500"
          />
          <ProgressRow
            label={t("provider.overview.exec.unassigned", {
              defaultValue: "Unassigned",
            })}
            value={formatNumber(commandCenter.support.unassigned)}
            percent={(commandCenter.support.unassigned / totalSupport) * 100}
            color="bg-amber-500"
          />
        </div>
      </div>
    </DashboardCard>
  );
}

function SystemHealthCard({
  commandCenter,
  loginHealth,
  onNavigate,
}: {
  commandCenter: ProviderOwnerCommandCenter;
  loginHealth: number;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const integrationHealth =
    commandCenter.readiness.configured_integrations > 0
      ? Math.round(
          (commandCenter.readiness.healthy_integrations /
            commandCenter.readiness.configured_integrations) *
            100,
        )
      : 0;
  const readinessScore =
    commandCenter.readiness.status === "ready"
      ? 100
      : clampPercent(
          100 -
            commandCenter.readiness.blockers * 30 -
            commandCenter.readiness.warnings * 8,
        );

  const rows = [
    {
      label: t("provider.overview.exec.runtime", { defaultValue: "Runtime" }),
      value: readinessScore,
    },
    {
      label: t("provider.overview.exec.integrations", {
        defaultValue: "Integrations",
      }),
      value: integrationHealth,
    },
    {
      label: t("provider.overview.exec.webhooks", { defaultValue: "Webhooks" }),
      value: commandCenter.readiness.webhook_success_rate,
    },
    {
      label: t("provider.overview.exec.auth", { defaultValue: "Auth" }),
      value: loginHealth,
    },
    {
      label: t("provider.overview.exec.transportGps", {
        defaultValue: "Transport GPS",
      }),
      value: commandCenter.operations.transport_live_coverage_rate,
    },
  ];

  return (
    <DashboardCard
      title={t("provider.overview.exec.systemHealth", {
        defaultValue: "System Health",
      })}
      icon={ServerCog}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-emerald-600"
        >
          {commandCenter.readiness.status === "ready"
            ? t("provider.overview.exec.operational", {
                defaultValue: "Operational",
              })
            : t("provider.overview.exec.degraded", {
                defaultValue: "Degraded",
              })}
        </button>
      }
    >
      <div className="space-y-1 overflow-hidden">
        {rows.map((row) => (
          <ProgressRow
            key={row.label}
            label={row.label}
            value={`${formatNumber(row.value)}%`}
            percent={row.value}
            color={row.value >= 90 ? "bg-emerald-500" : "bg-amber-500"}
          />
        ))}
      </div>
    </DashboardCard>
  );
}

function GrowthFunnelCard({
  growth,
  onNavigate,
}: {
  growth: ProviderGrowthOverview;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const funnel = growth.funnel;
  const conversion =
    funnel.inquiries > 0
      ? Math.round((funnel.schoolsCreated / funnel.inquiries) * 100)
      : 0;
  const steps = [
    {
      label: t("provider.overview.exec.visitors", { defaultValue: "Inquiries" }),
      value: funnel.inquiries,
      icon: UserRound,
    },
    {
      label: t("provider.overview.exec.trials", { defaultValue: "Applications" }),
      value: funnel.applications,
      icon: Sparkles,
    },
    {
      label: t("provider.overview.exec.paidSchools", {
        defaultValue: "Accepted",
      }),
      value: funnel.acceptedApplications,
      icon: CheckCircle2,
    },
    {
      label: t("provider.overview.exec.conversion", {
        defaultValue: "Conversion",
      }),
      value: conversion,
      icon: CalendarDays,
      suffix: "%",
    },
  ];

  return (
    <DashboardCard
      title={t("provider.overview.exec.growthFunnel", {
        defaultValue: "Growth Funnel",
      })}
      icon={TrendingUp}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.open", { defaultValue: "Open" })}
        </button>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-4 gap-2">
        {steps.map((step) => (
          <div key={step.label} className="flex min-w-0 flex-col items-center justify-center gap-1">
            <span className="rounded-full bg-violet-50 p-2 text-violet-600">
              <step.icon className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm font-bold text-slate-950">
              {formatNumber(step.value)}
              {step.suffix ?? ""}
            </span>
            <span className="max-w-full truncate text-[10px] text-slate-500">
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}

function PaymentQueueCard({
  invoices,
  onNavigate,
}: {
  invoices: ProviderBillingInvoiceRow[];
  onNavigate: () => void;
}) {
  const { t } = useTranslation();

  return (
    <DashboardCard
      title={t("provider.overview.exec.upcomingPayments", {
        defaultValue: "Upcoming Payments",
      })}
      icon={ReceiptText}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.viewAll", { defaultValue: "View all" })}
        </button>
      }
    >
      <CompactInvoiceList invoices={invoices.slice(0, 3)} emptyLabel={t("provider.overview.exec.noOpenInvoices", { defaultValue: "No open payment items" })} />
    </DashboardCard>
  );
}

function TopSchoolsCard({
  schools,
  onNavigate,
}: {
  schools: ProviderOwnerCommandCenter["top_schools"];
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const maxStudents = Math.max(...schools.map((school) => school.student_count), 1);

  return (
    <DashboardCard
      title={t("provider.overview.exec.topSchools", {
        defaultValue: "Top Schools by Engagement",
      })}
      icon={Building2}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.viewAll", { defaultValue: "View all" })}
        </button>
      }
    >
      <div className="space-y-1.5 overflow-hidden">
        {schools.length > 0 ? (
          schools.map((school) => (
            <ProgressRow
              key={school.id}
              label={school.name}
              value={formatNumber(school.student_count)}
              percent={(school.student_count / maxStudents) * 100}
              color="bg-emerald-500"
            />
          ))
        ) : (
          <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
            {t("provider.overview.ownerNoTopSchools", {
              defaultValue:
                "Top school signals will appear after tenants generate usage or revenue.",
            })}
          </div>
        )}
      </div>
    </DashboardCard>
  );
}

function RecentTransactionsCard({
  invoices,
  sparkline,
  onNavigate,
}: {
  invoices: ProviderBillingInvoiceRow[];
  sparkline: number[];
  onNavigate: () => void;
}) {
  const { t } = useTranslation();

  return (
    <DashboardCard
      title={t("provider.overview.exec.recentTransactions", {
        defaultValue: "Recent Transactions",
      })}
      icon={FileText}
      className="xl:col-span-3"
      action={
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] font-semibold text-blue-600"
        >
          {t("provider.overview.exec.viewAll", { defaultValue: "View all" })}
        </button>
      }
    >
      <div className="grid h-full min-h-0 grid-cols-[1fr,72px] gap-2">
        <CompactInvoiceList invoices={invoices.slice(0, 3)} emptyLabel={t("provider.overview.exec.noTransactions", { defaultValue: "No invoice transactions yet" })} />
        <MiniSparkline
          values={sparkline}
          stroke="#10b981"
          className="h-full min-h-0 w-full"
        />
      </div>
    </DashboardCard>
  );
}

function CompactInvoiceList({
  invoices,
  emptyLabel,
}: {
  invoices: ProviderBillingInvoiceRow[];
  emptyLabel: string;
}) {
  if (invoices.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 overflow-hidden">
      {invoices.map((invoice) => (
        <div key={invoice.id} className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-slate-800">
              {invoice.owner_name}
            </div>
            <div className="truncate text-[10px] text-slate-500">
              {formatDateTime(invoice.created_at)}
            </div>
          </div>
          <div className="shrink-0 text-end">
            <div className="text-[11px] font-bold text-slate-900">
              {formatCurrency(invoice.amount_due)}
            </div>
            <StatusBadge status={invoice.status} className="px-2 py-0.5 text-[9px]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SmallStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-slate-50 px-2.5 py-2">
      <div className="truncate text-[10px] font-medium text-slate-500">{label}</div>
      <div className="mt-0.5 truncate text-sm font-bold text-slate-950">
        {value}
      </div>
    </div>
  );
}

function ProgressRow({
  label,
  value,
  percent,
  color,
}: {
  label: string;
  value: string;
  percent: number;
  color: string;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-0.5 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-slate-600">
          {label}
        </span>
        <span className="shrink-0 text-[11px] font-bold text-slate-800">
          {value}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${clampPercent(percent)}%` }}
        />
      </div>
    </div>
  );
}

function DonutGauge({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: DashboardTone;
}) {
  const safeValue = clampPercent(value);
  const circumference = 2 * Math.PI * 34;

  return (
    <div className="relative mx-auto h-24 w-24">
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle
          cx="44"
          cy="44"
          r="34"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="10"
        />
        <circle
          cx="44"
          cy="44"
          r="34"
          fill="none"
          stroke={lineColors[tone]}
          strokeLinecap="round"
          strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - safeValue / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-slate-950">{safeValue}%</span>
        <span className="text-[10px] font-semibold text-slate-500">{label}</span>
      </div>
    </div>
  );
}

function MiniSparkline({
  values,
  stroke,
  className,
}: {
  values: number[];
  stroke: string;
  className: string;
}) {
  const points = buildSparklinePoints(values, 100, 36);

  return (
    <svg
      viewBox="0 0 100 36"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
      />
    </svg>
  );
}

function LineChartSvg({
  values,
  labels,
  className,
}: {
  values: number[];
  labels: string[];
  className: string;
}) {
  const points = buildSparklinePoints(values, 420, 150, 10);
  const areaPoints = points ? `0,150 ${points} 420,150` : "";

  return (
    <svg
      viewBox="0 0 420 170"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {[40, 80, 120].map((y) => (
        <line
          key={y}
          x1="0"
          x2="420"
          y1={y}
          y2={y}
          stroke="#e2e8f0"
          strokeWidth="1"
        />
      ))}
      {areaPoints ? (
        <polygon points={areaPoints} fill="rgba(59, 130, 246, 0.08)" />
      ) : null}
      <polyline
        points={points}
        fill="none"
        stroke="#2563eb"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
      />
      {points.split(" ").map((point, index) => {
        const [cx, cy] = point.split(",");
        return (
          <circle
            key={`${point}-${index}`}
            cx={cx}
            cy={cy}
            r="3"
            fill="#2563eb"
          />
        );
      })}
      {labels.slice(-5).map((label, index) => (
        <text
          key={`${label}-${index}`}
          x={36 + index * 82}
          y="164"
          fill="#94a3b8"
          fontSize="10"
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

function buildSparklinePoints(
  inputValues: number[],
  width: number,
  height: number,
  padding = 3,
) {
  const values = inputValues.length > 1 ? inputValues : [0, inputValues[0] ?? 0];
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const spread = max - min || 1;

  return values
    .map((value, index) => {
      const x =
        padding + (index / Math.max(values.length - 1, 1)) * (width - padding * 2);
      const y =
        padding +
        (1 - (Number(value ?? 0) - min) / spread) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildOwnerInsights(
  actionItems: ProviderOwnerActionItem[],
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (actionItems.length > 0) {
    return actionItems.slice(0, 4).map((item) => ({
      title: getOwnerActionTitle(item, t),
      value: formatNumber(item.value),
      href: item.href,
      tone: item.tone,
    }));
  }

  return [
    {
      title: t("provider.overview.exec.noOwnerExceptions", {
        defaultValue: "No owner exceptions currently require action.",
      }),
      value: t("provider.overview.exec.clear", { defaultValue: "Clear" }),
      href: "/pv/overview/alerts",
      tone: "info" as const,
    },
    {
      title: t("provider.overview.exec.readinessClear", {
        defaultValue: "Runtime readiness is reporting a clear owner queue.",
      }),
      value: t("provider.overview.exec.ready", { defaultValue: "Ready" }),
      href: "/pv/settings/integrations",
      tone: "info" as const,
    },
  ];
}

function getOwnerActionTitle(
  item: ProviderOwnerActionItem,
  t: ReturnType<typeof useTranslation>["t"],
) {
  switch (item.key) {
    case "readiness_blockers":
      return t("provider.overview.ownerActionReadinessTitle", {
        defaultValue: "Production readiness blockers",
      });
    case "integration_gaps":
      return t("provider.overview.ownerActionIntegrationsTitle", {
        defaultValue: "Integration gaps",
      });
    case "support_sla":
      return t("provider.overview.ownerActionSupportTitle", {
        defaultValue: "Support SLA breached",
      });
    case "overdue_invoices":
      return t("provider.overview.ownerActionInvoicesTitle", {
        defaultValue: "Overdue receivables",
      });
    case "compliance_missing":
      return t("provider.overview.ownerActionComplianceTitle", {
        defaultValue: "Compliance reports missing",
      });
    case "trial_pressure":
      return t("provider.overview.ownerActionTrialsTitle", {
        defaultValue: "Trial lifecycle pressure",
      });
    case "clinic_visibility_gap":
      return t("provider.overview.ownerActionClinicTitle", {
        defaultValue: "Clinic visit visibility gap",
      });
    case "transport_gps_gap":
      return t("provider.overview.ownerActionTransportTitle", {
        defaultValue: "Transport GPS coverage gap",
      });
    case "security_failed_logins":
      return t("provider.overview.ownerActionSecurityTitle", {
        defaultValue: "Failed login activity",
      });
  }
}

function percentChange(current: number, previous: number) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) {
    return current > 0 ? 100 : 0;
  }

  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

function formatPercent(value: number) {
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(Math.abs(value) % 1 === 0 ? 0 : 1)}%`;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(Math.round(value), 0), 100);
}
