import {
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Loader2,
  Plus,
  RefreshCcw,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminPaymentMethods,
  adminPaymentStatuses,
  type AdminPaymentMethod,
  type AdminPaymentStatus,
} from "../../../../../shared/admin-payments";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  usePaymentSummary,
  usePaymentTransactions,
  useRecordPayment,
  useRefundPayment,
} from "../../../../hooks/admin-school/useAdminPayments";
import {
  useInvoices,
  type Invoice,
} from "../../../../hooks/admin-school/useInvoices";
import { useStudents } from "../../../../hooks/admin-school/useStudents";

const STATUS_STYLE: Record<AdminPaymentStatus, string> = {
  completed: "bg-green-50 text-green-700",
  pending: "bg-amber-50 text-amber-600",
  failed: "bg-red-50 text-red-600",
  refunded: "bg-gray-100 text-gray-500",
};

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
}

function isPaymentMethod(value: string): value is AdminPaymentMethod {
  return adminPaymentMethods.some((method) => method === value);
}

function isPaymentStatus(value: string): value is AdminPaymentStatus {
  return adminPaymentStatuses.some((status) => status === value);
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function Payments() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AdminPaymentStatus | "">("");
  const [methodFilter, setMethodFilter] = useState<AdminPaymentMethod | "">("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<AdminPaymentMethod>("card");
  const [gatewayRef, setGatewayRef] = useState("");

  const paymentFilters = useMemo(
    () => ({
      status: statusFilter || undefined,
      method: methodFilter || undefined,
    }),
    [methodFilter, statusFilter],
  );

  const {
    data: transactions = [],
    isLoading,
    isError,
    refetch,
  } = usePaymentTransactions(paymentFilters);
  const {
    data: summary,
    isError: isSummaryError,
    refetch: refetchSummary,
  } = usePaymentSummary();
  const { data: students = [], isLoading: studentsLoading, isError: studentsError } =
    useStudents();
  const { data: invoices = [], isLoading: invoicesLoading, isError: invoicesError } =
    useInvoices({ type: "sent", limit: 100 });
  const recordPayment = useRecordPayment();
  const refundPayment = useRefundPayment();

  const money = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );

  const invoiceOptions = useMemo(
    () =>
      invoices.filter(
        (invoice) =>
          invoice.student_id &&
          invoice.status !== "cancelled" &&
          (!selectedStudentId || invoice.student_id === selectedStudentId),
      ),
    [invoices, selectedStudentId],
  );

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => invoice.id === selectedInvoiceId) ?? null,
    [invoices, selectedInvoiceId],
  );

  const openCreate = () => {
    setSelectedInvoiceId("");
    setSelectedStudentId("");
    setAmount("");
    setMethod("card");
    setGatewayRef("");
    setShowModal(true);
  };

  const closeCreate = () => {
    setShowModal(false);
  };

  const handleStudentChange = (studentId: string) => {
    setSelectedStudentId(studentId);
    setSelectedInvoiceId("");
    setAmount("");
  };

  const handleInvoiceChange = (invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    const invoice = invoices.find((item) => item.id === invoiceId);
    if (invoice?.student_id) {
      setSelectedStudentId(invoice.student_id);
      setAmount(String(invoice.amount));
    } else {
      setAmount("");
    }
  };

  const handleRecord = async () => {
    const parsedAmount = Number(amount);
    if (!selectedStudentId || !selectedInvoiceId || !Number.isFinite(parsedAmount)) {
      toast.error(t("payments.fill_required", "Fill in all required fields"));
      return;
    }
    if (parsedAmount <= 0) {
      toast.error(t("payments.amount_required", "Enter a positive amount"));
      return;
    }

    try {
      await recordPayment.mutateAsync({
        invoice_id: selectedInvoiceId,
        student_id: selectedStudentId,
        amount: parsedAmount,
        method,
        gateway_ref: gatewayRef.trim() || undefined,
      });
      toast.success(t("payments.recorded", "Payment recorded"));
      closeCreate();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("payments.record_error", "Could not record payment"),
        ),
      );
    }
  };

  const handleRefund = async (id: string) => {
    try {
      await refundPayment.mutateAsync(id);
      toast.success(t("payments.refunded", "Payment refunded"));
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("payments.refund_error", "Could not process refund"),
        ),
      );
    }
  };

  const statusLabel = (status: AdminPaymentStatus) =>
    t(`payments.status.${status}`, titleCase(status));
  const methodLabel = (paymentMethod: AdminPaymentMethod) =>
    t(`payments.method.${paymentMethod}`, titleCase(paymentMethod));

  const formatInvoiceLabel = (invoice: Invoice) => {
    const student = students.find((item) => item.id === invoice.student_id);
    const studentLabel = student?.name ?? invoice.student_name ?? invoice.student_id;
    return `${invoice.invoice_number} - ${studentLabel} - ${money.format(invoice.amount)}`;
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2
          className="w-8 h-8 animate-spin text-indigo-500"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t("payments.load_failed", "Failed to load payment data")}
        onRetry={() => void refetch()}
      />
    );
  }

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
            onChange={(event) => {
              const nextValue = event.target.value;
              setStatusFilter(
                nextValue && isPaymentStatus(nextValue) ? nextValue : "",
              );
            }}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
          >
            <option value="">
              {t("payments.all_statuses", "All Statuses")}
            </option>
            {adminPaymentStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
          <select
            value={methodFilter}
            onChange={(event) => {
              const nextValue = event.target.value;
              setMethodFilter(
                nextValue && isPaymentMethod(nextValue) ? nextValue : "",
              );
            }}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
          >
            <option value="">
              {t("payments.all_methods", "All Methods")}
            </option>
            {adminPaymentMethods.map((paymentMethod) => (
              <option key={paymentMethod} value={paymentMethod}>
                {methodLabel(paymentMethod)}
              </option>
            ))}
          </select>
          <button
            type="button"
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
                value: money.format(summary.total_collected),
                icon: DollarSign,
                surfaceClassName: "border-emerald-100/80",
                iconContainerClassName:
                  "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
                iconClassName: "text-emerald-600",
              },
              {
                key: "pending",
                label: t("payments.total_pending", "Pending"),
                value: money.format(summary.total_pending),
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

      {isSummaryError && (
        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t("payments.summary_load_failed", "Failed to load payment summary.")}
          <button
            type="button"
            onClick={() => void refetchSummary()}
            className="ms-2 font-semibold underline"
          >
            {t("common.retry", "Retry")}
          </button>
        </div>
      )}

      {transactions.length === 0 ? (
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
                    t("payments.method_label", "Method"),
                    t("payments.reference", "Reference"),
                    t("payments.status_label", "Status"),
                    t("payments.date", "Date"),
                    t("payments.actions", "Actions"),
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {tx.student_name ?? tx.student_id}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {tx.invoice_number ??
                        tx.invoice_id ??
                        t("common.not_available", "-")}
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-800">
                      {money.format(tx.amount)}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {methodLabel(tx.method)}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {tx.gateway_ref || t("common.not_available", "-")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[tx.status]}`}
                      >
                        {statusLabel(tx.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {tx.processed_at
                        ? new Date(tx.processed_at).toLocaleDateString()
                        : t("common.not_available", "-")}
                    </td>
                    <td className="px-4 py-3">
                      {tx.status === "completed" && (
                        <button
                          type="button"
                          onClick={() => void handleRefund(tx.id)}
                          disabled={refundPayment.isPending}
                          title={t("payments.refund", "Refund")}
                          aria-label={t("payments.refund", "Refund")}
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

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {t("payments.record_payment", "Record Payment")}
              </h3>
              <button
                type="button"
                onClick={closeCreate}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              {(studentsError || invoicesError) && (
                <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {t(
                    "payments.selectors_load_failed",
                    "Failed to load students or invoices.",
                  )}
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("payments.student", "Student")} *
                </label>
                <select
                  value={selectedStudentId}
                  disabled={studentsLoading || students.length === 0}
                  onChange={(event) => handleStudentChange(event.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                >
                  <option value="">
                    {studentsLoading
                      ? t("common.loading", "Loading...")
                      : t("payments.select_student", "Select student")}
                  </option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                      {student.grade ? ` - ${student.grade}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("payments.invoice", "Invoice")} *
                </label>
                <select
                  value={selectedInvoiceId}
                  disabled={invoicesLoading || invoiceOptions.length === 0}
                  onChange={(event) => handleInvoiceChange(event.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                >
                  <option value="">
                    {invoicesLoading
                      ? t("common.loading", "Loading...")
                      : t("payments.select_invoice", "Select invoice")}
                  </option>
                  {invoiceOptions.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      {formatInvoiceLabel(invoice)}
                    </option>
                  ))}
                </select>
                {selectedStudentId && invoiceOptions.length === 0 && (
                  <p className="mt-1 text-xs text-gray-400">
                    {t(
                      "payments.no_student_invoices",
                      "No payable invoices for this student.",
                    )}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("payments.amount", "Amount")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("payments.method_label", "Method")}
                  </label>
                  <select
                    value={method}
                    onChange={(event) => {
                      if (isPaymentMethod(event.target.value)) {
                        setMethod(event.target.value);
                      }
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {adminPaymentMethods.map((paymentMethod) => (
                      <option key={paymentMethod} value={paymentMethod}>
                        {methodLabel(paymentMethod)}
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
                  onChange={(event) => setGatewayRef(event.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              {selectedInvoice && (
                <p className="rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                  {t("payments.selected_invoice_amount", {
                    defaultValue: "Invoice amount: {{amount}}",
                    amount: money.format(selectedInvoice.amount),
                  })}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={closeCreate}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => void handleRecord()}
                disabled={
                  recordPayment.isPending ||
                  !selectedInvoiceId ||
                  !selectedStudentId ||
                  !amount
                }
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {recordPayment.isPending
                  ? t("common.saving", "Saving...")
                  : t("payments.save_payment", "Save Payment")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
