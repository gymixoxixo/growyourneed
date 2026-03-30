import { useQuery } from "@tanstack/react-query";
import { CreditCard, Receipt, Wallet } from "lucide-react";
import { providerGet } from "../api";
import {
  EmptyState,
  MetricCard,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatNumber,
} from "../ui";

interface BillingSummary {
  total: number;
  thisMonth: number;
  pending: number;
  overdue: number;
  schoolRevenue: number;
  individualRevenue: number;
  schoolPlanMix: Array<{ plan: string; count: number }>;
  individualPlanMix: Array<{ plan: string; count: number }>;
}

interface BillingPlan {
  id: string;
  name: string;
  prices: Array<{ interval: string; amount: number; currency: string }>;
  school_count: number;
  individual_count: number;
}

interface InvoiceRow {
  id: string;
  owner_name: string;
  owner_type: string;
  owner_plan: string;
  status: string;
  amount_due: number;
  amount_remaining: number;
  created_at: string;
}

export default function ProviderBilling() {
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "billing"],
    queryFn: async () => {
      const [summary, invoices, plans] = await Promise.all([
        providerGet<BillingSummary>("/provider/billing/summary"),
        providerGet<InvoiceRow[]>("/provider/billing/invoices"),
        providerGet<BillingPlan[]>("/provider/billing/plans"),
      ]);
      return { summary, invoices, plans };
    },
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <MetricCard
          label="Lifetime Revenue"
          value={formatCurrency(data.summary.total)}
          meta={`${formatCurrency(data.summary.thisMonth)} this month`}
          icon={Wallet}
          tone="emerald"
        />
        <MetricCard
          label="Pending Collections"
          value={formatCurrency(data.summary.pending)}
          meta={`${formatNumber(data.summary.overdue)} overdue invoices`}
          icon={Receipt}
          tone="rose"
        />
        <MetricCard
          label="School Revenue"
          value={formatCurrency(data.summary.schoolRevenue)}
          meta={`${formatNumber(
            data.summary.schoolPlanMix.reduce((sum, row) => sum + row.count, 0),
          )} school subscriptions`}
          icon={CreditCard}
          tone="cyan"
        />
        <MetricCard
          label="Direct Revenue"
          value={formatCurrency(data.summary.individualRevenue)}
          meta={`${formatNumber(
            data.summary.individualPlanMix.reduce((sum, row) => sum + row.count, 0),
          )} individual subscriptions`}
          icon={CreditCard}
          tone="gold"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.3fr]">
        <SectionCard
          title="Plan Mix"
          subtitle="How revenue-bearing accounts are distributed across plans."
        >
          <div className="space-y-4">
            <div>
              <div className="mb-2 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                Schools
              </div>
              <div className="space-y-2">
                {data.summary.schoolPlanMix.map((item) => (
                  <div
                    key={`school-${item.plan}`}
                    className="flex items-center justify-between rounded-2xl bg-black/10 px-4 py-3"
                  >
                    <span className="text-sm text-[var(--app-text)]">{item.plan}</span>
                    <span className="text-sm text-[var(--app-text-muted)]">
                      {formatNumber(item.count)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                Direct Individuals
              </div>
              <div className="space-y-2">
                {data.summary.individualPlanMix.map((item) => (
                  <div
                    key={`individual-${item.plan}`}
                    className="flex items-center justify-between rounded-2xl bg-black/10 px-4 py-3"
                  >
                    <span className="text-sm text-[var(--app-text)]">{item.plan}</span>
                    <span className="text-sm text-[var(--app-text-muted)]">
                      {formatNumber(item.count)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Recent Invoice Stream"
          subtitle="A unified stream across school and individual billing owners."
        >
          {data.invoices.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No invoices yet"
              description="Once billing starts flowing, the provider stream will aggregate invoice activity here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-[11px] tracking-[0.2em] text-[var(--app-text-muted)] uppercase">
                  <tr>
                    <th className="pb-3">Owner</th>
                    <th className="pb-3">Plan</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Amount Due</th>
                    <th className="pb-3">Remaining</th>
                    <th className="pb-3">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.slice(0, 14).map((invoice) => (
                    <tr key={invoice.id} className="border-t border-white/6">
                      <td className="py-3 text-[var(--app-text)]">
                        <div>{invoice.owner_name}</div>
                        <div className="text-xs text-[var(--app-text-muted)]">
                          {invoice.owner_type}
                        </div>
                      </td>
                      <td className="py-3 text-[var(--app-text-muted)]">
                        {invoice.owner_plan}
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
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Commercial Plans"
        subtitle="Provider-visible packaging and current account adoption."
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
                      ? formatCurrency(plan.prices[0].amount, plan.prices[0].currency)
                      : "Custom"}
                  </div>
                </div>
                <StatusBadge status={plan.id} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm text-[var(--app-text-muted)]">
                <div>
                  <div>Schools</div>
                  <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                    {formatNumber(plan.school_count)}
                  </div>
                </div>
                <div>
                  <div>Individuals</div>
                  <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                    {formatNumber(plan.individual_count)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
