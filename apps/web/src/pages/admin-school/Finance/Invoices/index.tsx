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
import { type Dispatch, type SetStateAction, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminInvoice,
  AdminInvoiceStatus,
  AdminInvoiceType,
} from "../../../../../shared/admin-invoices";
import { adminInvoiceMaxLimit, adminInvoiceStatuses } from "../../../../../shared/admin-invoices";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type InvoiceFilters,
  useDeleteInvoice,
  useInvoices,
  useUpdateInvoice,
} from "../../../../hooks/admin-school/useInvoices";
import { exportToCSV } from "../../../../lib/export-csv";
import CreateInvoiceModal from "./CreateInvoiceModal";

type InvoiceTab = "received" | "sent" | "overdue";
type StatusFilter = "all" | AdminInvoiceStatus;
type Translation = ReturnType<typeof useTranslation>["t"];
type IconComponent = typeof Inbox;

type InvoiceStats = {
  overdueCount: number;
  paidAmount: number;
  paidCount: number;
  pendingAmount: number;
  total: number;
  totalAmount: number;
};

type InvoiceTabDefinition = {
  icon: IconComponent;
  key: InvoiceTab;
  label: string;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function Invoices() {
  const controller = useInvoicesController();

  if (controller.data.hasError) {
    return <InvoicesErrorState controller={controller} />;
  }

  return <InvoicesView controller={controller} />;
}

function useInvoicesController() {
  const { t } = useTranslation();
  const ui = useInvoiceUiState();
  const data = useInvoiceData(ui.activeTab, ui.filterStatus, ui.searchQuery);
  const actions = useInvoiceActions(t, ui, data);
  const tabs = useMemo(() => buildInvoiceTabs(t), [t]);
  const summaryItems = useMemo(() => buildSummaryItems(t, data.stats), [t, data.stats]);

  return { actions, data, summaryItems, t, tabs, ui };
}

function useInvoiceUiState() {
  const [activeTab, setActiveTab] = useState<InvoiceTab>("received");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createModalType, setCreateModalType] = useState<AdminInvoiceType>("received");
  const [editTarget, setEditTarget] = useState<AdminInvoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminInvoice | null>(null);
  const [detailInvoice, setDetailInvoice] = useState<AdminInvoice | null>(null);
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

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

  return {
    activeTab,
    closeModal,
    createModalType,
    deleteTarget,
    detailInvoice,
    editTarget,
    filterStatus,
    isCreateModalOpen,
    openCreateModal,
    openEditModal,
    searchQuery,
    setActiveTab,
    setDeleteTarget,
    setDetailInvoice,
    setFilterStatus,
    setSearchQuery,
  };
}

function useInvoiceData(activeTab: InvoiceTab, filterStatus: StatusFilter, searchQuery: string) {
  const activeInvoiceFilters = useMemo(
    () => getActiveInvoiceFilters(activeTab, filterStatus),
    [activeTab, filterStatus],
  );
  const allInvoicesQuery = useInvoices({ limit: adminInvoiceMaxLimit });
  const invoicesQuery = useInvoices(activeInvoiceFilters);
  const allInvoices = allInvoicesQuery.data ?? [];
  const invoices = invoicesQuery.data ?? [];
  const stats = useMemo(() => getInvoiceStats(allInvoices), [allInvoices]);
  const visibleInvoices = useMemo(
    () => getVisibleInvoices({ activeTab, filterStatus, invoices, searchQuery }),
    [activeTab, filterStatus, invoices, searchQuery],
  );

  return {
    allInvoices,
    allInvoicesLoading: allInvoicesQuery.isLoading,
    hasError: invoicesQuery.isError || allInvoicesQuery.isError,
    isLoading: invoicesQuery.isLoading,
    refetch: invoicesQuery.refetch,
    refetchAllInvoices: allInvoicesQuery.refetch,
    stats,
    visibleInvoices,
  };
}

type InvoiceUiState = ReturnType<typeof useInvoiceUiState>;
type InvoiceData = ReturnType<typeof useInvoiceData>;
type InvoicesController = ReturnType<typeof useInvoicesController>;

