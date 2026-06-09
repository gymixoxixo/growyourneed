import {
  CheckCircle,
  DollarSign,
  Download,
  Edit2,
  FileText,
  Heart,
  Loader2,
  type LucideIcon,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminPayrollRecord,
  type AdminPayrollStatus,
  adminPayrollStatuses,
} from "../../../../../shared/admin-payroll";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useDeletePayroll, usePayroll } from "../../../../hooks/admin-school/useHR";
import { exportToCSV } from "../../../../lib/export-csv";
import AddEmployeeModal from "./AddEmployeeModal";

type PayrollTab = "Employees" | "Taxes" | "Benefits";

interface PayrollStats {
  count: number;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  paidCount: number;
  averageDeduction: number;
}

interface PayrollController {
  activeTab: PayrollTab;
  setActiveTab: (tab: PayrollTab) => void;
  showModal: boolean;
  openCreate: () => void;
  closeModal: () => void;
  editTarget: AdminPayrollRecord | null;
  setEditTarget: (record: AdminPayrollRecord | null) => void;
  deleteTarget: string | null;
  setDeleteTarget: (id: string | null) => void;
  search: string;
  setSearch: (value: string) => void;
  filterStatus: AdminPayrollStatus | "";
  setFilterStatus: (status: AdminPayrollStatus | "") => void;
  records: AdminPayrollRecord[];
  statsSource: AdminPayrollRecord[];
  stats: PayrollStats;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  exportRecords: () => void;
  confirmDelete: () => void;
  deleteLoading: boolean;
}

const STATUS_STYLES: Record<AdminPayrollStatus, string> = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-100",
  pending: "bg-amber-50 text-amber-700 border-amber-100",
  cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function money(value: number): string {
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function Payroll() {
  const controller = usePayrollController();
  const { t } = useTranslation();

  if (controller.isError) {
    return (
      <ErrorState
        message={t("finance.payroll_load_failed", "Failed to load payroll.")}
        onRetry={controller.retry}
      />
    );
  }

  return <PayrollView controller={controller} />;
}

function usePayrollController(): PayrollController {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<PayrollTab>("Employees");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminPayrollRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<AdminPayrollStatus | "">("");
  const payroll = usePayrollData(filterStatus, search);
  const stats = usePayrollStats(payroll.statsSource);
  const deletePayroll = useDeletePayroll();

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
  };

  return {
    activeTab,
    setActiveTab,
    showModal,
    openCreate: () => setShowModal(true),
    closeModal,
    editTarget,
    setEditTarget,
    deleteTarget,
    setDeleteTarget,
    search,
    setSearch,
    filterStatus,
    setFilterStatus,
    ...payroll,
    stats,
    exportRecords: () => exportPayrollRecords(payroll.records, t),
    confirmDelete: () =>
      confirmPayrollDelete(deleteTarget, deletePayroll.mutate, setDeleteTarget, t),
    deleteLoading: deletePayroll.isPending,
  };
}

function usePayrollData(filterStatus: AdminPayrollStatus | "", search: string) {
  const payrollFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: search.trim() || undefined,
    }),
    [filterStatus, search],
  );
  const payrollQuery = usePayroll(payrollFilters);
  const allPayrollQuery = usePayroll();
  const records = payrollQuery.data ?? [];

  return {
    records,
    statsSource: allPayrollQuery.data ?? records,
    isLoading: payrollQuery.isLoading,
    isError: payrollQuery.isError,
    retry: () => {
      payrollQuery.refetch();
    },
  };
}

function usePayrollStats(statsSource: AdminPayrollRecord[]): PayrollStats {
  return useMemo(() => {
    const totalGross = statsSource.reduce((sum, row) => sum + row.amount, 0);
    const totalDeductions = statsSource.reduce((sum, row) => sum + (row.deductions ?? 0), 0);
    const totalNet = statsSource.reduce(
      (sum, row) => sum + (row.net_amount ?? row.amount - row.deductions),
      0,
    );
    const paidCount = statsSource.filter((row) => row.status === "paid").length;

    return {
      count: statsSource.length,
      totalGross,
      totalDeductions,
      totalNet,
      paidCount,
      averageDeduction: statsSource.length ? totalDeductions / statsSource.length : 0,
    };
  }, [statsSource]);
}

