import {
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Plus,
  RefreshCcw,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  usePaymentSummary,
  usePaymentTransactions,
  useRecordPayment,
  useRefundPayment,
} from "../../../../hooks/admin-school/useAdminPayments";

interface PaymentTransaction {
  id: string;
  invoice_id: string;
  student_id: string;
  amount: number;
  currency: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  status: "pending" | "completed" | "failed" | "refunded";
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  student_name?: string;
}

const STATUS_STYLE: Record<string, string> = {
  completed: "bg-green-50 text-green-700",
  pending: "bg-amber-50 text-amber-600",
  failed: "bg-red-50 text-red-600",
  refunded: "bg-gray-100 text-gray-500",
};

const PAYMENT_METHODS = ["card", "ach", "cash", "check", "other"] as const;

export default function Payments() {
  const { t } = useTranslation();
  const {
    data: transactions = [],
    isLoading,
    isError,
  } = usePaymentTransactions();
  const { data: summary } = usePaymentSummary();
  const recordPayment = useRecordPayment();
  const refundPayment = useRefundPayment();

  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");

  const [invoiceId, setInvoiceId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] =
    useState<(typeof PAYMENT_METHODS)[number]>("card");
  const [gatewayRef, setGatewayRef] = useState("");

  const openCreate = () => {
    setInvoiceId("");
    setStudentId("");
    setAmount("");
    setMethod("card");
    setGatewayRef("");
    setShowModal(true);
  };

  const handleRecord = async () => {
    if (!invoiceId.trim() || !studentId.trim() || !amount) {
      toast.error(t("payments.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      await recordPayment.mutateAsync({
        invoice_id: invoiceId.trim(),
        student_id: studentId.trim(),
        amount: Number(amount),
        method,
        gateway_ref: gatewayRef || undefined,
      });
      toast.success(t("payments.recorded", "Payment recorded"));
      setShowModal(false);
    } catch {
      toast.error(t("payments.record_error", "Could not record payment"));
    }
  };

  const handleRefund = async (id: string) => {
    try {
      await refundPayment.mutateAsync(id);
      toast.success(t("payments.refunded", "Payment refunded"));
    } catch {
      toast.error(t("payments.refund_error", "Could not process refund"));
    }
  };

  const filtered = statusFilter
    ? (transactions as PaymentTransaction[]).filter(
        (t) => t.status === statusFilter,
      )
    : (transactions as PaymentTransaction[]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 p-4 md:p-6"
    >
      <div className="flex flex-col gap-3 shrink-0 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-800">
              {t("payments.title", "Payment Transactions")}
            </h2>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
          >
            <option value="">
              {t("payments.all_statuses", "All Statuses")}
            </option>
            <option value="completed">
              {t("payments.status_completed", "Completed")}
            </option>
            <option value="pending">
              {t("payments.status_pending", "Pending")}
            </option>
            <option value="failed">{t("payments.status_failed", "Failed")}</option>
            <option value="refunded">
              {t("payments.status_refunded", "Refunded")}
            </option>
          </select>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("payments.record_payment", "Record Payment")}
          </button>
        </div>
        {summary ? (
          <SummaryChipStrip
            items={[
              {
                key: "collected",
                label: t("payments.total_collected", "Total Collected"),
                value: `$${summary.total_collected.toLocaleString()}`,
                icon: DollarSign,
                surfaceClassName: "border-emerald-100/80",
                iconContainerClassName:
                  "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
                iconClassName: "text-emerald-600",
              },
              {
                key: "pending",
                label: t("payments.total_pending", "Pending"),
                value: `$${summary.total_pending.toLocaleString()}`,
                icon: Clock,
                surfaceClassName: "border-amber-100/80",
                iconContainerClassName:
                  "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
                iconClassName: "text-amber-600",
              },
              {
                key: "completed",
                label: t("payments.completed_count", "Completed"),
                value: summary.completed_count,
                icon: CheckCircle,
                surfaceClassName: "border-indigo-100/80",
                iconContainerClassName:
                  "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
                iconClassName: "text-indigo-600",
              },
              {
                key: "failed",
                label: t("payments.failed_count", "Failed"),
                value: summary.failed_count,
                icon: XCircle,
                surfaceClassName: "border-red-100/80",
                iconContainerClassName:
                  "from-red-100 via-white to-red-50 shadow-[0_10px_24px_-18px_rgba(239,68,68,0.5)]",
                iconClassName: "text-red-600",
              },
            ]}
          />
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-red-500">
          {t("errors.load_failed", "Failed to load data")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <CreditCard className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("payments.no_transactions", "No transactions found")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto min-h-0">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100 sticky top-0 z-10">
                <tr>
                  {[
                    t("payments.student", "Student"),
                    t("payments.invoice", "Invoice"),
                    t("payments.amount", "Amount"),
                    t("payments.method", "Method"),
                    t("payments.reference", "Reference"),
                    t("payments.status", "Status"),
                    t("payments.date", "Date"),
                    t("payments.actions", "Actions"),
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {tx.student_name || tx.student_id}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{tx.invoice_id}</td>
                    <td className="px-4 py-3 font-semibold text-gray-800">
                      ${tx.amount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-gray-600 capitalize">
                      {tx.method.toUpperCase()}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {tx.gateway_ref || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[tx.status] ?? ""}`}
                      >
                        {tx.status.charAt(0).toUpperCase() + tx.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {tx.processed_at
                        ? new Date(tx.processed_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {tx.status === "completed" && (
                        <button
                          onClick={() => handleRefund(tx.id)}
                          disabled={refundPayment.isPending}
                          title={t("payments.refund", "Refund")}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {t("payments.record_payment", "Record Payment")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("payments.invoice_id", "Invoice ID")} *
                </label>
                <input
                  value={invoiceId}
                  onChange={(e) => setInvoiceId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("payments.student_id", "Student ID")} *
                </label>
                <input
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("payments.amount", "Amount ($)")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("payments.method", "Method")}
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as typeof method)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m
                          .replace("_", " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase())}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("payments.gateway_ref", "Gateway Reference")}
                </label>
                <input
                  value={gatewayRef}
                  onChange={(e) => setGatewayRef(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleRecord}
                disabled={recordPayment.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("payments.save_payment", "Save Payment")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
