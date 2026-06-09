import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, Receipt, RefreshCcw, Save, Wallet } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  PaymentReconciliationRow,
  PaymentRefundRequest,
  PaymentStatusSnapshot,
} from "../../../../shared/payments";
import type {
  ProviderBillingInvoiceRow,
  ProviderBillingPlanSummary,
  ProviderBillingSummary,
  ProviderIndividualBilling,
  ProviderIndividualSummary,
  ProviderRecordBillingEventRequest,
  ProviderSchoolBilling,
  ProviderSchoolRow,
} from "../../../types/provider";
import { getProviderErrorMessage, providerGet, providerPatch, providerPost } from "../api";
import { useProviderSubroute } from "../routing";
import {
  EmptyState,
  formatCurrency,
  formatDate,
  formatNumber,
  MetricCard,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  translateProviderToken,
} from "../ui";

const billingViews = ["revenue", "invoices", "reconciliation", "plans"] as const;
const billingOwnerTypes = ["school", "individual"] as const;
const billingEventTypes = [
  "payment",
  "refund",
  "note",
  "plan_change",
  "trial_extension",
  "suspension",
  "reactivation",
  "cancellation",
] as const satisfies readonly ProviderRecordBillingEventRequest["event_type"][];

type BillingOwnerType = (typeof billingOwnerTypes)[number];

interface BillingEventFormState {
  owner_type: BillingOwnerType;
  owner_id: string;
  event_type: ProviderRecordBillingEventRequest["event_type"];
  amount: string;
  currency: string;
  notes: string;
  old_value: string;
  new_value: string;
}

interface BillingEventMutationPayload {
  owner_type: BillingOwnerType;
  owner_id: string;
  body: ProviderRecordBillingEventRequest;
}

interface BillingOwnerOption {
  id: string;
  label: string;
  meta: string;
}

const initialBillingEventForm: BillingEventFormState = {
  owner_type: "school",
  owner_id: "",
  event_type: "note",
  amount: "",
  currency: "USD",
  notes: "",
  old_value: "",
  new_value: "",
};

function isBillingOwnerType(value: string): value is BillingOwnerType {
  return billingOwnerTypes.some((ownerType) => ownerType === value);
}

function isBillingEventType(
  value: string,
): value is ProviderRecordBillingEventRequest["event_type"] {
  return billingEventTypes.some((eventType) => eventType === value);
}