function PayrollView({ controller }: { controller: PayrollController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <PayrollSummary controller={controller} />
      <PayrollContent controller={controller} />
      <PayrollModals controller={controller} />
    </motion.div>
  );
}

function PayrollSummary({ controller }: { controller: PayrollController }) {
  const summaryItems = usePayrollSummaryItems(controller.stats);

  return (
    <SummaryChipStrip
      items={summaryItems}
      leading={
        <PayrollTabs activeTab={controller.activeTab} setActiveTab={controller.setActiveTab} />
      }
    />
  );
}

function usePayrollSummaryItems(stats: PayrollStats): SummaryChipItem[] {
  const { t } = useTranslation();

  return [
    payrollSummaryChip({
      key: "gross",
      label: t("finance.total_payroll", "Total Payroll"),
      value: money(stats.totalGross),
      meta: t("finance.payroll_employee_count", {
        defaultValue: `${stats.count} employees`,
        count: stats.count,
      }),
      icon: DollarSign,
      color: "indigo",
    }),
    payrollSummaryChip({
      key: "net",
      label: t("finance.net_pay", "Net Pay"),
      value: money(stats.totalNet),
      meta: t("finance.payroll_processed_count", {
        defaultValue: `${stats.paidCount} processed`,
        count: stats.paidCount,
      }),
      icon: CheckCircle,
      color: "emerald",
    }),
    payrollSummaryChip({
      key: "deductions",
      label: t("finance.deductions", "Deductions"),
      value: money(stats.totalDeductions),
      meta: t("finance.payroll_recorded_deductions", "Recorded deductions"),
      icon: FileText,
      color: "amber",
    }),
    payrollSummaryChip({
      key: "completion",
      label: t("finance.completion_rate", "Completion Rate"),
      value: `${stats.count ? Math.round((stats.paidCount / stats.count) * 100) : 0}%`,
      meta: t("finance.payroll_cycle", "Payroll cycle"),
      icon: Users,
      color: "violet",
    }),
  ];
}

function payrollSummaryChip(options: PayrollSummaryChipOptions): SummaryChipItem {
  const colorClasses = SUMMARY_COLOR_CLASSES[options.color];

  return {
    key: options.key,
    label: options.label,
    value: options.value,
    meta: options.meta,
    icon: options.icon,
    iconClassName: colorClasses.icon,
    iconContainerClassName: colorClasses.iconContainer,
    surfaceClassName: colorClasses.surface,
  };
}

interface PayrollSummaryChipOptions {
  key: string;
  label: string;
  value: ReactNode;
  meta: ReactNode;
  icon: LucideIcon;
  color: keyof typeof SUMMARY_COLOR_CLASSES;
}

const SUMMARY_COLOR_CLASSES = {
  indigo: {
    icon: "text-indigo-600",
    iconContainer: "bg-indigo-50",
    surface: "ring-indigo-100",
  },
  emerald: {
    icon: "text-emerald-600",
    iconContainer: "bg-emerald-50",
    surface: "ring-emerald-100",
  },
  amber: {
    icon: "text-amber-600",
    iconContainer: "bg-amber-50",
    surface: "ring-amber-100",
  },
  violet: {
    icon: "text-violet-600",
    iconContainer: "bg-violet-50",
    surface: "ring-violet-100",
  },
} as const;

function PayrollTabs({
  activeTab,
  setActiveTab,
}: {
  activeTab: PayrollTab;
  setActiveTab: (tab: PayrollTab) => void;
}) {
  const { t } = useTranslation();
  const tabs = payrollTabs(t);

  return (
    <div className="flex items-center gap-1.5 flex-wrap bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-gray-200/80 shadow-xs">
      {tabs.map((tab) => (
        <PayrollTabButton
          key={tab.key}
          tab={tab}
          active={activeTab === tab.key}
          onClick={() => setActiveTab(tab.key)}
        />
      ))}
    </div>
  );
}

