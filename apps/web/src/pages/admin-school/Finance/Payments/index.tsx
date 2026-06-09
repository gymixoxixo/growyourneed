import {
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Loader2,
  Plus,
  Receipt,
  RefreshCcw,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { AdminPaymentMethod, AdminPaymentStatus } from "../../../../../shared/admin-payments";
import { adminPaymentMethods, adminPaymentStatuses } from "../../../../../shared/admin-payments";
import type { AdminStudent } from "../../../../../shared/admin-students";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type PaymentTransaction,
  type ReconciliationPayment,
  usePaymentReconciliation,
  usePaymentSummary,
  usePaymentTransactions,
  useRecordPayment,
  useRefundPayment,
} from "../../../../hooks/admin-school/useAdminPayments";
import { type Invoice, useInvoices } from "../../../../hooks/admin-school/useInvoices";
import { useStudents } from "../../../../hooks/admin-school/useStudents";

const STATUS_STYLE: Record<AdminPaymentStatus, string> = {
  completed: "bg-green-50 text-green-700",
  pending: "bg-amber-50 text-amber-600",
  failed: "bg-red-50 text-red-600",
  refunded: "bg-gray-100 text-gray-500",
};

const paymentFieldIds = {
  student: "payment-student",
  invoice: "payment-invoice",
  amount: "payment-amount",
  method: "payment-method",
  gatewayRef: "payment-gateway-reference",
} as const;

const refundFieldIds = {
  amount: "payment-refund-amount",
  reason: "payment-refund-reason",
} as const;

type Translation = ReturnType<typeof useTranslation>["t"];
type IconComponent = typeof CreditCard;

type PaymentFormState = {
  amount: string;
  gatewayRef: string;
  method: AdminPaymentMethod;
  selectedInvoiceId: string;
  selectedStudentId: string;
};

type RefundFormState = {
  amount: string;
  reason: string;
  target: PaymentTransaction | null;
};

type PaymentLabels = {
  method: (method: AdminPaymentMethod) => string;
  status: (status: AdminPaymentStatus) => string;
};

const emptyPaymentForm: PaymentFormState = {
  amount: "",
  gatewayRef: "",
  method: "card",
  selectedInvoiceId: "",
  selectedStudentId: "",
};

const emptyRefundForm: RefundFormState = {
  amount: "",
  reason: "",
  target: null,
};

export default function Payments() {
  const controller = usePaymentsController();

  if (controller.data.isLoading) return <PaymentsLoading t={controller.t} />;
  if (controller.data.isError) return <PaymentsError controller={controller} />;

  return <PaymentsView controller={controller} />;
}

function usePaymentsController() {
  const { t } = useTranslation();
  const money = useMemo(() => createMoneyFormatter(), []);
  const labels = useMemo(() => createPaymentLabels(t), [t]);
  const ui = usePaymentUiState();
  const data = usePaymentData(ui.statusFilter, ui.methodFilter, ui.paymentForm);
  const actions = usePaymentActions({ data, money, t, ui });

  return { actions, data, labels, money, t, ui };
}

function usePaymentUiState() {
  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AdminPaymentStatus | "">("");
  const [methodFilter, setMethodFilter] = useState<AdminPaymentMethod | "">("");
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(emptyPaymentForm);
  const [refundForm, setRefundForm] = useState<RefundFormState>(emptyRefundForm);
  const setPaymentField = createFieldSetter(setPaymentForm);
  const setRefundField = createFieldSetter(setRefundForm);
  const openCreate = () => {
    setPaymentForm(emptyPaymentForm);
    setShowModal(true);
  };
  const openRefund = (transaction: PaymentTransaction) => {
    setRefundForm({
      amount: String(transaction.amount),
      reason: transaction.refund_reason ?? "",
      target: transaction,
    });
  };

  return {
    closeCreate: () => setShowModal(false),
    methodFilter,
    openCreate,
    openRefund,
    paymentForm,
    refundForm,
    setMethodFilter,
    setPaymentField,
    setRefundField,
    setRefundForm,
    setStatusFilter,
    showModal,
    statusFilter,
  };
}