function useInvoiceActions(t: Translation, ui: InvoiceUiState, data: InvoiceData) {
  const updateInvoice = useUpdateInvoice();
  const deleteInvoice = useDeleteInvoice();
  const invoiceColumns = useMemo(() => buildInvoiceColumns(t), [t]);
  const exportInvoice = (invoice: AdminInvoice) =>
    exportToCSV(
      [invoice],
      `invoice-${invoice.invoice_number || invoice.id.slice(0, 8)}.csv`,
      invoiceColumns,
    );
  const exportVisibleInvoices = () =>
    exportToCSV(data.visibleInvoices, `invoices-${ui.activeTab}.csv`, invoiceColumns);
  const confirmDelete = () => {
    if (!ui.deleteTarget) return;
    deleteInvoice.mutate(
      ui.deleteTarget.id,
      getDeleteCallbacks({
        deletedInvoice: ui.deleteTarget,
        detailInvoice: ui.detailInvoice,
        setDeleteTarget: ui.setDeleteTarget,
        setDetailInvoice: ui.setDetailInvoice,
        t,
      }),
    );
  };
  const markPaid = (invoice: AdminInvoice) =>
    updateInvoice.mutate(
      { id: invoice.id, status: "paid" },
      getMarkPaidCallbacks(t, ui.setDetailInvoice),
    );
  const retryInvoices = () => {
    Promise.all([data.refetch(), data.refetchAllInvoices()]);
  };

  return {
    confirmDelete,
    deleteInvoice,
    exportInvoice,
    exportVisibleInvoices,
    markPaid,
    retryInvoices,
    updateInvoice,
  };
}

function InvoicesErrorState({ controller }: { controller: InvoicesController }) {
  return (
    <ErrorState
      message={controller.t("finance.invoices_load_failed", "Failed to load invoices.")}
      onRetry={controller.actions.retryInvoices}
    />
  );
}

function InvoicesView({ controller }: { controller: InvoicesController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={controller.summaryItems.map((item) => ({ ...item }))}
        leading={<InvoiceTabs controller={controller} />}
      />
      <InvoicesPanel controller={controller} />
      <CreateInvoiceModal
        isOpen={controller.ui.isCreateModalOpen}
        onClose={controller.ui.closeModal}
        type={controller.ui.createModalType}
        invoice={controller.ui.editTarget}
      />
      <InvoiceDeleteConfirm controller={controller} />
      <InvoiceDetailDrawer controller={controller} />
    </motion.div>
  );
}

function InvoiceTabs({ controller }: { controller: InvoicesController }) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-gray-200/80 shadow-xs">
      {controller.tabs.map((tab) => (
        <InvoiceTabButton
          key={tab.key}
          activeTab={controller.ui.activeTab}
          tab={tab}
          onSelect={controller.ui.setActiveTab}
        />
      ))}
    </div>
  );
}

function InvoiceTabButton({
  activeTab,
  onSelect,
  tab,
}: {
  activeTab: InvoiceTab;
  onSelect: (tab: InvoiceTab) => void;
  tab: InvoiceTabDefinition;
}) {
  const Icon = tab.icon;
  const isActive = activeTab === tab.key;
  return (
    <button
      type="button"
      onClick={() => onSelect(tab.key)}
      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
        isActive
          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
          : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <Icon className={`w-4 h-4 ${isActive ? "text-indigo-100" : "text-slate-400"}`} />
      {tab.label}
    </button>
  );
}

function InvoicesPanel({ controller }: { controller: InvoicesController }) {
  return (
    <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
      <InvoicesHeader controller={controller} />
      <InvoiceFilterBar controller={controller} />
      <InvoicesTable controller={controller} />
    </div>
  );
}

