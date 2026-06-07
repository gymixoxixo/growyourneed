import {
  AlertCircle,
  CheckCircle,
  Clock,
  DollarSign,
  Download,
  Edit2,
  Eye,
  Filter,
  Inbox,
  Loader2,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useDeleteInvoice,
  useInvoices,
  useUpdateInvoice,
  type InvoiceFilters,
} from "../../../../hooks/admin-school/useInvoices";
import { exportToCSV } from "../../../../lib/export-csv";
import {
  adminInvoiceMaxLimit,
  adminInvoiceStatuses,
} from "../../../../../shared/admin-invoices";
import type {
  AdminInvoice,
  AdminInvoiceStatus,
  AdminInvoiceType,
} from "../../../../../shared/admin-invoices";
import CreateInvoiceModal from "./CreateInvoiceModal";

type InvoiceTab = "received" | "sent" | "overdue";
type StatusFilter = "all" | AdminInvoiceStatus;

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function statusClasses(status: AdminInvoiceStatus) {
  switch (status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-100";
    case "pending":
      return "bg-amber-50 text-amber-700 border-amber-100";
    case "overdue":
      return "bg-rose-50 text-rose-700 border-rose-100";
    case "cancelled":
    default:
      return "bg-gray-50 text-gray-700 border-gray-200";
  }
}

function invoiceParty(invoice: AdminInvoice) {
  return invoice.type === "received"
    ? invoice.vendor_name || "-"
    : invoice.student_name || invoice.student_id || "-";
}

function isStatusFilter(value: string): value is StatusFilter {
  return (
    value === "all" ||
    adminInvoiceStatuses.some((status) => status === value)
  );
}

