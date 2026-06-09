import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  ExternalLink,
  FileText,
  RefreshCcw,
  Wallet,
} from "lucide-react";
import { motion } from "motion/react";
import { type ComponentType, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getParentFeeBalance,
  getParentPaymentRecordedAt,
  type ParentFee,
  type ParentFeePayment,
  type PaymentProviderDescriptor,
  type PaymentProviderId,
  useParentFeeCheckout,
  useParentFeePayments,
  useParentFees,
  useParentPaymentStatus,
  usePaymentProviders,
} from "../../../hooks/parent/useParentFees";
import ParentDataErrorState from "../components/ParentDataErrorState";

type FeeStatus = ParentFee["status"] | ParentFeePayment["status"];

interface StatusStyle {
  bg: string;
  text: string;
  badge: string;
}

function statusStyle(status: FeeStatus): StatusStyle {
  const map: Record<FeeStatus, StatusStyle> = {
    paid: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      badge: "bg-emerald-100 text-emerald-700",
    },
    pending: {
      bg: "bg-amber-50",
      text: "text-amber-700",
      badge: "bg-amber-100 text-amber-700",
    },
    overdue: {
      bg: "bg-red-50",
      text: "text-red-600",
      badge: "bg-red-100 text-red-600",
    },
    completed: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      badge: "bg-emerald-100 text-emerald-700",
    },
    failed: {
      bg: "bg-red-50",
      text: "text-red-600",
      badge: "bg-red-100 text-red-600",
    },
    refunded: {
      bg: "bg-slate-50",
      text: "text-slate-600",
      badge: "bg-slate-100 text-slate-600",
    },
    cancelled: {
      bg: "bg-slate-50",
      text: "text-slate-600",
      badge: "bg-slate-100 text-slate-600",
    },
  };

  return map[status];
}

