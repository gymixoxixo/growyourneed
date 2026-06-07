import {
  CreditCard,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useCreateIndividualCheckoutSession,
  useCreateIndividualPortalSession,
  useIndividualBilling,
  useIndividualBillingPlans,
  useIndividualSubscription,
} from "../../../hooks/individual";
import {
  CheckoutCTA,
  InvoiceList,
  PlanCard,
  Timeline,
} from "../../../components/individual";
import type { BillingInterval } from "../../../types/individual";
import {
  EmptyState,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
  formatCurrency,
  formatDate,
  formatDateTime,
} from "../ui";

type BillingTab = "plan" | "history";

const getTab = (pathname: string): BillingTab => {
  const slug = pathname.split("/").filter(Boolean)[2];
  return slug === "history" ? "history" : "plan";
};

const getQueryStatus = (search: string) => {
  const params = new URLSearchParams(search);
  if (params.get("checkout") === "success") return "success";
  if (params.get("checkout") === "cancelled") return "cancelled";
  return null;
};

const getStatusTone = (status?: string | null) => {
  switch (status) {
    case "active":
    case "paid":
      return "emerald" as const;
    case "trialing":
    case "trial":
    case "open":
    case "past_due":
      return "amber" as const;
    case "canceled":
    case "cancelled":
    case "failed":
      return "rose" as const;
    default:
      return "slate" as const;
  }
};

function BillingRetryButton({
  label,
  isBusy,
  onClick,
}: {
  label: string;
  isBusy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isBusy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <RefreshCw className="h-4 w-4" />
      )}
      {label}
    </button>
  );
}