function usePaymentData(
  statusFilter: AdminPaymentStatus | "",
  methodFilter: AdminPaymentMethod | "",
  form: PaymentFormState,
) {
  const paymentFilters = useMemo(
    () => getPaymentFilters(statusFilter, methodFilter),
    [methodFilter, statusFilter],
  );
  const transactionsQuery = usePaymentTransactions(paymentFilters);
  const summaryQuery = usePaymentSummary();
  const reconciliationQuery = usePaymentReconciliation();
  const studentsQuery = useStudents();
  const invoicesQuery = useInvoices({ type: "sent", limit: 100 });
  const invoices = invoicesQuery.data ?? [];
  const students = studentsQuery.data ?? [];
  const invoiceOptions = useMemo(
    () => getInvoiceOptions(invoices, form.selectedStudentId),
    [invoices, form.selectedStudentId],
  );
  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => invoice.id === form.selectedInvoiceId) ?? null,
    [invoices, form.selectedInvoiceId],
  );

  return {
    invoiceOptions,
    invoices,
    invoicesError: invoicesQuery.isError,
    invoicesLoading: invoicesQuery.isLoading,
    isError: transactionsQuery.isError,
    isLoading: transactionsQuery.isLoading,
    reconciliationError: reconciliationQuery.isError,
    reconciliationFetching: reconciliationQuery.isFetching,
    reconciliationRows: reconciliationQuery.data ?? [],
    refetch: transactionsQuery.refetch,
    refetchReconciliation: reconciliationQuery.refetch,
    refetchSummary: summaryQuery.refetch,
    selectedInvoice,
    students,
    studentsError: studentsQuery.isError,
    studentsLoading: studentsQuery.isLoading,
    summary: summaryQuery.data,
    summaryError: summaryQuery.isError,
    transactions: transactionsQuery.data ?? [],
  };
}

type PaymentsController = ReturnType<typeof usePaymentsController>;
type PaymentUiState = ReturnType<typeof usePaymentUiState>;
type PaymentData = ReturnType<typeof usePaymentData>;

function usePaymentActions(params: {
  data: PaymentData;
  money: Intl.NumberFormat;
  t: Translation;
  ui: PaymentUiState;
}) {
  const recordPayment = useRecordPayment();
  const refundPayment = useRefundPayment();
  const selectStudent = (studentId: string) => resetPaymentSelection(params.ui, studentId);
  const selectInvoice = (invoiceId: string) =>
    applyInvoiceSelection(params.ui, params.data.invoices, invoiceId);
  const closeRefund = () => {
    if (!refundPayment.isPending) params.ui.setRefundForm(emptyRefundForm);
  };
  const record = async () =>
    recordPaymentTransaction({ mutation: recordPayment, t: params.t, ui: params.ui });
  const refund = async () =>
    refundPaymentTransaction({ closeRefund, mutation: refundPayment, t: params.t, ui: params.ui });
  const formatInvoiceLabel = (invoice: Invoice) =>
    getInvoiceLabel(invoice, params.data.students, params.money);
  const retrySummary = () => {
    params.data.refetchSummary();
  };
  const retryReconciliation = () => {
    params.data.refetchReconciliation();
  };

  return {
    closeRefund,
    formatInvoiceLabel,
    record,
    recordPayment,
    refund,
    refundPayment,
    retryReconciliation,
    retrySummary,
    selectInvoice,
    selectStudent,
  };
}

function PaymentsView({ controller }: { controller: PaymentsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 p-4 md:p-6"
    >
      <PaymentsHeader controller={controller} />
      <PaymentSummaryError controller={controller} />
      <PaymentTransactionsSection controller={controller} />
      <PaymentReconciliationSection controller={controller} />
      {controller.ui.showModal ? <RecordPaymentModal controller={controller} /> : null}
      {controller.ui.refundForm.target ? <RefundPaymentModal controller={controller} /> : null}
    </motion.div>
  );
}

function PaymentsHeader({ controller }: { controller: PaymentsController }) {
  return (
    <div className="flex flex-col gap-3 shrink-0 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {controller.t("payments.title", "Payment Transactions")}
          </h2>
        </div>
        <PaymentStatusFilter controller={controller} />
        <PaymentMethodFilter controller={controller} />
        <button
          type="button"
          onClick={controller.ui.openCreate}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {controller.t("payments.record_payment", "Record Payment")}
        </button>
      </div>
      <PaymentSummaryStrip controller={controller} />
    </div>
  );
}