function InvoicesHeader({ controller }: { controller: InvoicesController }) {
  const createType = controller.ui.activeTab === "received" ? "received" : "sent";
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6 shrink-0">
      <div>
        <h1 className="text-xl md:text-2xl font-black text-gray-900">
          {controller.t("subnav.invoices", "Invoices")}
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          {controller.t(
            "finance.invoices_subtitle",
            "Track sent student invoices and received vendor invoices.",
          )}
        </p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <InvoiceCommandButton
          icon={Download}
          label={controller.t("subnav.export", "Export")}
          onClick={controller.actions.exportVisibleInvoices}
        />
        <InvoiceCommandButton
          icon={Plus}
          label={
            createType === "sent"
              ? controller.t("finance.create_invoice", "Create Invoice")
              : controller.t("finance.log_invoice", "Log Invoice")
          }
          onClick={() => controller.ui.openCreateModal(createType)}
          primary
        />
      </div>
    </div>
  );
}

function InvoiceCommandButton({
  icon,
  label,
  onClick,
  primary,
}: {
  icon: IconComponent;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  const Icon = icon;
  const className = primary
    ? "bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
    : "bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2";
  return (
    <button type="button" onClick={onClick} className={className}>
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );
}

function InvoiceFilterBar({ controller }: { controller: InvoicesController }) {
  return (
    <div className="flex flex-col sm:flex-row gap-4 mb-6 shrink-0">
      <InvoiceSearchBox controller={controller} />
      <InvoiceStatusFilter controller={controller} />
    </div>
  );
}

function InvoiceSearchBox({ controller }: { controller: InvoicesController }) {
  return (
    <div className="relative flex-1">
      <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
      <input
        type="text"
        aria-label={controller.t(
          "finance.invoice_search_placeholder",
          "Search by invoice number, student, vendor, or amount...",
        )}
        placeholder={controller.t(
          "finance.invoice_search_placeholder",
          "Search by invoice number, student, vendor, or amount...",
        )}
        value={controller.ui.searchQuery}
        onChange={(event) => controller.ui.setSearchQuery(event.target.value)}
        className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
      />
    </div>
  );
}

function InvoiceStatusFilter({ controller }: { controller: InvoicesController }) {
  return (
    <div className="relative sm:w-56">
      <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <select
        aria-label={controller.t("finance.status_filter", "Filter invoices by status")}
        value={controller.ui.filterStatus}
        onChange={(event) =>
          controller.ui.setFilterStatus(
            getStatusFilter(event.target.value, controller.ui.filterStatus),
          )
        }
        className="w-full ps-9 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
      >
        <option value="all">{controller.t("finance.all_statuses", "All statuses")}</option>
        {adminInvoiceStatuses.map((status) => (
          <option key={status} value={status}>
            {controller.t(`finance.invoice_status.${status}`, status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function InvoicesTable({ controller }: { controller: InvoicesController }) {
  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
      <table className="w-full text-start border-collapse">
        <InvoicesTableHead controller={controller} />
        <InvoicesTableBody controller={controller} />
      </table>
    </div>
  );
}

function InvoicesTableHead({ controller }: { controller: InvoicesController }) {
  const columns = [
    controller.t("finance.invoice_number", "Invoice #"),
    getPartyColumnLabel(controller.ui.activeTab, controller.t),
    controller.t("finance.amount", "Amount"),
    controller.t("finance.due_date", "Due Date"),
    controller.t("finance.status", "Status"),
  ];
  return (
    <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
      <tr>
        {columns.map((column) => (
          <th
            key={column}
            className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100"
          >
            {column}
          </th>
        ))}
        <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
          {controller.t("common.actions", "Actions")}
        </th>
      </tr>
    </thead>
  );
}

function InvoicesTableBody({ controller }: { controller: InvoicesController }) {
  if (isInvoiceTableLoading(controller.data)) {
    return (
      <InvoiceTableStatusRow>
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
      </InvoiceTableStatusRow>
    );
  }
  if (controller.data.visibleInvoices.length === 0) {
    return (
      <InvoiceTableStatusRow>
        {controller.t("finance.no_invoices_found", "No invoices found.")}
      </InvoiceTableStatusRow>
    );
  }
  return (
    <tbody className="divide-y divide-gray-100">
      {controller.data.visibleInvoices.map((invoice) => (
        <InvoiceTableRow key={invoice.id} controller={controller} invoice={invoice} />
      ))}
    </tbody>
  );
}

function InvoiceTableStatusRow({ children }: { children: React.ReactNode }) {
  return (
    <tbody>
      <tr>
        <td colSpan={6} className="py-10 text-center text-gray-500">
          {children}
        </td>
      </tr>
    </tbody>
  );
}

function InvoiceTableRow({
  controller,
  invoice,
}: {
  controller: InvoicesController;
  invoice: AdminInvoice;
}) {
  return (
    <tr className="hover:bg-gray-50/50 transition-colors group">
      <td className="py-4 px-6 font-medium text-indigo-600">{invoice.invoice_number}</td>
      <td className="py-4 px-6 text-sm text-gray-900">{invoiceParty(invoice)}</td>
      <td className="py-4 px-6 text-sm font-semibold text-gray-900">
        {formatCurrency(invoice.amount)}
      </td>
      <td className="py-4 px-6 text-sm text-gray-500">{formatDate(invoice.due_date)}</td>
      <td className="py-4 px-6">
        <InvoiceStatusBadge invoice={invoice} t={controller.t} />
      </td>
      <td className="py-4 px-6 text-end">
        <InvoiceRowActions controller={controller} invoice={invoice} />
      </td>
    </tr>
  );
}

function InvoiceStatusBadge({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${statusClasses(invoice.status)}`}
    >
      {invoice.status === "paid" ? <CheckCircle className="w-3 h-3" /> : null}
      {invoice.status === "pending" ? <Clock className="w-3 h-3" /> : null}
      {t(`finance.invoice_status.${invoice.status}`, invoice.status)}
    </span>
  );
}

function InvoiceRowActions({
  controller,
  invoice,
}: {
  controller: InvoicesController;
  invoice: AdminInvoice;
}) {
  return (
    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
      <IconAction
        icon={Download}
        label={controller.t("subnav.export", "Export")}
        onClick={() => controller.actions.exportInvoice(invoice)}
      />
      <IconAction
        icon={Eye}
        label={controller.t("common.view", "View")}
        onClick={() => controller.ui.setDetailInvoice(invoice)}
      />
      <IconAction
        icon={Edit2}
        label={controller.t("finance.edit_invoice", "Edit Invoice")}
        onClick={() => controller.ui.openEditModal(invoice)}
      />
      <IconAction
        icon={Trash2}
        label={controller.t("finance.delete_invoice", "Delete Invoice")}
        onClick={() => controller.ui.setDeleteTarget(invoice)}
        danger
      />
    </div>
  );
}

function IconAction({
  danger,
  icon,
  label,
  onClick,
}: {
  danger?: boolean;
  icon: IconComponent;
  label: string;
  onClick: () => void;
}) {
  const Icon = icon;
  const colorClass = danger
    ? "text-gray-400 hover:text-red-600 hover:bg-red-50"
    : "text-gray-400 hover:text-indigo-600 hover:bg-indigo-50";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-1.5 rounded-lg transition-colors ${colorClass}`}
      aria-label={label}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

function InvoiceDeleteConfirm({ controller }: { controller: InvoicesController }) {
  return (
    <ConfirmModal
      isOpen={Boolean(controller.ui.deleteTarget)}
      title={controller.t("finance.delete_invoice", "Delete Invoice")}
      message={controller.t(
        "finance.delete_invoice_message",
        "Are you sure you want to void this invoice?",
      )}
      confirmLabel={controller.t("common.delete", "Delete")}
      variant="danger"
      loading={controller.actions.deleteInvoice.isPending}
      onConfirm={controller.actions.confirmDelete}
      onCancel={() => controller.ui.setDeleteTarget(null)}
    />
  );
}

function InvoiceDetailDrawer({ controller }: { controller: InvoicesController }) {
  const invoice = controller.ui.detailInvoice;
  if (!invoice) return null;
  return (
    <>
      <button
        type="button"
        className="fixed inset-0 bg-black/20 z-40 cursor-default"
        onClick={() => controller.ui.setDetailInvoice(null)}
        aria-label={controller.t("common.close", "Close")}
      />
      <aside className="fixed inset-y-0 inset-e-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
        <InvoiceDetailHeader controller={controller} />
        <InvoiceDetailContent invoice={invoice} t={controller.t} />
        <InvoiceDetailActions controller={controller} invoice={invoice} />
      </aside>
    </>
  );
}

function InvoiceDetailHeader({ controller }: { controller: InvoicesController }) {
  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100">
      <h2 className="text-lg font-bold text-gray-900">
        {controller.t("finance.invoice_details", "Invoice Details")}
      </h2>
      <button
        type="button"
        onClick={() => controller.ui.setDetailInvoice(null)}
        className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
        aria-label={controller.t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function InvoiceDetailContent({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      <InvoiceDetailHero invoice={invoice} t={t} />
      <InvoiceDetailAmountStatus invoice={invoice} t={t} />
      <InvoiceDetailParty invoice={invoice} t={t} />
      <InvoiceDetailDates invoice={invoice} t={t} />
      <InvoiceDetailType invoice={invoice} t={t} />
      {invoice.description ? <InvoiceDetailDescription invoice={invoice} t={t} /> : null}
    </div>
  );
}

function InvoiceDetailHero({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
      <p className="text-xs text-indigo-600 font-semibold uppercase tracking-wider mb-1">
        {t("finance.invoice_number", "Invoice #")}
      </p>
      <p className="text-xl font-bold text-gray-900">{invoice.invoice_number}</p>
    </div>
  );
}

function InvoiceDetailAmountStatus({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <InvoiceDetailField
        label={t("finance.amount", "Amount")}
        value={formatCurrency(invoice.amount)}
        strong
      />
      <div>
        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
          {t("finance.status", "Status")}
        </p>
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${statusClasses(invoice.status)}`}
        >
          {t(`finance.invoice_status.${invoice.status}`, invoice.status)}
        </span>
      </div>
    </div>
  );
}

function InvoiceDetailParty({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <InvoiceDetailField
      label={
        invoice.type === "received"
          ? t("finance.vendor", "Vendor")
          : t("finance.student", "Student")
      }
      value={invoiceParty(invoice)}
    />
  );
}

function InvoiceDetailDates({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <InvoiceDetailField
        label={t("finance.created", "Created")}
        value={formatDate(invoice.created_at)}
      />
      <InvoiceDetailField
        label={t("finance.due_date", "Due Date")}
        value={formatDate(invoice.due_date)}
      />
    </div>
  );
}

function InvoiceDetailType({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return <InvoiceDetailField label={t("finance.type", "Type")} value={invoice.type} capitalize />;
}

function InvoiceDetailDescription({ invoice, t }: { invoice: AdminInvoice; t: Translation }) {
  return (
    <InvoiceDetailField
      label={t("finance.description", "Description")}
      value={invoice.description ?? ""}
    />
  );
}

function InvoiceDetailField({
  capitalize,
  label,
  strong,
  value,
}: {
  capitalize?: boolean;
  label: string;
  strong?: boolean;
  value: string;
}) {
  return (
    <div>
      <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">{label}</p>
      <p
        className={`${strong ? "text-lg font-bold text-gray-900" : "text-sm text-gray-700"} ${capitalize ? "capitalize" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}

function InvoiceDetailActions({
  controller,
  invoice,
}: {
  controller: InvoicesController;
  invoice: AdminInvoice;
}) {
  return (
    <div className="p-6 border-t border-gray-100 flex gap-3">
      <DetailAction
        icon={Download}
        label={controller.t("subnav.export", "Export")}
        onClick={() => controller.actions.exportInvoice(invoice)}
      />
      <DetailAction
        icon={Edit2}
        label={controller.t("common.edit", "Edit")}
        onClick={() => controller.ui.openEditModal(invoice)}
        primary
      />
      {invoice.status === "pending" ? (
        <MarkPaidAction controller={controller} invoice={invoice} />
      ) : null}
    </div>
  );
}

function DetailAction({
  icon,
  label,
  onClick,
  primary,
}: {
  icon: IconComponent;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  const Icon = icon;
  const className = primary
    ? "flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
    : "flex-1 bg-gray-50 hover:bg-gray-100 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2";
  return (
    <button type="button" onClick={onClick} className={className}>
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );
}

function MarkPaidAction({
  controller,
  invoice,
}: {
  controller: InvoicesController;
  invoice: AdminInvoice;
}) {
  return (
    <button
      type="button"
      onClick={() => controller.actions.markPaid(invoice)}
      disabled={controller.actions.updateInvoice.isPending}
      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
    >
      {controller.actions.updateInvoice.isPending ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <CheckCircle className="w-4 h-4" />
      )}
      {controller.t("finance.mark_paid", "Mark Paid")}
    </button>
  );
}

function buildInvoiceTabs(t: Translation): InvoiceTabDefinition[] {
  return [
    { key: "received", icon: Inbox, label: t("finance.received", "Received") },
    { key: "sent", icon: Send, label: t("finance.sent", "Sent") },
    { key: "overdue", icon: AlertCircle, label: t("finance.overdue", "Overdue") },
  ];
}

function buildSummaryItems(t: Translation, stats: InvoiceStats) {
  return [
    getSummaryItem(
      "revenue",
      t("finance.total_revenue", "Total Revenue"),
      formatCurrency(stats.totalAmount),
      t("finance.invoice_count", { defaultValue: "{{count}} invoices", count: stats.total }),
    ),
    getSummaryItem(
      "collected",
      t("finance.collected", "Collected"),
      formatCurrency(stats.paidAmount),
      t("finance.paid_count", { defaultValue: "{{count}} paid", count: stats.paidCount }),
    ),
    getSummaryItem(
      "pending",
      t("finance.pending", "Pending"),
      formatCurrency(stats.pendingAmount),
      t("finance.awaiting_payment", "Awaiting payment"),
    ),
    getSummaryItem(
      "overdue",
      t("finance.overdue", "Overdue"),
      stats.overdueCount,
      t("finance.attention_needed", "Attention needed"),
    ),
  ];
}

function getSummaryItem(
  key: "revenue" | "collected" | "pending" | "overdue",
  label: string,
  value: string | number,
  meta: string,
) {
  const config = {
    revenue: [DollarSign, "text-indigo-600", "bg-indigo-50", "ring-indigo-100"],
    collected: [CheckCircle, "text-emerald-600", "bg-emerald-50", "ring-emerald-100"],
    pending: [Clock, "text-amber-600", "bg-amber-50", "ring-amber-100"],
    overdue: [AlertCircle, "text-rose-600", "bg-rose-50", "ring-rose-100"],
  } as const;
  const [icon, iconClassName, iconContainerClassName, surfaceClassName] = config[key];
  return { key, label, value, meta, icon, iconClassName, iconContainerClassName, surfaceClassName };
}

function getActiveInvoiceFilters(
  activeTab: InvoiceTab,
  filterStatus: StatusFilter,
): InvoiceFilters {
  const filters: InvoiceFilters = { limit: adminInvoiceMaxLimit };
  if (activeTab === "received" || activeTab === "sent") {
    filters.type = activeTab;
    if (filterStatus !== "all") filters.status = filterStatus;
    return filters;
  }
  filters.status = "overdue";
  return filters;
}

function getInvoiceStats(allInvoices: AdminInvoice[]): InvoiceStats {
  const paid = allInvoices.filter((invoice) => invoice.status === "paid");
  const pending = allInvoices.filter((invoice) => invoice.status === "pending");
  const overdue = allInvoices.filter((invoice) => invoice.status === "overdue");
  return {
    overdueCount: overdue.length,
    paidAmount: sumInvoiceAmounts(paid),
    paidCount: paid.length,
    pendingAmount: sumInvoiceAmounts(pending),
    total: allInvoices.length,
    totalAmount: sumInvoiceAmounts(allInvoices),
  };
}

function getVisibleInvoices(params: {
  activeTab: InvoiceTab;
  filterStatus: StatusFilter;
  invoices: AdminInvoice[];
  searchQuery: string;
}) {
  const byTab = getInvoicesForTab(params.invoices, params.activeTab);
  const byStatus =
    params.filterStatus === "all"
      ? byTab
      : byTab.filter((invoice) => invoice.status === params.filterStatus);
  const query = params.searchQuery.trim().toLowerCase();
  if (!query) return byStatus;
  return byStatus.filter((invoice) => invoiceMatchesQuery(invoice, query));
}

function getInvoicesForTab(invoices: AdminInvoice[], activeTab: InvoiceTab) {
  if (activeTab === "sent") return invoices.filter((invoice) => invoice.type === "sent");
  if (activeTab === "overdue") return invoices.filter((invoice) => invoice.status === "overdue");
  return invoices.filter((invoice) => invoice.type === "received");
}

function invoiceMatchesQuery(invoice: AdminInvoice, query: string) {
  return [
    invoice.invoice_number,
    invoice.student_name,
    invoice.student_id,
    invoice.vendor_name,
    String(invoice.amount),
  ].some((value) => value?.toLowerCase().includes(query));
}

function buildInvoiceColumns(t: Translation) {
  return [
    { key: "invoice_number", label: t("finance.invoice_number", "Invoice #") },
    { key: "type", label: t("finance.type", "Type") },
    { key: "student_name", label: t("finance.student", "Student") },
    { key: "vendor_name", label: t("finance.vendor", "Vendor") },
    { key: "amount", label: t("finance.amount", "Amount") },
    { key: "status", label: t("finance.status", "Status") },
    { key: "due_date", label: t("finance.due_date", "Due Date") },
  ];
}

function getDeleteCallbacks(params: {
  deletedInvoice: AdminInvoice;
  detailInvoice: AdminInvoice | null;
  setDeleteTarget: Dispatch<SetStateAction<AdminInvoice | null>>;
  setDetailInvoice: Dispatch<SetStateAction<AdminInvoice | null>>;
  t: Translation;
}) {
  return {
    onSuccess: () => {
      toast.success(params.t("finance.invoice_deleted", "Invoice voided"));
      params.setDeleteTarget(null);
      if (params.detailInvoice?.id === params.deletedInvoice.id) params.setDetailInvoice(null);
    },
    onError: (error: Error) => {
      toast.error(
        error.message || params.t("finance.invoice_delete_failed", "Failed to void invoice."),
      );
    },
  };
}

function getMarkPaidCallbacks(
  t: Translation,
  setDetailInvoice: Dispatch<SetStateAction<AdminInvoice | null>>,
) {
  return {
    onSuccess: (updated: AdminInvoice) => {
      toast.success(t("finance.invoice_marked_paid", "Marked as paid"));
      setDetailInvoice(updated);
    },
    onError: (error: Error) => {
      toast.error(error.message || t("finance.invoice_update_failed", "Failed to update invoice."));
    },
  };
}

function statusClasses(status: AdminInvoiceStatus) {
  switch (status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-100";
    case "pending":
      return "bg-amber-50 text-amber-700 border-amber-100";
    case "overdue":
      return "bg-rose-50 text-rose-700 border-rose-100";
    default:
      return "bg-gray-50 text-gray-700 border-gray-200";
  }
}

function invoiceParty(invoice: AdminInvoice) {
  return invoice.type === "received"
    ? invoice.vendor_name || "-"
    : invoice.student_name || invoice.student_id || "-";
}

function getPartyColumnLabel(activeTab: InvoiceTab, t: Translation) {
  return activeTab === "received" ? t("finance.vendor", "Vendor") : t("finance.student", "Student");
}

function getStatusFilter(value: string, fallback: StatusFilter): StatusFilter {
  return isStatusFilter(value) ? value : fallback;
}

function isStatusFilter(value: string): value is StatusFilter {
  return value === "all" || adminInvoiceStatuses.some((status) => status === value);
}

function isInvoiceTableLoading(data: InvoiceData) {
  return data.isLoading || (data.allInvoicesLoading && data.allInvoices.length === 0);
}

function sumInvoiceAmounts(invoices: AdminInvoice[]) {
  return invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
}

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString() : "-";
}
