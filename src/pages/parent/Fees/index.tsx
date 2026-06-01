import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  FileText,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useParentFeePayments,
  useParentFees,
  type ParentFee,
  type ParentFeePayment,
} from "../../../hooks/parent/useParentFees";
import ParentDataErrorState from "../components/ParentDataErrorState";

type FeeStatus =
  | "paid"
  | "pending"
  | "overdue"
  | "completed"
  | "failed"
  | "refunded"
  | string;

interface StatusStyle {
  bg: string;
  text: string;
  badge: string;
}

function statusStyle(status: FeeStatus): StatusStyle {
  const map: Record<string, StatusStyle> = {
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
  };

  return (
    map[status] ?? {
      bg: "bg-gray-50",
      text: "text-gray-500",
      badge: "bg-gray-100 text-gray-500",
    }
  );
}

function formatMoney(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function feeBalance(fee: ParentFee): number {
  return Math.max(0, Number(fee.balance_due ?? fee.amount ?? 0));
}

function daysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0;
  const diff = Date.now() - new Date(dueDate).getTime();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

function paymentDate(payment: ParentFeePayment): string {
  return payment.processed_at ?? payment.created_at;
}

function Outstanding() {
  const { t } = useTranslation();
  const { data: fees = [], isError, isFetching, isLoading, refetch } =
    useParentFees();
  const navigate = useNavigate();

  const pending = useMemo(
    () => fees.filter((fee) => feeBalance(fee) > 0),
    [fees],
  );

  const totalOwed = useMemo(
    () => pending.reduce((sum, fee) => sum + feeBalance(fee), 0),
    [pending],
  );

  const overdue = useMemo(
    () =>
      pending.filter(
        (fee) =>
          fee.status === "overdue" ||
          (fee.due_date && new Date(fee.due_date) < new Date()),
      ),
    [pending],
  );

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 bg-gray-100 rounded-2xl animate-pulse"
            />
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
        onRetry={() => void refetch()}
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
              <h2 className="text-sm font-bold text-gray-700">
                Unpaid Invoices
              </h2>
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
                const isReallyOverdue =
                  overdueDays > 0 && fee.status !== "paid";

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
                          <p className="text-sm font-bold text-gray-900">
                            {fee.type}
                          </p>
                          <p className="text-xs text-gray-400">
                            {fee.invoice_number}
                          </p>
                          {fee.student_name ? (
                            <p className="text-xs text-gray-400">
                              {fee.student_name}
                            </p>
                          ) : null}
                        </div>
                        <div className="text-end shrink-0">
                          <p className="text-base font-black text-gray-900">
                            {formatMoney(feeBalance(fee))}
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
  const {
    data: payments = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentFeePayments();

  const sorted = useMemo(
    () =>
      [...payments].sort(
        (a, b) =>
          new Date(paymentDate(b)).getTime() -
          new Date(paymentDate(a)).getTime(),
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
    payments.find((payment) => payment.status === "completed")?.currency ??
    "USD";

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
        onRetry={() => void refetch()}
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
              <h1 className="text-lg font-black text-gray-900">
                Payment History
              </h1>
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

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-16 bg-gray-100 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-gray-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
              <FileText className="w-7 h-7 text-gray-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No payment records yet
            </p>
            <p className="text-xs text-gray-400">
              Completed payments will appear here
            </p>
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
                  <th className="text-end px-3 py-3 text-xs font-semibold text-gray-400">
                    Date
                  </th>
                  <th className="text-end px-5 py-3 text-xs font-semibold text-gray-400">
                    Amount
                  </th>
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
                      <td className="px-3 py-3 font-medium text-gray-800">
                        {payment.method}
                      </td>
                      <td className="px-3 py-3 text-gray-500">
                        {payment.student_name ?? "N/A"}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${sty.badge}`}
                        >
                          {payment.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-end text-xs text-gray-400">
                        {new Date(paymentDate(payment)).toLocaleDateString()}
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
