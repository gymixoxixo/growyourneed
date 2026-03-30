import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Building2,
  CreditCard,
  LifeBuoy,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { providerGet } from "../api";
import {
  EmptyState,
  MetricCard,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDateTime,
  formatNumber,
} from "../ui";

interface OverviewStats {
  totalSchools: number;
  activeSchools: number;
  totalIndividuals: number;
  totalRevenue: number;
  monthlyRevenue: number;
  unresolvedTickets: number;
  overdueInvoices: number;
  inquiriesThisMonth: number;
  applicationsThisMonth: number;
}

interface ProviderAlert {
  severity: string;
  title: string;
  value: number;
  amount?: number;
  href: string;
  description: string;
}

interface ActivityItem {
  id: string;
  action: string;
  entity_type?: string | null;
  details?: string | null;
  created_at: string;
  user_name?: string | null;
  user_email?: string | null;
  school_name?: string | null;
  individual_account_name?: string | null;
}

export default function ProviderOverview() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "overview"],
    queryFn: async () => {
      const [stats, activity, alerts] = await Promise.all([
        providerGet<OverviewStats & { alerts?: ProviderAlert[] }>(
          "/provider/stats",
        ),
        providerGet<ActivityItem[]>("/provider/activity"),
        providerGet<ProviderAlert[]>("/provider/alerts"),
      ]);
      return { stats, activity, alerts };
    },
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  const metrics = [
    {
      label: "School Tenants",
      value: formatNumber(data.stats.totalSchools),
      meta: `${formatNumber(data.stats.activeSchools)} live`,
      icon: Building2,
      tone: "cyan" as const,
      href: "/pv/schools/all",
    },
    {
      label: "Direct Individuals",
      value: formatNumber(data.stats.totalIndividuals),
      meta: `${formatNumber(data.stats.inquiriesThisMonth)} inquiries this month`,
      icon: UserRound,
      tone: "gold" as const,
      href: "/pv/clients/individuals",
    },
    {
      label: "Platform Revenue",
      value: formatCurrency(data.stats.totalRevenue),
      meta: `${formatCurrency(data.stats.monthlyRevenue)} this month`,
      icon: CreditCard,
      tone: "emerald" as const,
      href: "/pv/billing/revenue",
    },
    {
      label: "Support Pressure",
      value: formatNumber(data.stats.unresolvedTickets),
      meta: `${formatNumber(data.stats.overdueInvoices)} overdue invoices`,
      icon: LifeBuoy,
      tone: "rose" as const,
      href: "/pv/support/tickets",
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr,0.8fr]">
        <SectionCard
          title="Platform Activity"
          subtitle="A live feed of cross-tenant operating events."
          action={
            <button
              type="button"
              onClick={() => navigate("/pv/overview/activity")}
              className="rounded-full border border-white/10 bg-white/6 px-3 py-1.5 text-xs text-[var(--app-text)] transition hover:bg-white/10"
            >
              View feed
            </button>
          }
        >
          {data.activity.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity yet"
              description="Provider-level audit events will appear here once the operating plane starts moving."
            />
          ) : (
            <div className="space-y-3">
              {data.activity.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.school_name
                      ? navigate("/pv/schools/all")
                      : item.individual_account_name
                        ? navigate("/pv/clients/individuals")
                        : undefined
                  }
                  className="flex w-full items-start gap-3 rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4 text-start transition hover:bg-white/[0.06]"
                >
                  <div className="mt-0.5 rounded-2xl bg-white/6 p-2">
                    <Sparkles className="h-4 w-4 text-[var(--app-primary)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[var(--app-text)]">
                      {item.user_name || item.user_email || "System"}{" "}
                      <span className="text-[var(--app-text-muted)]">
                        {item.action?.toLowerCase().replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[var(--app-text-muted)]">
                      {item.details ||
                        [item.school_name, item.individual_account_name]
                          .filter(Boolean)
                          .join(" · ")}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {item.school_name ? (
                        <StatusBadge status={item.school_name} />
                      ) : null}
                      {item.individual_account_name ? (
                        <StatusBadge status={item.individual_account_name} />
                      ) : null}
                      <span className="text-xs text-[var(--app-text-muted)]">
                        {formatDateTime(item.created_at)}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Alerts"
          subtitle="Items that need service-owner attention."
        >
          {data.alerts.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="All quiet"
              description="No provider-level alerts are active right now."
            />
          ) : (
            <div className="space-y-3">
              {data.alerts.map((alert) => (
                <button
                  key={alert.title}
                  type="button"
                  onClick={() => navigate(alert.href)}
                  className="w-full rounded-[1.5rem] border border-white/6 bg-black/10 p-4 text-start transition hover:bg-black/20"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {alert.title}
                      </div>
                      <p className="mt-1 text-sm text-[var(--app-text-muted)]">
                        {alert.description}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-semibold text-[var(--app-text)]">
                        {formatNumber(alert.value)}
                      </div>
                      {alert.amount ? (
                        <div className="text-xs text-[var(--app-text-muted)]">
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
      </div>
    </div>
  );
}