function payrollTabs(t: ReturnType<typeof useTranslation>["t"]) {
  return [
    { key: "Employees" as const, icon: Users, label: t("nav.hr") },
    { key: "Taxes" as const, icon: FileText, label: t("finance.taxes_v2") },
    { key: "Benefits" as const, icon: Heart, label: t("finance.benefits", "Benefits") },
  ];
}

function PayrollTabButton({
  tab,
  active,
  onClick,
}: {
  tab: ReturnType<typeof payrollTabs>[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = tab.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
        active
          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
          : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <Icon className={`w-4 h-4 ${active ? "text-indigo-100" : "text-slate-400"}`} />
      {tab.label}
    </button>
  );
}

function PayrollContent({ controller }: { controller: PayrollController }) {
  return (
    <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
      {controller.activeTab === "Employees" && <PayrollEmployees controller={controller} />}
      {controller.activeTab === "Taxes" && <PayrollTaxes controller={controller} />}
      {controller.activeTab === "Benefits" && <PayrollBenefits controller={controller} />}
    </div>
  );
}

function PayrollEmployees({ controller }: { controller: PayrollController }) {
  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      <PayrollEmployeesHeader controller={controller} />
      <PayrollFilters controller={controller} />
      {controller.isLoading ? (
        <PayrollLoading />
      ) : (
        <PayrollTable
          records={controller.records}
          onEdit={controller.setEditTarget}
          onDelete={controller.setDeleteTarget}
        />
      )}
    </div>
  );
}

function PayrollEmployeesHeader({ controller }: { controller: PayrollController }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
      <h2 className="text-xl font-bold text-gray-900">{t("finance.payroll_records")}</h2>
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={controller.exportRecords}
          disabled={controller.records.length === 0}
          className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {t("subnav.export")}
        </button>
        <button
          type="button"
          onClick={controller.openCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          {t("finance.create_payroll", "Create Payroll")}
        </button>
      </div>
    </div>
  );
}

function PayrollFilters({ controller }: { controller: PayrollController }) {
  const { t } = useTranslation();
  const statusFilters = usePayrollStatusFilters();

  return (
    <div className="flex flex-col md:flex-row gap-2 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={controller.search}
          onChange={(event) => controller.setSearch(event.target.value)}
          placeholder={t(
            "finance.payroll_search_placeholder",
            "Search employees, email, period, or user ID...",
          )}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
        />
      </div>
      <PayrollStatusFilters controller={controller} statusFilters={statusFilters} />
    </div>
  );
}

function usePayrollStatusFilters() {
  const { t } = useTranslation();

  return useMemo<Array<{ key: AdminPayrollStatus | ""; label: string }>>(
    () => [
      { key: "", label: t("common.all", "All") },
      ...adminPayrollStatuses.map((status) => ({
        key: status,
        label: t(`finance.payroll_status.${status}`, titleCase(status)),
      })),
    ],
    [t],
  );
}

function PayrollStatusFilters({
  controller,
  statusFilters,
}: {
  controller: PayrollController;
  statusFilters: Array<{ key: AdminPayrollStatus | ""; label: string }>;
}) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {statusFilters.map((statusFilter) => (
        <button
          type="button"
          key={statusFilter.key}
          onClick={() => controller.setFilterStatus(statusFilter.key)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
            controller.filterStatus === statusFilter.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {statusFilter.label}
        </button>
      ))}
    </div>
  );
}

function PayrollTaxes({ controller }: { controller: PayrollController }) {
  const { t } = useTranslation();
  const taxCards = payrollTaxCards(controller.stats, t);

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      <h2 className="text-xl font-bold text-gray-900">{t("finance.taxes_v2")}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {taxCards.map((item) => (
          <PayrollMetricCard key={item.label} item={item} />
        ))}
      </div>
      <PayrollTable records={controller.records} mode="tax" />
    </div>
  );
}