export default function IndividualBillingPage() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const tab = getTab(pathname);
  const checkoutStatus = getQueryStatus(search);

  const {
    data: billing,
    isLoading: billingLoading,
    isError: billingError,
    isFetching: billingFetching,
    refetch: refetchBilling,
  } = useIndividualBilling();
  const {
    data: planCatalog,
    isLoading: planCatalogLoading,
    isError: planCatalogError,
    isFetching: planCatalogFetching,
    refetch: refetchPlanCatalog,
  } = useIndividualBillingPlans();
  const {
    data: subscriptionSnapshot,
    isLoading: subscriptionLoading,
    isError: subscriptionError,
    isFetching: subscriptionFetching,
    refetch: refetchSubscription,
  } = useIndividualSubscription();
  const checkout = useCreateIndividualCheckoutSession();
  const portal = useCreateIndividualPortalSession();

  const [interval, setInterval] = useState<BillingInterval>(
    subscriptionSnapshot?.subscription?.billing_interval || "monthly",
  );
  const subscriptionInterval = subscriptionSnapshot?.subscription?.billing_interval;

  useEffect(() => {
    if (subscriptionInterval) {
      setInterval(subscriptionInterval);
    }
  }, [subscriptionInterval]);

  const activePriceId = useMemo(() => {
    const activePlanId = subscriptionSnapshot?.subscription?.plan_id;
    const activeInterval = subscriptionSnapshot?.subscription?.billing_interval;
    const plan = planCatalog?.plans.find((item) => item.id === activePlanId);
    return plan?.prices.find((price) => price.interval === activeInterval)?.id ?? null;
  }, [planCatalog, subscriptionSnapshot]);

  const hasBlockingError =
    billingError ||
    planCatalogError ||
    subscriptionError ||
    (!billing && !billingLoading) ||
    (!planCatalog && !planCatalogLoading) ||
    (!subscriptionSnapshot && !subscriptionLoading);
  const isInitialLoading =
    !hasBlockingError &&
    (billingLoading || planCatalogLoading || subscriptionLoading);

  if (isInitialLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (hasBlockingError || !billing || !subscriptionSnapshot || !planCatalog) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <EmptyState
          title="Billing is unavailable"
          description="We couldn't load every billing source needed for this page. Retry the failed route before changing plans, opening invoices, or starting checkout."
          action={
            <div className="flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
              {billingError || !billing ? (
                <BillingRetryButton
                  label="Retry billing"
                  isBusy={billingFetching}
                  onClick={() => {
                    void refetchBilling();
                  }}
                />
              ) : null}
              {planCatalogError || !planCatalog ? (
                <BillingRetryButton
                  label="Retry plans"
                  isBusy={planCatalogFetching}
                  onClick={() => {
                    void refetchPlanCatalog();
                  }}
                />
              ) : null}
              {subscriptionError || !subscriptionSnapshot ? (
                <BillingRetryButton
                  label="Retry subscription"
                  isBusy={subscriptionFetching}
                  onClick={() => {
                    void refetchSubscription();
                  }}
                />
              ) : null}
            </div>
          }
        />
      </div>
    );
  }

  if (tab === "history") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <SectionHeader
            title="Billing Timeline"
            subtitle="Plan changes, payment notes, and lifecycle events recorded for your account."
          />

          <Timeline
            items={billing.history.map((event) => ({
              id: event.id,
              title: event.event_type.replace(/_/g, " "),
              description:
                event.notes ||
                (event.old_value || event.new_value
                  ? `${event.old_value || "none"} -> ${event.new_value || "none"}`
                  : "A billing record was saved for this account."),
              meta: formatDateTime(event.created_at),
              badge:
                event.amount != null ? (
                  <StatusPill
                    label={`${event.currency} ${event.amount.toFixed(2)}`}
                    tone="indigo"
                  />
                ) : undefined,
            }))}
            emptyState={
              <EmptyState
                title="No billing history yet"
                description="Your billing timeline will appear here as your plan changes or support logs payment notes."
              />
            }
          />
        </SectionCard>

        <SectionCard>
          <SectionHeader
            title="Invoices"
            subtitle="Open hosted invoices or download PDFs for completed billing cycles."
          />
          <InvoiceList invoices={subscriptionSnapshot.invoices} />
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      {checkoutStatus ? (
        <SectionCard
          className={
            checkoutStatus === "success"
              ? "border-emerald-200 bg-emerald-50/80"
              : "border-amber-200 bg-amber-50/80"
          }
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Checkout status
              </p>
              <h2 className="mt-1 text-lg font-black tracking-tight text-slate-900">
                {checkoutStatus === "success"
                  ? "Checkout completed"
                  : "Checkout cancelled"}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {checkoutStatus === "success"
                  ? "We are refreshing your subscription data. Your billing status will update after Stripe finalizes the change."
                  : "No billing changes were made. You can choose another plan whenever you're ready."}
              </p>
            </div>
            <StatusPill label={checkoutStatus} tone={getStatusTone(checkoutStatus)} />
          </div>
        </SectionCard>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={CreditCard}
          label="Plan"
          value={billing.account.plan}
          hint="Current self-service plan"
          tone="indigo"
        />
        <MetricCard
          icon={Wallet}
          label="Documents"
          value={billing.usage.documents}
          hint="Stored notes and uploaded files"
          tone="emerald"
        />
        <MetricCard
          icon={Sparkles}
          label="AI Sessions"
          value={billing.usage.conversations}
          hint="Saved assistant conversations"
          tone="amber"
        />
        <MetricCard
          icon={Receipt}
          label="Open Tickets"
          value={billing.usage.tickets}
          hint="Support requests tied to your workspace"
          tone="rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr,0.85fr]">
        <SectionCard>
          <SectionHeader
            title="Subscription Status"
            subtitle="Your personal plan, renewal window, and payment method state in one place."
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-indigo-500">
                Current plan
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusPill label={billing.account.plan} tone="indigo" />
                <StatusPill
                  label={
                    subscriptionSnapshot.subscription?.status || billing.account.status
                  }
                  tone={getStatusTone(
                    subscriptionSnapshot.subscription?.status || billing.account.status,
                  )}
                />
              </div>
              <p className="mt-3 text-sm text-slate-600">
                Account created on {formatDate(billing.account.created_at)}.
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Account slug: {billing.account.slug}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Billing cadence
              </p>
              <p className="mt-2 text-lg font-black tracking-tight text-slate-900">
                {subscriptionSnapshot.subscription?.billing_interval || "Not started"}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                {subscriptionSnapshot.subscription?.current_period_end
                  ? `Renews ${formatDate(subscriptionSnapshot.subscription.current_period_end)}`
                  : "Checkout has not been completed yet."}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {subscriptionSnapshot.subscription?.unit_amount != null
                  ? formatCurrency(
                      subscriptionSnapshot.subscription.unit_amount,
                      subscriptionSnapshot.subscription.currency || "USD",
                    )
                  : "No recurring amount yet"}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-white p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Payment method
              </p>
              {subscriptionSnapshot.payment_method ? (
                <>
                  <p className="mt-2 text-base font-black tracking-tight text-slate-900">
                    {subscriptionSnapshot.payment_method.brand || "Card"} ending in{" "}
                    {subscriptionSnapshot.payment_method.last4 || "----"}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    Expires {subscriptionSnapshot.payment_method.exp_month}/
                    {subscriptionSnapshot.payment_method.exp_year}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-600">
                  No default payment method is attached yet.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Billing contact
              </p>
              <p className="mt-2 text-base font-black tracking-tight text-slate-900">
                {billing.account.billing_email}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Customer profile{" "}
                {subscriptionSnapshot.customer?.provider_customer_id
                  ? "exists in Stripe"
                  : "will be created at checkout"}
              </p>
            </div>
          </div>
        </SectionCard>

        <div className="space-y-5">
          <CheckoutCTA
            title="Manage billing"
            description={
              subscriptionSnapshot.portal_available
                ? "Open Stripe's secure billing portal to update payment methods, download invoices, or manage your subscription."
                : "Choose a plan to create your Stripe customer profile, then billing portal access will unlock automatically."
            }
            actionLabel="Open billing portal"
            onAction={() =>
              portal.mutate({
                return_path: "/i/billing/plan",
              })
            }
            disabled={
              !subscriptionSnapshot.portal_available || portal.isPending
            }
            secondaryLabel="View invoices"
            onSecondaryAction={() => {
              navigate("/i/billing/history");
            }}
          />

          <SectionCard>
            <SectionHeader
              title="Usage Summary"
              subtitle="Workspace usage that commonly drives support and billing reviews."
            />
            <div className="space-y-3">
              {[
                ["Knowledge sources", billing.usage.training_sources],
                ["Notifications", billing.usage.notifications],
                ["Documents", billing.usage.documents],
                ["AI conversations", billing.usage.conversations],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3"
                >
                  <span className="text-sm font-medium text-slate-600">
                    {label}
                  </span>
                  <span className="text-sm font-black text-slate-900">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>

      <SectionCard>
        <SectionHeader
          title="Choose Your Plan"
          subtitle="Hosted Stripe checkout handles subscription creation and upgrades. Prices below come from the seeded billing catalog."
          action={
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
              {(["monthly", "annual"] as BillingInterval[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setInterval(value)}
                  className={`rounded-full px-4 py-2 text-xs font-black uppercase tracking-[0.16em] transition ${
                    interval === value
                      ? "bg-indigo-600 text-white"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          }
        />

        {!subscriptionSnapshot.configuration_ready ? (
          <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-white p-3 text-amber-600 shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight text-slate-900">
                  Stripe is not configured yet
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Plan metadata is ready, but checkout links will remain disabled until Stripe keys and price IDs are configured in the environment.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {planCatalog.plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              interval={interval}
              activePlanId={subscriptionSnapshot.subscription?.plan_id}
              activePriceId={activePriceId}
              busyPriceId={
                checkout.variables?.price_id && checkout.isPending
                  ? checkout.variables.price_id
                  : null
              }
              onSelect={(priceId) =>
                checkout.mutate({
                  price_id: priceId,
                  success_path: "/i/billing/plan?checkout=success",
                  cancel_path: "/i/billing/plan?checkout=cancelled",
                })
              }
            />
          ))}
        </div>
      </SectionCard>

      <SectionCard>
        <SectionHeader
          title="Recent Invoices"
          subtitle="A quick preview of the latest hosted invoices tied to this account."
        />
        <InvoiceList invoices={subscriptionSnapshot.invoices.slice(0, 5)} />
      </SectionCard>
    </div>
  );
}