function formatMoney(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function daysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0;
  const diff = Date.now() - new Date(dueDate).getTime();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

function paymentProviderLabel(provider: PaymentProviderDescriptor, bankDebitLabel: string): string {
  if (provider.id === "stripe_ach") {
    return bankDebitLabel;
  }

  return provider.label;
}

interface PaymentProviderHintLabels {
  paypal: string;
  ach: string;
  card: string;
}

function paymentProviderHint(
  provider: PaymentProviderDescriptor,
  labels: PaymentProviderHintLabels,
): string {
  if (provider.id === "paypal") {
    return labels.paypal;
  }

  return provider.rail === "ach" ? labels.ach : labels.card;
}

function getErrorMessage(error: Error | null | undefined, fallback: string): string {
  return error?.message || fallback;
}

function Outstanding() {
  const { t } = useTranslation();
  const { data: fees = [], isError, isFetching, isLoading, refetch } = useParentFees();
  const paymentProvidersQuery = usePaymentProviders();
  const checkout = useParentFeeCheckout();
  const navigate = useNavigate();
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const pending = useMemo(() => fees.filter((fee) => getParentFeeBalance(fee) > 0), [fees]);
  const paymentProviders = paymentProvidersQuery.data ?? [];
  const readyProviders = useMemo(
    () => paymentProviders.filter((provider) => provider.configured && provider.state === "ready"),
    [paymentProviders],
  );
  const unavailableProviders = useMemo(
    () => paymentProviders.filter((provider) => !provider.configured || provider.state !== "ready"),
    [paymentProviders],
  );

  const totalOwed = useMemo(
    () => pending.reduce((sum, fee) => sum + getParentFeeBalance(fee), 0),
    [pending],
  );

  const overdue = useMemo(
    () =>
      pending.filter(
        (fee) => fee.status === "overdue" || (fee.due_date && new Date(fee.due_date) < new Date()),
      ),
    [pending],
  );

  const activeCheckout = checkout.isPending ? checkout.variables : null;
  const bankDebitLabel = t("parent.fees.bankDebitProvider", "Bank debit");
  const providerHintLabels: PaymentProviderHintLabels = {
    paypal: t("parent.fees.paypalProviderHint", "PayPal checkout"),
    ach: t("parent.fees.achProviderHint", "ACH bank debit"),
    card: t("parent.fees.cardProviderHint", "Secure card checkout"),
  };

  async function startCheckout(fee: ParentFee, provider: PaymentProviderId) {
    setCheckoutError(null);
    try {
      const session = await checkout.mutateAsync({
        invoiceId: fee.id,
        provider,
      });

      if (typeof window !== "undefined") {
        window.location.assign(session.checkout_url);
      }
    } catch (error) {
      setCheckoutError(
        getErrorMessage(
          error instanceof Error ? error : null,
          t(
            "parent.fees.checkoutErrorDescription",
            "Checkout could not be started. Retry with another configured payment method.",
          ),
        ),
      );
    }
  }

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.fees.errorTitle", "Fees unavailable")}
        description={t(
          "parent.fees.errorDescription",
          "Your family's billing records could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => refetch()}
        tone="rose"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-rose-600 to-red-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <CreditCard className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Outstanding Fees</h1>
              <p className="text-rose-200 text-xs">
                {pending.length} unpaid invoice{pending.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              label: "Total Owed",
              value: formatMoney(totalOwed),
              bg:
                totalOwed > 0
                  ? "bg-linear-to-br from-red-50 to-white"
                  : "bg-linear-to-br from-emerald-50 to-white",
              iconBg: totalOwed > 0 ? "bg-red-400" : "bg-emerald-500",
              text: totalOwed > 0 ? "text-red-600" : "text-emerald-700",
              icon: <DollarSign className="w-5 h-5" />,
            },
            {
              label: "Pending Invoices",
              value: String(pending.length),
              bg: "bg-linear-to-br from-amber-50 to-white",
              iconBg: "bg-amber-400",
              text: "text-amber-700",
              icon: <FileText className="w-5 h-5" />,
            },
            {
              label: "Overdue",
              value: String(overdue.length),
              bg:
                overdue.length > 0
                  ? "bg-linear-to-br from-red-50 to-white"
                  : "bg-linear-to-br from-emerald-50 to-white",
              iconBg: overdue.length > 0 ? "bg-red-400" : "bg-emerald-500",
              text: overdue.length > 0 ? "text-red-600" : "text-emerald-700",
              icon: <AlertCircle className="w-5 h-5" />,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className={`${kpi.bg} rounded-2xl border border-gray-100 p-4 flex items-center gap-3`}
            >
              <div
                className={`w-10 h-10 ${kpi.iconBg} rounded-xl flex items-center justify-center text-white shrink-0`}
              >
                {kpi.icon}
              </div>
              <div>
                <p className={`text-xl font-black ${kpi.text}`}>{kpi.value}</p>
                <p className="text-xs text-gray-400">{kpi.label}</p>
              </div>
            </div>
          ))}
        </div>

        {checkoutError ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-bold">
                  {t("parent.fees.checkoutErrorTitle", "Checkout failed")}
                </p>
                <p className="mt-1 text-xs text-red-600">{checkoutError}</p>
              </div>
            </div>
          </div>
        ) : null}

        {paymentProvidersQuery.isError ? (
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">
                    {t("parent.fees.providersErrorTitle", "Online checkout unavailable")}
                  </p>
                  <p className="mt-1 text-xs text-amber-700">
                    {t(
                      "parent.fees.providersErrorDescription",
                      "Payment provider status could not be loaded. Your invoice list is still available.",
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => paymentProvidersQuery.refetch()}
                disabled={paymentProvidersQuery.isFetching}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCcw
                  className={`h-3.5 w-3.5 ${paymentProvidersQuery.isFetching ? "animate-spin" : ""}`}
                />
                {t("common.retry", "Retry")}
              </button>
            </div>
          </div>
        ) : null}

        {pending.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-emerald-700 font-bold text-lg">All fees paid!</p>
            <p className="text-emerald-500 text-sm">No outstanding balance</p>
            <button
              type="button"
              onClick={() => navigate("/p/fees/history")}
              className="mt-4 text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
            >
              View payment history -&gt;
            </button>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-700">Unpaid Invoices</h2>
              <button
                type="button"
                onClick={() => navigate("/p/fees/history")}
                className="text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
              >
                View history -&gt;
              </button>
            </div>

            <div className="divide-y divide-gray-50">
              {pending.map((fee) => {
                const sty = statusStyle(fee.status);
                const overdueDays = daysOverdue(fee.due_date ?? null);
                const isReallyOverdue = overdueDays > 0 && fee.status !== "paid";

                return (
                  <div
                    key={fee.id}
                    className={`px-5 py-3.5 flex items-start gap-3 ${isReallyOverdue ? "bg-red-50/30" : ""}`}
                  >
                    <div
                      className={`w-9 h-9 ${sty.bg} rounded-xl flex items-center justify-center shrink-0 mt-0.5`}
                    >
                      <FileText className={`w-4 h-4 ${sty.text}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-gray-900">{fee.type}</p>
                          <p className="text-xs text-gray-400">{fee.invoice_number}</p>
                          {fee.student_name ? (
                            <p className="text-xs text-gray-400">{fee.student_name}</p>
                          ) : null}
                        </div>
                        <div className="text-end shrink-0">
                          <p className="text-base font-black text-gray-900">
                            {formatMoney(getParentFeeBalance(fee))}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sty.badge}`}
                          >
                            {fee.status}
                          </span>
                        </div>
                      </div>
                      {fee.due_date ? (
                        <p
                          className={`text-xs mt-1 ${isReallyOverdue ? "text-red-500 font-semibold" : "text-gray-400"}`}
                        >
                          {isReallyOverdue
                            ? `${overdueDays} day${overdueDays !== 1 ? "s" : ""} overdue`
                            : `Due: ${new Date(fee.due_date).toLocaleDateString()}`}
                        </p>
                      ) : null}
                      <div className="mt-3 rounded-2xl border border-gray-100 bg-gray-50/70 p-3">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                          <div className="flex items-start gap-2">
                            <Wallet className="mt-0.5 h-4 w-4 text-emerald-600" />
                            <div>
                              <p className="text-xs font-bold text-gray-800">
                                {t("parent.fees.checkoutTitle", "Online checkout")}
                              </p>
                              <p className="mt-0.5 text-xs text-gray-500">
                                {paymentProvidersQuery.isLoading
                                  ? t(
                                      "parent.fees.providersLoading",
                                      "Checking configured payment providers...",
                                    )
                                  : readyProviders.length > 0
                                    ? t(
                                        "parent.fees.checkoutDescription",
                                        "Choose a configured payment provider for this invoice.",
                                      )
                                    : t(
                                        "parent.fees.noReadyProviders",
                                        "No online payment provider is currently configured.",
                                      )}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {paymentProvidersQuery.isLoading ? (
                              <div className="h-9 w-32 animate-pulse rounded-xl bg-white" />
                            ) : null}
                            {readyProviders.map((provider) => {
                              const isThisCheckout =
                                activeCheckout?.invoiceId === fee.id &&
                                activeCheckout.provider === provider.id;
                              return (
                                <button
                                  key={provider.id}
                                  type="button"
                                  onClick={() => startCheckout(fee, provider.id)}
                                  disabled={checkout.isPending}
                                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                                  title={paymentProviderHint(provider, providerHintLabels)}
                                >
                                  {isThisCheckout ? (
                                    <RefreshCcw className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  )}
                                  {t("parent.fees.payWithProvider", {
                                    defaultValue: "Pay with {{provider}}",
                                    provider: paymentProviderLabel(provider, bankDebitLabel),
                                  })}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {unavailableProviders.length > 0 ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {unavailableProviders.map((provider) => (
                              <span
                                key={provider.id}
                                className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-gray-500"
                                title={provider.message}
                              >
                                {t("parent.fees.providerUnavailable", {
                                  defaultValue: "{{provider}} unavailable",
                                  provider: paymentProviderLabel(provider, bankDebitLabel),
                                })}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FeeHistory() {
  const { t } = useTranslation();
  const { data: payments = [], isError, isFetching, isLoading, refetch } = useParentFeePayments();
  const location = useLocation();
  const paymentId = useMemo(
    () => new URLSearchParams(location.search).get("payment"),
    [location.search],
  );
  const paymentStatusQuery = useParentPaymentStatus(paymentId);

  const sorted = useMemo(
    () =>
      [...payments].sort(
        (a, b) =>
          new Date(getParentPaymentRecordedAt(b)).getTime() -
          new Date(getParentPaymentRecordedAt(a)).getTime(),
      ),
    [payments],
  );

  const totalPaid = useMemo(
    () =>
      payments
        .filter((payment) => payment.status === "completed")
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0),
    [payments],
  );
  const totalCurrency =
    payments.find((payment) => payment.status === "completed")?.currency ?? "USD";

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.fees.paymentsErrorTitle", "Payment history unavailable")}
        description={t(
          "parent.fees.paymentsErrorDescription",
          "Your family's payment records could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => refetch()}
        tone="rose"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center shadow-sm">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Payment History</h1>
              <p className="text-xs text-gray-400">{payments.length} records</p>
            </div>
          </div>
          {totalPaid > 0 ? (
            <div className="bg-emerald-50 rounded-xl px-4 py-2 text-center">
              <p className="text-xs text-gray-400">Total paid</p>
              <p className="text-base font-black text-emerald-600">
                {formatMoney(totalPaid, totalCurrency)}
              </p>
            </div>
          ) : null}
        </div>

        {paymentId ? (
          <div className="rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3">
            {paymentStatusQuery.isLoading ? (
              <div className="flex items-center gap-2 text-sm font-semibold text-sky-700">
                <RefreshCcw className="h-4 w-4 animate-spin" />
                {t("parent.fees.paymentStatusLoading", "Checking payment status...")}
              </div>
            ) : paymentStatusQuery.isError ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-bold text-amber-800">
                      {t("parent.fees.paymentStatusErrorTitle", "Payment status unavailable")}
                    </p>
                    <p className="mt-1 text-xs text-amber-700">
                      {getErrorMessage(
                        paymentStatusQuery.error,
                        t(
                          "parent.fees.paymentStatusErrorDescription",
                          "Retry the status check before contacting the school finance office.",
                        ),
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => paymentStatusQuery.refetch()}
                  disabled={paymentStatusQuery.isFetching}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCcw
                    className={`h-3.5 w-3.5 ${paymentStatusQuery.isFetching ? "animate-spin" : ""}`}
                  />
                  {t("common.retry", "Retry")}
                </button>
              </div>
            ) : paymentStatusQuery.data ? (
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  <div>
                    <p className="text-sm font-bold text-sky-900">
                      {t("parent.fees.paymentStatusTitle", "Latest payment status")}
                    </p>
                    <p className="mt-1 text-xs text-sky-700">
                      {t("parent.fees.paymentStatusDescription", {
                        defaultValue: "{{method}} payment for {{amount}} is currently {{status}}.",
                        amount: formatMoney(
                          paymentStatusQuery.data.amount,
                          paymentStatusQuery.data.currency,
                        ),
                        method: paymentStatusQuery.data.method.toUpperCase(),
                        status: paymentStatusQuery.data.status,
                      })}
                    </p>
                  </div>
                </div>
                <span
                  className={`self-start rounded-full px-3 py-1 text-xs font-bold md:self-auto ${
                    statusStyle(paymentStatusQuery.data.status).badge
                  }`}
                >
                  {paymentStatusQuery.data.status}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-gray-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
              <FileText className="w-7 h-7 text-gray-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">No payment records yet</p>
            <p className="text-xs text-gray-400">Completed payments will appear here</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-50 bg-linear-to-r from-gray-50 to-white">
                  <th className="text-start px-5 py-3 text-xs font-semibold text-gray-400">
                    Invoice
                  </th>
                  <th className="text-start px-3 py-3 text-xs font-semibold text-gray-400">
                    Method
                  </th>
                  <th className="text-start px-3 py-3 text-xs font-semibold text-gray-400">
                    Student
                  </th>
                  <th className="text-center px-3 py-3 text-xs font-semibold text-gray-400">
                    Status
                  </th>
                  <th className="text-end px-3 py-3 text-xs font-semibold text-gray-400">Date</th>
                  <th className="text-end px-5 py-3 text-xs font-semibold text-gray-400">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sorted.map((payment) => {
                  const sty = statusStyle(payment.status);
                  return (
                    <tr key={payment.id} className="hover:bg-gray-50/50">
                      <td className="px-5 py-3 text-xs text-gray-400 font-mono">
                        {payment.invoice_number ?? "Unlinked"}
                      </td>
                      <td className="px-3 py-3 font-medium text-gray-800">{payment.method}</td>
                      <td className="px-3 py-3 text-gray-500">{payment.student_name ?? "N/A"}</td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${sty.badge}`}
                        >
                          {payment.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-end text-xs text-gray-400">
                        {new Date(getParentPaymentRecordedAt(payment)).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3 text-end font-black text-gray-900">
                        {formatMoney(Number(payment.amount || 0), payment.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const componentMap: Record<string, ComponentType> = {
  outstanding: Outstanding,
  history: FeeHistory,
};

export default function ParentFees() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/fees/outstanding", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