function normalizeOptionalText(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function hasValidBillingAmount(value: string): boolean {
  if (value.trim().length === 0) {
    return true;
  }

  return Number(value) > 0;
}

function hasValidCurrency(value: string): boolean {
  return value.trim().length === 3;
}

export default function ProviderBilling() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(billingViews, "revenue");
  const queryClient = useQueryClient();
  const [billingEventForm, setBillingEventForm] =
    useState<BillingEventFormState>(initialBillingEventForm);
  const [refundReasons, setRefundReasons] = useState<Record<string, string>>({});
  const billingQuery = useQuery({
    queryKey: ["provider", "billing"],
    queryFn: async () => {
      const [summary, invoices, reconciliation, plans, schools, individuals] = await Promise.all([
        providerGet<ProviderBillingSummary>("/provider/billing/summary"),
        providerGet<ProviderBillingInvoiceRow[]>("/provider/billing/invoices"),
        providerGet<PaymentReconciliationRow[]>("/provider/billing/reconciliation", {
          limit: 250,
        }),
        providerGet<ProviderBillingPlanSummary[]>("/provider/billing/plans"),
        providerGet<ProviderSchoolRow[]>("/provider/schools"),
        providerGet<ProviderIndividualSummary[]>("/provider/individuals"),
      ]);
      return { summary, invoices, reconciliation, plans, schools, individuals };
    },
    refetchOnMount: "always",
    retry: false,
  });
  const recordBillingEvent = useMutation<
    ProviderSchoolBilling | ProviderIndividualBilling,
    Error,
    BillingEventMutationPayload
  >({
    mutationFn: (payload: BillingEventMutationPayload) => {
      if (payload.owner_type === "school") {
        return providerPost<ProviderSchoolBilling, ProviderRecordBillingEventRequest>(
          `/provider/schools/${payload.owner_id}/billing-events`,
          payload.body,
        );
      }

      return providerPost<ProviderIndividualBilling, ProviderRecordBillingEventRequest>(
        `/provider/individuals/${payload.owner_id}/billing-events`,
        payload.body,
      );
    },
    onSuccess: async () => {
      toast.success(t("provider.billing.eventRecordedToast"));
      setBillingEventForm(initialBillingEventForm);
      await queryClient.invalidateQueries({ queryKey: ["provider", "billing"] });
    },
    onError: (error) =>
      toast.error(getProviderErrorMessage(error, t("provider.billing.eventRecordError"))),
  });
  const refundPayment = useMutation<
    PaymentStatusSnapshot,
    Error,
    { id: string; body: Omit<PaymentRefundRequest, "payment_id"> }
  >({
    mutationFn: (payload) =>
      providerPatch<PaymentStatusSnapshot, Omit<PaymentRefundRequest, "payment_id">>(
        `/provider/billing/payments/${payload.id}/refund`,
        payload.body,
      ),
    onSuccess: async () => {
      toast.success(
        t("provider.billing.refundRecordedToast", {
          defaultValue: "Provider refund recorded",
        }),
      );
      setRefundReasons({});
      await queryClient.invalidateQueries({ queryKey: ["provider", "billing"] });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.billing.refundRecordError", {
            defaultValue: "Unable to process provider refund",
          }),
        ),
      ),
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
  const selectedOwnerOptions =
    billingEventForm.owner_type === "school"
      ? data.schools.map((school) => ({
          id: school.id,
          label: school.name,
          meta: school.admin_email,
        }))
      : data.individuals.map((account) => ({
          id: account.id,
          label: account.display_name,
          meta: account.user_email,
        }));
  const amountValid = hasValidBillingAmount(billingEventForm.amount);
  const currencyValid = hasValidCurrency(billingEventForm.currency);
  const canRecordBillingEvent =
    billingEventForm.owner_id.trim().length > 0 &&
    amountValid &&
    currencyValid &&
    !recordBillingEvent.isPending;

  const updateBillingEventForm = (patch: Partial<BillingEventFormState>) => {
    setBillingEventForm((current) => ({ ...current, ...patch }));
  };

  const submitBillingEvent = () => {
    if (!canRecordBillingEvent) {
      return;
    }

    const body: ProviderRecordBillingEventRequest = {
      event_type: billingEventForm.event_type,
    };
    if (billingEventForm.amount.trim().length > 0) {
      body.amount = Number(billingEventForm.amount);
      body.currency = billingEventForm.currency.trim().toUpperCase();
    }
    const notes = normalizeOptionalText(billingEventForm.notes);
    const oldValue = normalizeOptionalText(billingEventForm.old_value);
    const newValue = normalizeOptionalText(billingEventForm.new_value);
    if (notes) {
      body.notes = notes;
    }
    if (oldValue) {
      body.old_value = oldValue;
    }
    if (newValue) {
      body.new_value = newValue;
    }

    recordBillingEvent.mutate({
      owner_type: billingEventForm.owner_type,
      owner_id: billingEventForm.owner_id,
      body,
    });
  };

  const updateRefundReason = (paymentId: string, reason: string) => {
    setRefundReasons((current) => ({ ...current, [paymentId]: reason }));
  };

  const submitRefund = (payment: PaymentReconciliationRow) => {
    const reason = refundReasons[payment.id]?.trim();
    refundPayment.mutate({
      id: payment.id,
      body: {
        amount: payment.amount,
        ...(reason ? { reason } : {}),
      },
    });
  };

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
              : activeView === "reconciliation"
                ? t("provider.billing.titleReconciliation", {
                    defaultValue: "Payment Reconciliation",
                  })
                : t("provider.billing.titlePlans")
        }
        subtitle={
          activeView === "revenue"
            ? t("provider.billing.subtitleRevenue")
            : activeView === "invoices"
              ? t("provider.billing.subtitleInvoices")
              : activeView === "reconciliation"
                ? t("provider.billing.subtitleReconciliation", {
                    defaultValue: "Provider-backed payment status, refunds, and settlement refs.",
                  })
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
              count: data.summary.schoolPlanMix.reduce((sum, row) => sum + row.count, 0),
            })}
            icon={CreditCard}
            tone="cyan"
          />
          <MetricCard
            label={t("provider.billing.metricDirectRevenue")}
            value={formatCurrency(data.summary.individualRevenue)}
            meta={t("provider.billing.metricDirectRevenueMeta", {
              count: data.summary.individualPlanMix.reduce((sum, row) => sum + row.count, 0),
            })}
            icon={CreditCard}
            tone="gold"
          />
        </div>
      </SectionCard>

      {activeView === "revenue" ? (
        <div className="grid grid-cols-1 gap-5">
          <SectionCard
            title={t("provider.billing.recordEventTitle")}
            subtitle={t("provider.billing.recordEventSubtitle")}
          >
            <BillingEventPanel
              form={billingEventForm}
              ownerOptions={selectedOwnerOptions}
              amountValid={amountValid}
              currencyValid={currencyValid}
              isPending={recordBillingEvent.isPending}
              canSubmit={canRecordBillingEvent}
              onChange={updateBillingEventForm}
              onSubmit={submitBillingEvent}
            />
          </SectionCard>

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

      {activeView === "reconciliation" ? (
        <SectionCard
          title={t("provider.billing.reconciliationTitle", {
            defaultValue: "Reconciliation Register",
          })}
          subtitle={t("provider.billing.reconciliationSubtitle", {
            defaultValue: "Payment rows across tenants with provider refund controls.",
          })}
        >
          {data.reconciliation.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={t("provider.billing.emptyReconciliationTitle", {
                defaultValue: "No payment rows yet",
              })}
              description={t("provider.billing.emptyReconciliationDescription", {
                defaultValue:
                  "Provider-backed payments will appear here after checkout or webhook processing.",
              })}
            />
          ) : (
            <ReconciliationTable
              rows={data.reconciliation}
              refundReasons={refundReasons}
              isRefunding={refundPayment.isPending}
              onReasonChange={updateRefundReason}
              onRefund={submitRefund}
            />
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
                    <div className="text-lg font-semibold text-[var(--app-text)]">{plan.name}</div>
                    <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                      {plan.prices[0]
                        ? formatCurrency(plan.prices[0].amount, plan.prices[0].currency)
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

function BillingEventPanel({
  form,
  ownerOptions,
  amountValid,
  currencyValid,
  isPending,
  canSubmit,
  onChange,
  onSubmit,
}: {
  form: BillingEventFormState;
  ownerOptions: BillingOwnerOption[];
  amountValid: boolean;
  currencyValid: boolean;
  isPending: boolean;
  canSubmit: boolean;
  onChange: (patch: Partial<BillingEventFormState>) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.ownerType")}
          </span>
          <select
            value={form.owner_type}
            disabled={isPending}
            onChange={(event) => {
              const nextType = event.target.value;
              if (isBillingOwnerType(nextType)) {
                onChange({ owner_type: nextType, owner_id: "" });
              }
            }}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="school">{t("provider.ownerType.school")}</option>
            <option value="individual">{t("provider.ownerType.individual")}</option>
          </select>
        </label>

        <label className="space-y-1 lg:col-span-2">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.owner")}
          </span>
          <select
            value={form.owner_id}
            disabled={isPending}
            onChange={(event) => onChange({ owner_id: event.target.value })}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="">{t("provider.billing.selectOwner")}</option>
            {ownerOptions.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.label} - {owner.meta}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.eventType")}
          </span>
          <select
            value={form.event_type}
            disabled={isPending}
            onChange={(event) => {
              const nextType = event.target.value;
              if (isBillingEventType(nextType)) {
                onChange({ event_type: nextType });
              }
            }}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {billingEventTypes.map((eventType) => (
              <option key={eventType} value={eventType}>
                {translateProviderToken("billingEvent", eventType)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.amount")}
          </span>
          <input
            value={form.amount}
            disabled={isPending}
            inputMode="decimal"
            onChange={(event) => onChange({ amount: event.target.value })}
            placeholder={t("provider.billing.amountPlaceholder")}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
          {!amountValid ? (
            <span className="block text-xs text-rose-500">{t("provider.billing.amountError")}</span>
          ) : null}
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.currency")}
          </span>
          <input
            value={form.currency}
            disabled={isPending}
            maxLength={3}
            onChange={(event) => onChange({ currency: event.target.value.toUpperCase() })}
            placeholder={t("provider.billing.currencyPlaceholder")}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
          {!currencyValid ? (
            <span className="block text-xs text-rose-500">
              {t("provider.billing.currencyError")}
            </span>
          ) : null}
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.oldValue")}
          </span>
          <input
            value={form.old_value}
            disabled={isPending}
            maxLength={255}
            onChange={(event) => onChange({ old_value: event.target.value })}
            placeholder={t("provider.billing.oldValuePlaceholder")}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.billing.newValue")}
          </span>
          <input
            value={form.new_value}
            disabled={isPending}
            maxLength={255}
            onChange={(event) => onChange({ new_value: event.target.value })}
            placeholder={t("provider.billing.newValuePlaceholder")}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs text-[var(--app-text-muted)] uppercase">
          {t("provider.billing.notes")}
        </span>
        <textarea
          value={form.notes}
          disabled={isPending}
          maxLength={1000}
          rows={3}
          onChange={(event) => onChange({ notes: event.target.value })}
          placeholder={t("provider.billing.notesPlaceholder")}
          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!canSubmit}
          aria-busy={isPending}
          onClick={onSubmit}
          className="inline-flex items-center gap-2 rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {t("provider.billing.recordEvent")}
        </button>
      </div>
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
      <div className="mb-2 text-xs text-[var(--app-text-muted)] uppercase">{title}</div>
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={`${title}-${item.plan}`}
            className="flex items-center justify-between rounded-2xl bg-black/10 px-4 py-3"
          >
            <span className="text-sm text-[var(--app-text)]">
              {translateProviderToken("plan", item.plan)}
            </span>
            <span className="text-sm text-[var(--app-text-muted)]">{formatNumber(item.count)}</span>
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
        <thead className="text-[11px] text-[var(--app-text-muted)] uppercase">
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
              <td className="py-3 text-[var(--app-text)]">{formatCurrency(invoice.amount_due)}</td>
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

function ReconciliationTable({
  rows,
  refundReasons,
  isRefunding,
  onReasonChange,
  onRefund,
}: {
  rows: PaymentReconciliationRow[];
  refundReasons: Record<string, string>;
  isRefunding: boolean;
  onReasonChange: (paymentId: string, reason: string) => void;
  onRefund: (payment: PaymentReconciliationRow) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-sm">
        <thead className="text-[11px] text-[var(--app-text-muted)] uppercase">
          <tr>
            <th className="pb-3">
              {t("provider.billing.reconciliationStudent", { defaultValue: "Student" })}
            </th>
            <th className="pb-3">
              {t("provider.billing.reconciliationInvoice", { defaultValue: "Invoice" })}
            </th>
            <th className="pb-3">
              {t("provider.billing.reconciliationProvider", { defaultValue: "Provider" })}
            </th>
            <th className="pb-3">
              {t("provider.billing.reconciliationAmount", { defaultValue: "Amount" })}
            </th>
            <th className="pb-3">
              {t("provider.billing.reconciliationStatus", { defaultValue: "Status" })}
            </th>
            <th className="pb-3">
              {t("provider.billing.reconciliationRefund", { defaultValue: "Refund" })}
            </th>
            <th className="pb-3">
              {t("provider.billing.reconciliationUpdated", { defaultValue: "Updated" })}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const canRefund = row.status === "completed" && row.provider !== null;
            const reason = refundReasons[row.id] ?? "";

            return (
              <tr key={row.id} className="border-t border-white/6 align-top">
                <td className="py-3 text-[var(--app-text)]">
                  <div>{row.student_name ?? row.student_id}</div>
                  <div className="text-xs text-[var(--app-text-muted)]">{row.school_id}</div>
                </td>
                <td className="py-3 text-[var(--app-text-muted)]">
                  {row.invoice_number ?? row.invoice_id ?? t("provider.common.notAvailable")}
                </td>
                <td className="py-3 text-[var(--app-text-muted)]">
                  {row.provider ??
                    t("provider.billing.offlineProvider", { defaultValue: "Offline" })}
                </td>
                <td className="py-3 text-[var(--app-text)]">
                  {formatCurrency(row.amount, row.currency)}
                </td>
                <td className="py-3">
                  <StatusBadge status={row.status} />
                  {row.refund_provider_id ? (
                    <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {row.refund_provider_id}
                    </div>
                  ) : null}
                </td>
                <td className="py-3">
                  {canRefund ? (
                    <div className="flex min-w-[240px] items-center gap-2">
                      <input
                        value={reason}
                        maxLength={500}
                        disabled={isRefunding}
                        onChange={(event) => onReasonChange(row.id, event.target.value)}
                        placeholder={t("provider.billing.refundReasonPlaceholder", {
                          defaultValue: "Reason",
                        })}
                        className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={isRefunding}
                        onClick={() => onRefund(row)}
                        className="inline-flex items-center gap-1 rounded-2xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <RefreshCcw
                          className={`h-3.5 w-3.5 ${isRefunding ? "animate-spin" : ""}`}
                        />
                        {t("provider.billing.refundAction", { defaultValue: "Refund" })}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-[var(--app-text-muted)]">
                      {row.status === "refunded"
                        ? t("provider.billing.alreadyRefunded", { defaultValue: "Refunded" })
                        : t("provider.billing.notRefundable", { defaultValue: "Not refundable" })}
                    </span>
                  )}
                </td>
                <td className="py-3 text-[var(--app-text-muted)]">
                  {formatDate(row.updated_at ?? row.created_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