function payrollTaxCards(stats: PayrollStats, t: ReturnType<typeof useTranslation>["t"]) {
  return [
    {
      label: t("finance.total_gross", "Total Gross"),
      value: money(stats.totalGross),
      className: "text-gray-900",
    },
    {
      label: t("finance.estimated_federal_tax", "Est. Federal Tax"),
      value: money(stats.totalGross * 0.22),
      className: "text-red-600",
    },
    {
      label: t("finance.estimated_social_security", "Est. Social Security"),
      value: money(stats.totalGross * 0.062),
      className: "text-amber-600",
    },
    {
      label: t("finance.estimated_medicare", "Est. Medicare"),
      value: money(stats.totalGross * 0.0145),
      className: "text-blue-600",
    },
  ];
}

function PayrollMetricCard({ item }: { item: ReturnType<typeof payrollTaxCards>[number] }) {
  return (
    <div className="p-5 bg-white border border-gray-200 rounded-2xl">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
        {item.label}
      </p>
      <p className={`text-2xl font-bold ${item.className}`}>{item.value}</p>
    </div>
  );
}

function PayrollBenefits({ controller }: { controller: PayrollController }) {
  const { t } = useTranslation();
  const cards = payrollBenefitCards(controller.stats, controller.statsSource, t);

  return (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Heart className="w-5 h-5 text-rose-500" />
        {t("finance.benefits", "Benefits")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((item) => (
          <PayrollMetricCard key={item.label} item={item} />
        ))}
      </div>
      <PayrollBenefitsNote statsSource={controller.statsSource} />
    </div>
  );
}

function payrollBenefitCards(
  stats: PayrollStats,
  statsSource: AdminPayrollRecord[],
  t: ReturnType<typeof useTranslation>["t"],
) {
  return [
    {
      label: t("finance.records_with_deductions", "Records With Deductions"),
      value: String(statsSource.filter((row) => row.deductions > 0).length),
      className: "text-gray-900",
    },
    {
      label: t("finance.total_deductions", "Total Deductions"),
      value: money(stats.totalDeductions),
      className: "text-amber-600",
    },
    {
      label: t("finance.average_deduction", "Average Deduction"),
      value: money(stats.averageDeduction),
      className: "text-indigo-600",
    },
  ];
}

function PayrollBenefitsNote({ statsSource }: { statsSource: AdminPayrollRecord[] }) {
  const { t } = useTranslation();

  if (statsSource.length === 0) {
    return <PayrollEmptyState />;
  }

  return (
    <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-2xl p-5">
      {t(
        "finance.benefits_payroll_note",
        "Benefits are represented here only where they appear as payroll deductions.",
      )}
    </p>
  );
}

function PayrollLoading() {
  return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  );
}