export default function Invoices() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<InvoiceTab>("received");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createModalType, setCreateModalType] =
    useState<AdminInvoiceType>("received");
  const [editTarget, setEditTarget] = useState<AdminInvoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminInvoice | null>(null);
  const [detailInvoice, setDetailInvoice] = useState<AdminInvoice | null>(null);
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const activeInvoiceFilters = useMemo<InvoiceFilters>(() => {
    const filters: InvoiceFilters = { limit: adminInvoiceMaxLimit };
    if (activeTab === "received" || activeTab === "sent") {
      filters.type = activeTab;
      if (filterStatus !== "all") {
        filters.status = filterStatus;
      }
      return filters;
    }

    filters.status = "overdue";
    return filters;
  }, [activeTab, filterStatus]);

  const {
    data: allInvoices = [],
    isLoading: allInvoicesLoading,
    isError: allInvoicesError,
    refetch: refetchAllInvoices,
  } = useInvoices({ limit: adminInvoiceMaxLimit });

  const {
    data: invoices = [],
    isLoading,
    isError,
    refetch,
  } = useInvoices(activeInvoiceFilters);
  const updateInvoice = useUpdateInvoice();
  const deleteInvoice = useDeleteInvoice();

  const stats = useMemo(() => {
    const totalAmount = allInvoices.reduce(
      (sum, invoice) => sum + invoice.amount,
      0,
    );
    const paid = allInvoices.filter((invoice) => invoice.status === "paid");
    const pending = allInvoices.filter(
      (invoice) => invoice.status === "pending",
    );
    const overdue = allInvoices.filter(
      (invoice) => invoice.status === "overdue",
    );
    return {
      total: allInvoices.length,
      totalAmount,
      paidAmount: paid.reduce((sum, invoice) => sum + invoice.amount, 0),
      pendingAmount: pending.reduce((sum, invoice) => sum + invoice.amount, 0),
      paidCount: paid.length,
      overdueCount: overdue.length,
    };
  }, [allInvoices]);

  const sentInvoices = useMemo(
    () => invoices.filter((invoice) => invoice.type === "sent"),
    [invoices],
  );
  const receivedInvoices = useMemo(
    () => invoices.filter((invoice) => invoice.type === "received"),
    [invoices],
  );
  const overdueInvoices = useMemo(
    () => invoices.filter((invoice) => invoice.status === "overdue"),
    [invoices],
  );

  const visibleInvoices = useMemo(() => {
    const base =
      activeTab === "sent"
        ? sentInvoices
        : activeTab === "overdue"
          ? overdueInvoices
          : receivedInvoices;
    const byStatus =
      filterStatus === "all"
        ? base
        : base.filter((invoice) => invoice.status === filterStatus);
    const query = searchQuery.trim().toLowerCase();
    if (!query) return byStatus;
    return byStatus.filter((invoice) =>
      [
        invoice.invoice_number,
        invoice.student_name,
        invoice.student_id,
        invoice.vendor_name,
        String(invoice.amount),
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [
    activeTab,
    filterStatus,
    overdueInvoices,
    receivedInvoices,
    searchQuery,
    sentInvoices,
  ]);

  const summaryItems = [
    {
      key: "revenue",
      label: t("finance.total_revenue", "Total Revenue"),
      value: formatCurrency(stats.totalAmount),
      meta: t("finance.invoice_count", {
        defaultValue: "{{count}} invoices",
        count: stats.total,
      }),
      icon: DollarSign,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "collected",
      label: t("finance.collected", "Collected"),
      value: formatCurrency(stats.paidAmount),
      meta: t("finance.paid_count", {
        defaultValue: "{{count}} paid",
        count: stats.paidCount,
      }),
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "pending",
      label: t("finance.pending", "Pending"),
      value: formatCurrency(stats.pendingAmount),
      meta: t("finance.awaiting_payment", "Awaiting payment"),
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "overdue",
      label: t("finance.overdue", "Overdue"),
      value: stats.overdueCount,
      meta: t("finance.attention_needed", "Attention needed"),
      icon: AlertCircle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
  ] as const;

  const openCreateModal = (type: AdminInvoiceType) => {
    setEditTarget(null);
    setCreateModalType(type);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (invoice: AdminInvoice) => {
    setEditTarget(invoice);
    setCreateModalType(invoice.type);
    setDetailInvoice(null);
    setIsCreateModalOpen(true);
  };

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setEditTarget(null);
  };

  const invoiceColumns = [
    { key: "invoice_number", label: t("finance.invoice_number", "Invoice #") },
    { key: "type", label: t("finance.type", "Type") },
    { key: "student_name", label: t("finance.student", "Student") },
    { key: "vendor_name", label: t("finance.vendor", "Vendor") },
    { key: "amount", label: t("finance.amount", "Amount") },
    { key: "status", label: t("finance.status", "Status") },
    { key: "due_date", label: t("finance.due_date", "Due Date") },
  ];

  const exportInvoice = (invoice: AdminInvoice) => {
    exportToCSV(
      [invoice],
      `invoice-${invoice.invoice_number || invoice.id.slice(0, 8)}.csv`,
      invoiceColumns,
    );
  };

  const exportVisibleInvoices = () => {
    exportToCSV(visibleInvoices, `invoices-${activeTab}.csv`, invoiceColumns);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteInvoice.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(t("finance.invoice_deleted", "Invoice voided"));
        setDeleteTarget(null);
        if (detailInvoice?.id === deleteTarget.id) {
          setDetailInvoice(null);
        }
      },
      onError: (error) => {
        toast.error(
          error instanceof Error
            ? error.message
            : t("finance.invoice_delete_failed", "Failed to void invoice."),
        );
      },
    });
  };

  const markPaid = (invoice: AdminInvoice) => {
    updateInvoice.mutate(
      { id: invoice.id, status: "paid" },
      {
        onSuccess: (updated) => {
          toast.success(t("finance.invoice_marked_paid", "Marked as paid"));
          setDetailInvoice(updated);
        },
        onError: (error) => {
          toast.error(
            error instanceof Error
              ? error.message
              : t("finance.invoice_update_failed", "Failed to update invoice."),
          );
        },
      },
    );
  };

  const retryInvoices = async () => {
    await Promise.all([refetch(), refetchAllInvoices()]);
  };

  if (isError || allInvoicesError) {
    return (
      <ErrorState
        message={t("finance.invoices_load_failed", "Failed to load invoices.")}
        onRetry={() => {
          void retryInvoices();
        }}
      />
    );
  }

  const tabs = [
    { key: "received" as const, icon: Inbox, label: t("finance.received", "Received") },
    { key: "sent" as const, icon: Send, label: t("finance.sent", "Sent") },
    {
      key: "overdue" as const,
      icon: AlertCircle,
      label: t("finance.overdue", "Overdue"),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems.map((item) => ({ ...item }))}
        leading={
          <div className="flex items-center gap-1.5 flex-wrap bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-gray-200/80 shadow-xs">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                  activeTab === tab.key
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
                    : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <tab.icon
                  className={`w-4 h-4 ${
                    activeTab === tab.key ? "text-indigo-100" : "text-slate-400"
                  }`}
                />
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6 shrink-0">
          <div>
            <h1 className="text-xl md:text-2xl font-black text-gray-900">
              {t("subnav.invoices", "Invoices")}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {t(
                "finance.invoices_subtitle",
                "Track sent student invoices and received vendor invoices.",
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={exportVisibleInvoices}
              className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {t("subnav.export", "Export")}
            </button>
            <button
              onClick={() =>
                openCreateModal(activeTab === "received" ? "received" : "sent")
              }
              className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {activeTab === "sent"
                ? t("finance.create_invoice", "Create Invoice")
                : t("finance.log_invoice", "Log Invoice")}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-6 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder={t(
                "finance.invoice_search_placeholder",
                "Search by invoice number, student, vendor, or amount...",
              )}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
          </div>
          <div className="relative sm:w-56">
            <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <select
              value={filterStatus}
              onChange={(event) => {
                const { value } = event.target;
                if (isStatusFilter(value)) {
                  setFilterStatus(value);
                }
              }}
              className="w-full ps-9 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            >
              <option value="all">
                {t("finance.all_statuses", "All statuses")}
              </option>
              {adminInvoiceStatuses.map((status) => (
                <option key={status} value={status}>
                  {t(`finance.invoice_status.${status}`, status)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.invoice_number", "Invoice #")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {activeTab === "received"
                    ? t("finance.vendor", "Vendor")
                    : t("finance.student", "Student")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.amount", "Amount")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.due_date", "Due Date")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.status", "Status")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading || (allInvoicesLoading && allInvoices.length === 0) ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
                  </td>
                </tr>
              ) : visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    {t("finance.no_invoices_found", "No invoices found.")}
                  </td>
                </tr>
              ) : (
                visibleInvoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="hover:bg-gray-50/50 transition-colors group"
                  >
                    <td className="py-4 px-6 font-medium text-indigo-600">
                      {invoice.invoice_number}
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-900">
                      {invoiceParty(invoice)}
                    </td>
                    <td className="py-4 px-6 text-sm font-semibold text-gray-900">
                      {formatCurrency(invoice.amount)}
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-500">
                      {invoice.due_date
                        ? new Date(invoice.due_date).toLocaleDateString()
                        : "-"}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${statusClasses(
                          invoice.status,
                        )}`}
                      >
                        {invoice.status === "paid" ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : null}
                        {invoice.status === "pending" ? (
                          <Clock className="w-3 h-3" />
                        ) : null}
                        {t(`finance.invoice_status.${invoice.status}`, invoice.status)}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-end">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => exportInvoice(invoice)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          aria-label={t("subnav.export", "Export")}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailInvoice(invoice)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          aria-label={t("common.view", "View")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(invoice)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          aria-label={t("finance.edit_invoice", "Edit Invoice")}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(invoice)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          aria-label={t("finance.delete_invoice", "Delete Invoice")}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateInvoiceModal
        isOpen={isCreateModalOpen}
        onClose={closeModal}
        type={createModalType}
        invoice={editTarget}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("finance.delete_invoice", "Delete Invoice")}
        message={t(
          "finance.delete_invoice_message",
          "Are you sure you want to void this invoice?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={deleteInvoice.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {detailInvoice && (
        <>
          <div
            className="fixed inset-0 bg-black/20 z-40"
            onClick={() => setDetailInvoice(null)}
          />
          <div className="fixed inset-y-0 inset-e-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {t("finance.invoice_details", "Invoice Details")}
              </h2>
              <button
                type="button"
                onClick={() => setDetailInvoice(null)}
                className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                <p className="text-xs text-indigo-600 font-semibold uppercase tracking-wider mb-1">
                  {t("finance.invoice_number", "Invoice #")}
                </p>
                <p className="text-xl font-bold text-gray-900">
                  {detailInvoice.invoice_number}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    {t("finance.amount", "Amount")}
                  </p>
                  <p className="text-lg font-bold text-gray-900">
                    {formatCurrency(detailInvoice.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    {t("finance.status", "Status")}
                  </p>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${statusClasses(
                      detailInvoice.status,
                    )}`}
                  >
                    {t(
                      `finance.invoice_status.${detailInvoice.status}`,
                      detailInvoice.status,
                    )}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                  {detailInvoice.type === "received"
                    ? t("finance.vendor", "Vendor")
                    : t("finance.student", "Student")}
                </p>
                <p className="text-sm font-medium text-gray-900">
                  {invoiceParty(detailInvoice)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    {t("finance.created", "Created")}
                  </p>
                  <p className="text-sm text-gray-700">
                    {detailInvoice.created_at
                      ? new Date(detailInvoice.created_at).toLocaleDateString()
                      : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    {t("finance.due_date", "Due Date")}
                  </p>
                  <p className="text-sm text-gray-700">
                    {detailInvoice.due_date
                      ? new Date(detailInvoice.due_date).toLocaleDateString()
                      : "-"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                  {t("finance.type", "Type")}
                </p>
                <p className="text-sm text-gray-700 capitalize">
                  {detailInvoice.type}
                </p>
              </div>
              {detailInvoice.description ? (
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    {t("finance.description", "Description")}
                  </p>
                  <p className="text-sm text-gray-700">
                    {detailInvoice.description}
                  </p>
                </div>
              ) : null}
            </div>
            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button
                type="button"
                onClick={() => exportInvoice(detailInvoice)}
                className="flex-1 bg-gray-50 hover:bg-gray-100 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                {t("subnav.export", "Export")}
              </button>
              <button
                type="button"
                onClick={() => openEditModal(detailInvoice)}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Edit2 className="w-4 h-4" />
                {t("common.edit", "Edit")}
              </button>
              {detailInvoice.status === "pending" ? (
                <button
                  type="button"
                  onClick={() => markPaid(detailInvoice)}
                  disabled={updateInvoice.isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {updateInvoice.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  {t("finance.mark_paid", "Mark Paid")}
                </button>
              ) : null}
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}
