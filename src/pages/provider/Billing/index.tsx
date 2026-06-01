import { useQuery } from "@tanstack/react-query";
import { CreditCard, Receipt, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { providerGet } from "../api";
import { useProviderSubroute } from "../routing";
import {
  EmptyState,
  MetricCard,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatNumber,
  translateProviderToken,
} from "../ui";
import type {
  ProviderBillingInvoiceRow,
  ProviderBillingPlanSummary,
  ProviderBillingSummary,
} from "../../../types/provider";

const billingViews = ["revenue", "invoices", "plans"] as const;

export default function ProviderBilling() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(billingViews, "revenue");
  const billingQuery = useQuery({
    queryKey: ["provider", "billing"],
    queryFn: async () => {
      const [summary, invoices, plans] = await Promise.all([
        providerGet<ProviderBillingSummary>("/provider/billing/summary"),
        providerGet<ProviderBillingInvoiceRow[]>("/provider/billing/invoices"),
        providerGet<ProviderBillingPlanSummary[]>("/provider/billing/plans"),
      ]);
      return { summary, invoices, plans };
    },
    refetchOnMount: "always",
    retry: false,
  });

  if (billingQuery.isLoading) {
    return <PageLoader />;
  }

  if (billingQuery.isError || billingQuery.isRefetchError || !billingQuery.data) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.billing.loadError")}
        onRetry={() => void billingQuery.refetch()}
      />
    );
  }

  const data = billingQuery.data;

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`billing-${activeView}`}
    >
      <SectionCard
        title={
          activeView === "revenue"
            ? t("provider.billing.titleRevenue")
            : activeView === "invoices"
              ? t("provider.billing.titleInvoices")
              : t("provider.billing.titlePlans")
        }
        subtitle={
          activeView === "revenue"
            ? t("provider.billing.subtitleRevenue")
            : activeView === "invoices"
              ? t("provider.billing.subtitleInvoices")
              : t("provider.billing.subtitlePlans")
        }
      >
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          <MetricCard
            label={t("provider.billing.metricLifetimeRevenue")}
            value={formatCurrency(data.summary.total)}
            meta={t("provider.billing.metricLifetimeRevenueMeta", {
              amount: formatCurrency(data.summary.thisMonth),
            })}
            icon={Wallet}
            tone="emerald"
          />
          <MetricCard
            label={t("provider.billing.metricPendingCollections")}
            value={formatCurrency(data.summary.pending)}
            meta={t("provider.billing.metricPendingCollectionsMeta", {
              count: data.summary.overdue,
            })}
            icon={Receipt}
            tone="rose"
          />
          <MetricCard
            label={t("provider.billing.metricSchoolRevenue")}
            value={formatCurrency(data.summary.schoolRevenue)}
            meta={t("provider.billing.metricSchoolRevenueMeta", {
              count:
                data.summary.schoolPlanMix.reduce((sum, row) => sum + row.count, 0),
            })}
            icon={CreditCard}
            tone="cyan"
          />
          <MetricCard
            label={t("provider.billing.metricDirectRevenue")}
            value={formatCurrency(data.summary.individualRevenue)}
            meta={t("provider.billing.metricDirectRevenueMeta", {
              count:
                data.summary.individualPlanMix.reduce(
                  (sum, row) => sum + row.count,
                  0,
                ),
            })}
            icon={CreditCard}
            tone="gold"
          />
        </div>
      </SectionCard>

      {activeView === "revenue" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.3fr]">
          <SectionCard
            title={t("provider.billing.planMixTitle")}
            subtitle={t("provider.billing.planMixSubtitle")}
          >
            <div className="space-y-4">
              <PlanMixSection
                title={t("provider.billing.planMixSchools")}
                items={data.summary.schoolPlanMix}
              />
              <PlanMixSection
                title={t("provider.billing.planMixIndividuals")}
                items={data.summary.individualPlanMix}
              />
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.billing.recentInvoicesTitle")}
            subtitle={t("provider.billing.recentInvoicesSubtitle")}
          >
            <InvoiceTable rows={data.invoices.slice(0, 12)} />
          </SectionCard>
        </div>
      ) : null}

      {activeView === "invoices" ? (
        <SectionCard
          title={t("provider.billing.registerTitle")}
          subtitle={t("provider.billing.registerSubtitle")}
        >
          {data.invoices.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={t("provider.billing.emptyInvoicesTitle")}
              description={t("provider.billing.emptyInvoicesDescription")}
            />
          ) : (
            <InvoiceTable rows={data.invoices} />
          )}
        </SectionCard>
      ) : null}

      {activeView === "plans" ? (
        <SectionCard
          title={t("provider.billing.plansTitle")}
          subtitle={t("provider.billing.plansSubtitle")}
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {data.plans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-[1.75rem] border border-white/6 bg-white/[0.03] p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold text-[var(--app-text)]">
                      {plan.name}
                    </div>
                    <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                      {plan.prices[0]
                        ? formatCurrency(
                            plan.prices[0].amount,
                            plan.prices[0].currency,
                          )
                        : t("provider.billing.customPlan")}
                    </div>
                  </div>
                  <StatusBadge status={plan.id} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm text-[var(--app-text-muted)]">
                  <div>
                    <div>{t("provider.billing.planSchools")}</div>
                    <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                      {formatNumber(plan.school_count)}
                    </div>
                  </div>
                  <div>
                    <div>{t("provider.billing.planIndividuals")}</div>
                    <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                      {formatNumber(plan.individual_count)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}

function PlanMixSection({
  title,
  items,
}: {
  title: string;
  items: Array<{ plan: string; count: number }>;
}) {
  return (
    <div>
      <div className="mb-2 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
        {title}
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={`${title}-${item.plan}`}
            className="flex items-center justify-between rounded-2xl bg-black/10 px-4 py-3"
          >
            <span className="text-sm text-[var(--app-text)]">
              {translateProviderToken("plan", item.plan)}
            </span>
            <span className="text-sm text-[var(--app-text-muted)]">
              {formatNumber(item.count)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function InvoiceTable({ rows }: { rows: ProviderBillingInvoiceRow[] }) {
  const { t } = useTranslation();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-[11px] tracking-[0.2em] text-[var(--app-text-muted)] uppercase">
          <tr>
            <th className="pb-3">{t("provider.billing.owner")}</th>
            <th className="pb-3">{t("provider.billing.plan")}</th>
            <th className="pb-3">{t("provider.billing.status")}</th>
            <th className="pb-3">{t("provider.billing.amountDue")}</th>
            <th className="pb-3">{t("provider.billing.remaining")}</th>
            <th className="pb-3">{t("provider.billing.created")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((invoice) => (
            <tr key={invoice.id} className="border-t border-white/6">
              <td className="py-3 text-[var(--app-text)]">
                <div>{invoice.owner_name}</div>
                <div className="text-xs text-[var(--app-text-muted)]">
                  {translateProviderToken("ownerType", invoice.owner_type)}
                </div>
              </td>
              <td className="py-3 text-[var(--app-text-muted)]">
                {translateProviderToken("plan", invoice.owner_plan)}
              </td>
              <td className="py-3">
                <StatusBadge status={invoice.status} />
              </td>
              <td className="py-3 text-[var(--app-text)]">
                {formatCurrency(invoice.amount_due)}
              </td>
              <td className="py-3 text-[var(--app-text)]">
                {formatCurrency(invoice.amount_remaining)}
              </td>
              <td className="py-3 text-[var(--app-text-muted)]">
                {formatDate(invoice.created_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