function PayrollModals({ controller }: { controller: PayrollController }) {
  const { t } = useTranslation();
  const { deleteTarget, editTarget } = controller;

  return (
    <>
      <AddEmployeeModal
        isOpen={controller.showModal || editTarget !== null}
        onClose={controller.closeModal}
        record={editTarget}
      />
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("finance.delete_payroll_record", "Delete Payroll Record")}
        message={t(
          "finance.delete_payroll_message",
          "Are you sure you want to delete this payroll record?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={controller.deleteLoading}
        onConfirm={controller.confirmDelete}
        onCancel={() => controller.setDeleteTarget(null)}
      />
    </>
  );
}

interface PayrollTableProps {
  records: AdminPayrollRecord[];
  mode?: "default" | "tax";
  onEdit?: (record: AdminPayrollRecord) => void;
  onDelete?: (id: string) => void;
}

function PayrollTable({ records, mode = "default", onEdit, onDelete }: PayrollTableProps) {
  if (records.length === 0) {
    return <PayrollEmptyState />;
  }

  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
      <table className="w-full text-start border-collapse">
        <PayrollTableHead mode={mode} />
        <tbody className="divide-y divide-gray-100">
          {records.map((record) => (
            <PayrollTableRow
              key={record.id}
              record={record}
              mode={mode}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PayrollTableHead({ mode }: { mode: "default" | "tax" }) {
  const { t } = useTranslation();

  return (
    <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
      <tr>
        <PayrollTableHeader>{t("finance.employee", "Employee")}</PayrollTableHeader>
        <PayrollTableHeader>{t("finance.period")}</PayrollTableHeader>
        <PayrollTableHeader>{t("finance.amount")}</PayrollTableHeader>
        <PayrollTableHeader>
          {mode === "tax"
            ? t("finance.estimated_tax", "Est. Tax")
            : t("finance.net_pay", "Net Pay")}
        </PayrollTableHeader>
        <PayrollTableHeader>{t("finance.status")}</PayrollTableHeader>
        {mode === "default" && (
          <PayrollTableHeader align="end">{t("common.actions", "Actions")}</PayrollTableHeader>
        )}
      </tr>
    </thead>
  );
}

function PayrollTableHeader({ children, align }: { children: ReactNode; align?: "start" | "end" }) {
  const alignClassName = align === "end" ? "text-end" : "";

  return (
    <th
      className={`py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 ${alignClassName}`}
    >
      {children}
    </th>
  );
}

function PayrollTableRow({ record, mode, onEdit, onDelete }: PayrollTableRowProps) {
  const { t } = useTranslation();
  const netOrTaxAmount =
    mode === "tax"
      ? record.amount * 0.22
      : (record.net_amount ?? record.amount - record.deductions);

  return (
    <tr className="hover:bg-gray-50/50 transition-colors group">
      <td className="py-4 px-6">
        <p className="font-medium text-gray-900">
          {record.employee_name ?? record.user_id.slice(0, 8)}
        </p>
        {record.employee_email && <p className="text-xs text-gray-500">{record.employee_email}</p>}
      </td>
      <td className="py-4 px-6 text-sm text-gray-500">{record.pay_period}</td>
      <td className="py-4 px-6 text-sm font-bold text-gray-900">{money(record.amount)}</td>
      <td className="py-4 px-6 text-sm font-medium text-gray-700">{money(netOrTaxAmount)}</td>
      <td className="py-4 px-6">
        <span
          className={`px-2 py-1 text-[10px] font-bold uppercase rounded-md border ${STATUS_STYLES[record.status]}`}
        >
          {t(`finance.payroll_status.${record.status}`, titleCase(record.status))}
        </span>
      </td>
      {mode === "default" && (
        <PayrollRowActions record={record} onEdit={onEdit} onDelete={onDelete} />
      )}
    </tr>
  );
}

interface PayrollTableRowProps {
  record: AdminPayrollRecord;
  mode: "default" | "tax";
  onEdit?: (record: AdminPayrollRecord) => void;
  onDelete?: (id: string) => void;
}

function PayrollRowActions({
  record,
  onEdit,
  onDelete,
}: {
  record: AdminPayrollRecord;
  onEdit?: (record: AdminPayrollRecord) => void;
  onDelete?: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <td className="py-4 px-6 text-end">
      <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onEdit?.(record)}
          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
          aria-label={t("common.edit", "Edit")}
        >
          <Edit2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete?.(record.id)}
          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
          aria-label={t("common.delete", "Delete")}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </td>
  );
}

function PayrollEmptyState() {
  const { t } = useTranslation();

  return (
    <div className="py-20 text-center text-gray-400 italic border border-dashed rounded-3xl">
      {t("finance.no_records")}
    </div>
  );
}

function exportPayrollRecords(
  records: AdminPayrollRecord[],
  t: ReturnType<typeof useTranslation>["t"],
) {
  exportToCSV(records, "payroll.csv", [
    { key: "employee_name", label: "Employee" },
    { key: "employee_email", label: "Email" },
    { key: "pay_period", label: "Period" },
    { key: "amount", label: "Gross" },
    { key: "deductions", label: "Deductions" },
    { key: "net_amount", label: "Net" },
    { key: "status", label: "Status" },
  ]);
  toast.success(t("finance.payroll_exported", "Payroll exported"));
}

function confirmPayrollDelete(
  deleteTarget: string | null,
  mutate: ReturnType<typeof useDeletePayroll>["mutate"],
  setDeleteTarget: (id: string | null) => void,
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (!deleteTarget) return;

  mutate(deleteTarget, {
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success(t("finance.record_deleted", "Record deleted"));
    },
    onError: () =>
      toast.error(t("finance.payroll_delete_failed", "Failed to delete payroll record.")),
  });
}
