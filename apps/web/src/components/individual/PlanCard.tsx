import { CheckCircle2 } from "lucide-react";
import { formatCurrency } from "../../pages/individual/ui";
import type { BillingInterval, BillingPlanSummary } from "../../types/individual";

const accentMap: Record<string, string> = {
  indigo: "border-indigo-200 bg-indigo-50/80 text-indigo-700",
  cyan: "border-cyan-200 bg-cyan-50/80 text-cyan-700",
  amber: "border-amber-200 bg-amber-50/80 text-amber-700",
};

interface PlanCardProps {
  plan: BillingPlanSummary;
  interval: BillingInterval;
  activePlanId?: string | null;
  activePriceId?: string | null;
  busyPriceId?: string | null;
  onSelect?: (priceId: string) => void;
}

type PlanPrice = BillingPlanSummary["prices"][number];

export function PlanCard({
  plan,
  interval,
  activePlanId,
  activePriceId,
  busyPriceId,
  onSelect,
}: PlanCardProps) {
  const price = plan.prices.find((item) => item.interval === interval);
  const isCurrentPlan = activePlanId === plan.id;
  const isCurrentPrice = activePriceId === price?.id;
  const accentClass = accentMap[plan.accent ?? ""] ?? accentMap.indigo;

  return (
    <article
      className={`motion-panel rounded-[1.75rem] border p-5 shadow-sm transition ${
        isCurrentPlan
          ? "border-[color:var(--color-brand)] bg-[color:var(--color-glass)] shadow-[var(--shadow-lift)]"
          : "border-slate-100 bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div
            className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] ${accentClass}`}
          >
            {plan.tagline || "Self-service"}
          </div>
          <h3 className="mt-4 text-2xl font-black tracking-tight text-slate-900">{plan.name}</h3>
          {plan.description ? (
            <p className="mt-2 text-sm leading-6 text-slate-600">{plan.description}</p>
          ) : null}
        </div>
        {plan.is_default ? (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
            Default
          </span>
        ) : null}
      </div>

      <PlanPricePanel price={price} interval={interval} />

      <ul className="mt-6 space-y-3">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-3 text-sm text-slate-600">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <PlanCardAction
        price={price}
        isCurrentPrice={isCurrentPrice}
        busyPriceId={busyPriceId}
        onSelect={onSelect}
      />
    </article>
  );
}

function PlanPricePanel({ price, interval }: { price?: PlanPrice; interval: BillingInterval }) {
  if (!price) {
    return (
      <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
        <p className="text-sm text-slate-500">
          No price is available for this billing interval yet.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
      <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
        {interval} billing
      </div>
      <div className="mt-2 flex items-end gap-2">
        <span className="text-3xl font-black tracking-tight text-slate-900">
          {formatCurrency(price.amount, price.currency)}
        </span>
        <span className="pb-1 text-sm font-medium text-slate-500">
          / {interval === "annual" ? "year" : "month"}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-500">
        {price.is_configured
          ? "Stripe checkout is ready for this plan."
          : "Stripe price mapping still needs configuration for checkout."}
      </p>
    </div>
  );
}

function PlanCardAction({
  price,
  isCurrentPrice,
  busyPriceId,
  onSelect,
}: {
  price?: PlanPrice;
  isCurrentPrice: boolean;
  busyPriceId?: string | null;
  onSelect?: (priceId: string) => void;
}) {
  const isBusy = busyPriceId === price?.id;
  const canSelect = Boolean(price?.is_configured && onSelect && !isBusy && !isCurrentPrice);
  const label = isCurrentPrice ? "Current plan" : isBusy ? "Redirecting..." : "Choose plan";

  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={!canSelect}
        onClick={() => {
          if (price && onSelect) onSelect(price.id);
        }}
        className="w-full rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {label}
      </button>
    </div>
  );
}