function PaymentStatusFilter({ controller }: { controller: PaymentsController }) {
  return (
    <select
      aria-label={controller.t("payments.status_filter", "Filter payments by status")}
      value={controller.ui.statusFilter}
      onChange={(event) =>
        controller.ui.setStatusFilter(getPaymentStatusFilter(event.target.value))
      }
      className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
    >
      <option value="">{controller.t("payments.all_statuses", "All Statuses")}</option>
      {adminPaymentStatuses.map((status) => (
        <option key={status} value={status}>
          {controller.labels.status(status)}
        </option>
      ))}
    </select>
  );
}

function PaymentMethodFilter({ controller }: { controller: PaymentsController }) {
  return (
    <select
      aria-label={controller.t("payments.method_filter", "Filter payments by method")}
      value={controller.ui.methodFilter}
      onChange={(event) =>
        controller.ui.setMethodFilter(getPaymentMethodFilter(event.target.value))
      }
      className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
    >
      <option value="">{controller.t("payments.all_methods", "All Methods")}</option>
      {adminPaymentMethods.map((method) => (
        <option key={method} value={method}>
          {controller.labels.method(method)}
        </option>
      ))}
    </select>
  );
}

function PaymentSummaryStrip({ controller }: { controller: PaymentsController }) {
  if (!controller.data.summary) return null;
  return <SummaryChipStrip items={buildSummaryItems(controller)} />;
}

function PaymentSummaryError({ controller }: { controller: PaymentsController }) {
  if (!controller.data.summaryError) return null;
  return (
    <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
      {controller.t("payments.summary_load_failed", "Failed to load payment summary.")}
      <button
        type="button"
        onClick={controller.actions.retrySummary}
        className="ms-2 font-semibold underline"
      >
        {controller.t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function PaymentTransactionsSection({ controller }: { controller: PaymentsController }) {
  if (controller.data.transactions.length === 0) return <PaymentsEmpty controller={controller} />;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-auto min-h-0">
        <table className="w-full text-sm">
          <PaymentTransactionsHead controller={controller} />
          <tbody className="divide-y divide-gray-50">
            {controller.data.transactions.map((transaction) => (
              <PaymentTransactionRow
                key={transaction.id}
                controller={controller}
                transaction={transaction}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PaymentsEmpty({ controller }: { controller: PaymentsController }) {
  return (
    <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
      <CreditCard className="w-10 h-10 text-gray-200" />
      <p className="text-sm">{controller.t("payments.no_transactions", "No transactions found")}</p>
    </div>
  );
}

function PaymentTransactionsHead({ controller }: { controller: PaymentsController }) {
  return <TableHead headings={getTransactionHeadings(controller.t)} />;
}

function PaymentTransactionRow({
  controller,
  transaction,
}: {
  controller: PaymentsController;
  transaction: PaymentTransaction;
}) {
  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-800">
        {transaction.student_name ?? transaction.student_id}
      </td>
      <td className="px-4 py-3 text-gray-600">
        {transaction.invoice_number ??
          transaction.invoice_id ??
          controller.t("common.not_available", "-")}
      </td>
      <td className="px-4 py-3 font-semibold text-gray-800">
        {controller.money.format(transaction.amount)}
      </td>
      <td className="px-4 py-3 text-gray-600">{controller.labels.method(transaction.method)}</td>
      <td className="px-4 py-3 text-gray-500">
        {transaction.provider ?? controller.t("payments.offline_provider", "Offline")}
      </td>
      <td className="px-4 py-3 text-gray-500">{getPaymentReference(transaction, controller.t)}</td>
      <td className="px-4 py-3">
        <PaymentStatusBadge labels={controller.labels} status={transaction.status} />
      </td>
      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
        {formatDate(transaction.processed_at, controller.t)}
      </td>
      <td className="px-4 py-3">
        <RefundAction controller={controller} transaction={transaction} />
      </td>
    </tr>
  );
}

function RefundAction({
  controller,
  transaction,
}: {
  controller: PaymentsController;
  transaction: PaymentTransaction;
}) {
  if (transaction.status !== "completed") return null;
  return (
    <button
      type="button"
      onClick={() => controller.ui.openRefund(transaction)}
      disabled={controller.actions.refundPayment.isPending}
      title={controller.t("payments.refund", "Refund")}
      aria-label={controller.t("payments.refund", "Refund")}
      className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer disabled:opacity-50"
    >
      <RefreshCcw className="w-3.5 h-3.5" />
    </button>
  );
}

function PaymentReconciliationSection({ controller }: { controller: PaymentsController }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm shrink-0 overflow-hidden">
      <ReconciliationHeader controller={controller} />
      <ReconciliationBody controller={controller} />
    </div>
  );
}

function ReconciliationHeader({ controller }: { controller: PaymentsController }) {
  return (
    <div className="flex flex-col gap-2 border-b border-gray-100 px-4 py-3 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-2">
        <Receipt className="h-4 w-4 text-indigo-600" />
        <h3 className="text-sm font-semibold text-gray-800">
          {controller.t("payments.reconciliation_title", "Payment Reconciliation")}
        </h3>
      </div>
      <button
        type="button"
        onClick={controller.actions.retryReconciliation}
        disabled={controller.data.reconciliationFetching}
        className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-60"
      >
        <RefreshCcw
          className={`h-3.5 w-3.5 ${controller.data.reconciliationFetching ? "animate-spin" : ""}`}
        />
        {controller.t("common.refresh", "Refresh")}
      </button>
    </div>
  );
}

function ReconciliationBody({ controller }: { controller: PaymentsController }) {
  if (controller.data.reconciliationError) {
    return (
      <div className="px-4 py-4 text-sm text-red-600">
        {controller.t("payments.reconciliation_load_failed", "Failed to load reconciliation rows.")}
      </div>
    );
  }
  if (controller.data.reconciliationRows.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-sm text-gray-400">
        {controller.t("payments.no_reconciliation_rows", "No reconciliation rows found")}
      </div>
    );
  }
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full min-w-[880px] text-sm">
        <TableHead headings={getReconciliationHeadings(controller.t)} />
        <tbody className="divide-y divide-gray-50">
          {controller.data.reconciliationRows.map((row) => (
            <ReconciliationRow key={row.id} controller={controller} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReconciliationRow({
  controller,
  row,
}: {
  controller: PaymentsController;
  row: ReconciliationPayment;
}) {
  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3 font-medium text-gray-800">{row.student_name ?? row.student_id}</td>
      <td className="px-4 py-3 text-gray-600">
        {row.invoice_number ?? row.invoice_id ?? controller.t("common.not_available", "-")}
      </td>
      <td className="px-4 py-3 text-gray-500">
        {row.provider ?? controller.t("payments.offline_provider", "Offline")}
      </td>
      <td className="px-4 py-3 font-semibold text-gray-800">
        {controller.money.format(row.amount)}
      </td>
      <td className="px-4 py-3">
        <PaymentStatusBadge labels={controller.labels} status={row.status} />
      </td>
      <td className="px-4 py-3 text-gray-500">
        {row.refund_provider_id || controller.t("common.not_available", "-")}
      </td>
      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
        {formatDate(row.updated_at, controller.t)}
      </td>
    </tr>
  );
}

function RecordPaymentModal({ controller }: { controller: PaymentsController }) {
  return (
    <ModalShell>
      <ModalHeader
        title={controller.t("payments.record_payment", "Record Payment")}
        onClose={controller.ui.closeCreate}
        t={controller.t}
      />
      <RecordPaymentFields controller={controller} />
      <ModalActions
        disabled={isRecordDisabled(controller)}
        isSaving={controller.actions.recordPayment.isPending}
        onCancel={controller.ui.closeCreate}
        onSave={controller.actions.record}
        saveLabel={controller.t("payments.save_payment", "Save Payment")}
        savingLabel={controller.t("common.saving", "Saving...")}
        t={controller.t}
      />
    </ModalShell>
  );
}

function RecordPaymentFields({ controller }: { controller: PaymentsController }) {
  return (
    <div className="p-6 flex flex-col gap-4">
      <SelectorLoadError controller={controller} />
      <StudentSelect controller={controller} />
      <InvoiceSelect controller={controller} />
      <div className="grid grid-cols-2 gap-3">
        <PaymentAmountField controller={controller} />
        <PaymentMethodField controller={controller} />
      </div>
      <GatewayReferenceField controller={controller} />
      <SelectedInvoiceNote controller={controller} />
    </div>
  );
}

function SelectorLoadError({ controller }: { controller: PaymentsController }) {
  if (!(controller.data.studentsError || controller.data.invoicesError)) return null;
  return (
    <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
      {controller.t("payments.selectors_load_failed", "Failed to load students or invoices.")}
    </div>
  );
}

function StudentSelect({ controller }: { controller: PaymentsController }) {
  return (
    <FormField
      id={paymentFieldIds.student}
      label={`${controller.t("payments.student", "Student")} *`}
    >
      <select
        id={paymentFieldIds.student}
        value={controller.ui.paymentForm.selectedStudentId}
        disabled={controller.data.studentsLoading || controller.data.students.length === 0}
        onChange={(event) => controller.actions.selectStudent(event.target.value)}
        className={inputClass}
      >
        <option value="">
          {controller.data.studentsLoading
            ? controller.t("common.loading", "Loading...")
            : controller.t("payments.select_student", "Select student")}
        </option>
        {controller.data.students.map((student) => (
          <option key={student.id} value={student.id}>
            {formatStudentOption(student)}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function InvoiceSelect({ controller }: { controller: PaymentsController }) {
  return (
    <FormField
      id={paymentFieldIds.invoice}
      label={`${controller.t("payments.invoice", "Invoice")} *`}
    >
      <select
        id={paymentFieldIds.invoice}
        value={controller.ui.paymentForm.selectedInvoiceId}
        disabled={controller.data.invoicesLoading || controller.data.invoiceOptions.length === 0}
        onChange={(event) => controller.actions.selectInvoice(event.target.value)}
        className={inputClass}
      >
        <option value="">
          {controller.data.invoicesLoading
            ? controller.t("common.loading", "Loading...")
            : controller.t("payments.select_invoice", "Select invoice")}
        </option>
        {controller.data.invoiceOptions.map((invoice) => (
          <option key={invoice.id} value={invoice.id}>
            {controller.actions.formatInvoiceLabel(invoice)}
          </option>
        ))}
      </select>
      {controller.ui.paymentForm.selectedStudentId &&
      controller.data.invoiceOptions.length === 0 ? (
        <p className="mt-1 text-xs text-gray-400">
          {controller.t("payments.no_student_invoices", "No payable invoices for this student.")}
        </p>
      ) : null}
    </FormField>
  );
}

function PaymentAmountField({ controller }: { controller: PaymentsController }) {
  return (
    <FormField id={paymentFieldIds.amount} label={`${controller.t("payments.amount", "Amount")} *`}>
      <input
        id={paymentFieldIds.amount}
        type="number"
        min={0}
        step="0.01"
        value={controller.ui.paymentForm.amount}
        onChange={(event) => controller.ui.setPaymentField("amount", event.target.value)}
        className={inputClass}
        placeholder="0.00"
      />
    </FormField>
  );
}

function PaymentMethodField({ controller }: { controller: PaymentsController }) {
  return (
    <FormField id={paymentFieldIds.method} label={controller.t("payments.method_label", "Method")}>
      <select
        id={paymentFieldIds.method}
        value={controller.ui.paymentForm.method}
        onChange={(event) =>
          controller.ui.setPaymentField(
            "method",
            getPaymentMethod(event.target.value, controller.ui.paymentForm.method),
          )
        }
        className={inputClass}
      >
        {adminPaymentMethods.map((method) => (
          <option key={method} value={method}>
            {controller.labels.method(method)}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function GatewayReferenceField({ controller }: { controller: PaymentsController }) {
  return (
    <FormField
      id={paymentFieldIds.gatewayRef}
      label={controller.t("payments.gateway_ref", "Gateway Reference")}
    >
      <input
        id={paymentFieldIds.gatewayRef}
        value={controller.ui.paymentForm.gatewayRef}
        onChange={(event) => controller.ui.setPaymentField("gatewayRef", event.target.value)}
        className={inputClass}
      />
    </FormField>
  );
}

function SelectedInvoiceNote({ controller }: { controller: PaymentsController }) {
  if (!controller.data.selectedInvoice) return null;
  return (
    <p className="rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
      {controller.t("payments.selected_invoice_amount", {
        defaultValue: "Invoice amount: {{amount}}",
        amount: controller.money.format(controller.data.selectedInvoice.amount),
      })}
    </p>
  );
}

function RefundPaymentModal({ controller }: { controller: PaymentsController }) {
  return (
    <ModalShell>
      <ModalHeader
        title={controller.t("payments.refund_payment", "Refund Payment")}
        onClose={controller.actions.closeRefund}
        t={controller.t}
      />
      <RefundFields controller={controller} />
      <ModalActions
        isSaving={controller.actions.refundPayment.isPending}
        onCancel={controller.actions.closeRefund}
        onSave={controller.actions.refund}
        saveLabel={controller.t("payments.refund", "Refund")}
        savingLabel={controller.t("payments.refunding", "Refunding...")}
        t={controller.t}
        danger
      />
    </ModalShell>
  );
}

function RefundFields({ controller }: { controller: PaymentsController }) {
  return (
    <div className="p-6 flex flex-col gap-4">
      <div className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-700">
        {controller.t("payments.full_refund_notice", {
          defaultValue: "This ledger currently supports full refunds only.",
        })}
      </div>
      <FormField
        id={refundFieldIds.amount}
        label={`${controller.t("payments.amount", "Amount")} *`}
      >
        <input
          id={refundFieldIds.amount}
          type="number"
          min={0}
          step="0.01"
          value={controller.ui.refundForm.amount}
          onChange={(event) => controller.ui.setRefundField("amount", event.target.value)}
          className={inputClass}
        />
      </FormField>
      <FormField
        id={refundFieldIds.reason}
        label={controller.t("payments.refund_reason", "Refund Reason")}
      >
        <textarea
          id={refundFieldIds.reason}
          value={controller.ui.refundForm.reason}
          rows={3}
          maxLength={500}
          onChange={(event) => controller.ui.setRefundField("reason", event.target.value)}
          className={inputClass}
        />
      </FormField>
    </div>
  );
}

function ModalShell({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">{children}</div>
    </div>
  );
}

function ModalHeader({
  onClose,
  t,
  title,
}: {
  onClose: () => void;
  t: Translation;
  title: string;
}) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
      <h3 className="font-semibold text-gray-800">{title}</h3>
      <button
        type="button"
        onClick={onClose}
        className="text-gray-400 hover:text-gray-600 cursor-pointer"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function ModalActions(props: {
  danger?: boolean;
  disabled?: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
  saveLabel: string;
  savingLabel: string;
  t: Translation;
}) {
  const saveClass = props.danger
    ? "bg-red-600 hover:bg-red-700"
    : "bg-indigo-600 hover:bg-indigo-700";
  return (
    <div className="flex justify-end gap-2 px-6 pb-5">
      <button
        type="button"
        onClick={props.onCancel}
        disabled={props.isSaving}
        className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
      >
        {props.t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={props.onSave}
        disabled={props.disabled || props.isSaving}
        className={`px-4 py-2 rounded-xl text-white text-sm font-medium disabled:opacity-60 cursor-pointer ${saveClass}`}
      >
        {props.isSaving ? props.savingLabel : props.saveLabel}
      </button>
    </div>
  );
}

function FormField({ children, id, label }: { children: ReactNode; id: string; label: string }) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-500 mb-1 block" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function TableHead({ headings }: { headings: string[] }) {
  return (
    <thead className="bg-gray-50 border-b border-gray-100 sticky top-0 z-10">
      <tr>
        {headings.map((heading) => (
          <th
            key={heading}
            className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
          >
            {heading}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function PaymentStatusBadge({
  labels,
  status,
}: {
  labels: PaymentLabels;
  status: AdminPaymentStatus;
}) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[status]}`}>
      {labels.status(status)}
    </span>
  );
}

function PaymentsLoading({ t }: { t: Translation }) {
  return (
    <div className="flex justify-center py-24">
      <Loader2
        className="w-8 h-8 animate-spin text-indigo-500"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

function PaymentsError({ controller }: { controller: PaymentsController }) {
  return (
    <ErrorState
      message={controller.t("payments.load_failed", "Failed to load payment data")}
      onRetry={() => {
        controller.data.refetch();
      }}
    />
  );
}

function buildSummaryItems(controller: PaymentsController) {
  const summary = controller.data.summary;
  if (!summary) return [];
  return [
    summaryItem({
      color: "emerald",
      icon: DollarSign,
      key: "collected",
      label: controller.t("payments.total_collected", "Total Collected"),
      value: controller.money.format(summary.total_collected),
    }),
    summaryItem({
      color: "amber",
      icon: Clock,
      key: "pending",
      label: controller.t("payments.total_pending", "Pending"),
      value: controller.money.format(summary.total_pending),
    }),
    summaryItem({
      color: "indigo",
      icon: CheckCircle,
      key: "completed",
      label: controller.t("payments.completed_count", "Completed"),
      value: summary.completed_count,
    }),
    summaryItem({
      color: "red",
      icon: XCircle,
      key: "failed",
      label: controller.t("payments.failed_count", "Failed"),
      value: summary.failed_count,
    }),
  ];
}

function summaryItem({
  color,
  icon,
  key,
  label,
  value,
}: {
  color: "amber" | "emerald" | "indigo" | "red";
  icon: IconComponent;
  key: string;
  label: string;
  value: string | number;
}) {
  const colors = {
    amber: [
      "border-amber-100/80",
      "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
      "text-amber-600",
    ],
    emerald: [
      "border-emerald-100/80",
      "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      "text-emerald-600",
    ],
    indigo: [
      "border-indigo-100/80",
      "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      "text-indigo-600",
    ],
    red: [
      "border-red-100/80",
      "from-red-100 via-white to-red-50 shadow-[0_10px_24px_-18px_rgba(239,68,68,0.5)]",
      "text-red-600",
    ],
  } as const;
  const [surfaceClassName, iconContainerClassName, iconClassName] = colors[color];
  return { icon, iconClassName, iconContainerClassName, key, label, surfaceClassName, value };
}

function getTransactionHeadings(t: Translation) {
  return [
    t("payments.student", "Student"),
    t("payments.invoice", "Invoice"),
    t("payments.amount", "Amount"),
    t("payments.method_label", "Method"),
    t("payments.provider", "Provider"),
    t("payments.reference", "Reference"),
    t("payments.status_label", "Status"),
    t("payments.date", "Date"),
    t("payments.actions", "Actions"),
  ];
}

function getReconciliationHeadings(t: Translation) {
  return [
    t("payments.student", "Student"),
    t("payments.invoice", "Invoice"),
    t("payments.provider", "Provider"),
    t("payments.amount", "Amount"),
    t("payments.status_label", "Status"),
    t("payments.refund_reference", "Refund Reference"),
    t("payments.updated", "Updated"),
  ];
}

function getPaymentFilters(status: AdminPaymentStatus | "", method: AdminPaymentMethod | "") {
  return { method: method || undefined, status: status || undefined };
}

function getInvoiceOptions(invoices: Invoice[], selectedStudentId: string) {
  return invoices.filter(
    (invoice) =>
      invoice.student_id &&
      invoice.status !== "cancelled" &&
      (!selectedStudentId || invoice.student_id === selectedStudentId),
  );
}

function createPaymentLabels(t: Translation): PaymentLabels {
  return {
    method: (method) => t(`payments.method.${method}`, titleCase(method)),
    status: (status) => t(`payments.status.${status}`, titleCase(status)),
  };
}

function resetPaymentSelection(ui: PaymentUiState, studentId: string) {
  ui.setPaymentField("selectedStudentId", studentId);
  ui.setPaymentField("selectedInvoiceId", "");
  ui.setPaymentField("amount", "");
}

function applyInvoiceSelection(ui: PaymentUiState, invoices: Invoice[], invoiceId: string) {
  const invoice = invoices.find((item) => item.id === invoiceId);
  ui.setPaymentField("selectedInvoiceId", invoiceId);
  ui.setPaymentField("amount", invoice ? String(invoice.amount) : "");
  if (invoice?.student_id) ui.setPaymentField("selectedStudentId", invoice.student_id);
}

async function recordPaymentTransaction(params: {
  mutation: ReturnType<typeof useRecordPayment>;
  t: Translation;
  ui: PaymentUiState;
}) {
  const result = getRecordPaymentPayload(params.ui.paymentForm, params.t);
  if (!result.ok) {
    toast.error(result.message);
    return;
  }
  try {
    await params.mutation.mutateAsync(result.payload);
    toast.success(params.t("payments.recorded", "Payment recorded"));
    params.ui.closeCreate();
  } catch (error) {
    toast.error(
      getErrorMessage(error, params.t("payments.record_error", "Could not record payment")),
    );
  }
}

async function refundPaymentTransaction(params: {
  closeRefund: () => void;
  mutation: ReturnType<typeof useRefundPayment>;
  t: Translation;
  ui: PaymentUiState;
}) {
  const result = getRefundPaymentPayload(params.ui.refundForm, params.t);
  if (!result.ok) {
    toast.error(result.message);
    return;
  }
  try {
    await params.mutation.mutateAsync(result.payload);
    toast.success(params.t("payments.refunded", "Payment refunded"));
    params.closeRefund();
  } catch (error) {
    toast.error(
      getErrorMessage(error, params.t("payments.refund_error", "Could not process refund")),
    );
  }
}

function getRecordPaymentPayload(form: PaymentFormState, t: Translation) {
  const parsedAmount = Number(form.amount);
  if (!(form.selectedStudentId && form.selectedInvoiceId && Number.isFinite(parsedAmount))) {
    return {
      ok: false as const,
      message: t("payments.fill_required", "Fill in all required fields"),
    };
  }
  if (parsedAmount <= 0)
    return {
      ok: false as const,
      message: t("payments.amount_required", "Enter a positive amount"),
    };
  return {
    ok: true as const,
    payload: {
      amount: parsedAmount,
      gateway_ref: form.gatewayRef.trim() || undefined,
      invoice_id: form.selectedInvoiceId,
      method: form.method,
      student_id: form.selectedStudentId,
    },
  };
}

function getRefundPaymentPayload(form: RefundFormState, t: Translation) {
  const parsedAmount = Number(form.amount);
  if (!form.target)
    return {
      ok: false as const,
      message: t("payments.refund_target_required", "Select a payment to refund"),
    };
  if (!(Number.isFinite(parsedAmount) && parsedAmount > 0)) {
    return {
      ok: false as const,
      message: t("payments.refund_amount_required", "Enter a positive refund amount"),
    };
  }
  return {
    ok: true as const,
    payload: { amount: parsedAmount, id: form.target.id, reason: form.reason.trim() || undefined },
  };
}

function createFieldSetter<T extends object>(setter: React.Dispatch<React.SetStateAction<T>>) {
  return <K extends keyof T>(field: K, value: T[K]) =>
    setter((current) => ({ ...current, [field]: value }));
}

function isRecordDisabled(controller: PaymentsController) {
  const form = controller.ui.paymentForm;
  return (
    controller.actions.recordPayment.isPending ||
    !form.selectedInvoiceId ||
    !form.selectedStudentId ||
    !form.amount
  );
}

function getPaymentReference(transaction: PaymentTransaction, t: Translation) {
  return (
    transaction.refund_provider_id ||
    transaction.gateway_ref ||
    transaction.provider_payment_id ||
    t("common.not_available", "-")
  );
}

function getInvoiceLabel(invoice: Invoice, students: AdminStudent[], money: Intl.NumberFormat) {
  const student = students.find((item) => item.id === invoice.student_id);
  const studentLabel = student?.name ?? invoice.student_name ?? invoice.student_id;
  return `${invoice.invoice_number} - ${studentLabel} - ${money.format(invoice.amount)}`;
}

function formatStudentOption(student: AdminStudent) {
  return `${student.name}${student.grade ? ` - ${student.grade}` : ""}`;
}

function getPaymentMethod(value: string, fallback: AdminPaymentMethod) {
  return isPaymentMethod(value) ? value : fallback;
}

function getPaymentStatusFilter(value: string): AdminPaymentStatus | "" {
  return value && isPaymentStatus(value) ? value : "";
}

function getPaymentMethodFilter(value: string): AdminPaymentMethod | "" {
  return value && isPaymentMethod(value) ? value : "";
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

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
}

function createMoneyFormatter() {
  return new Intl.NumberFormat(undefined, {
    currency: "USD",
    maximumFractionDigits: 0,
    style: "currency",
  });
}

function formatDate(value: string | null, t: Translation) {
  return value ? new Date(value).toLocaleDateString() : t("common.not_available", "-");
}

const inputClass =
  "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-60";
