import {
  CheckCircle,
  DollarSign,
  Download,
  Edit2,
  FileText,
  Heart,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminPayrollStatuses,
  type AdminPayrollRecord,
  type AdminPayrollStatus,
} from "../../../../../shared/admin-payroll";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useDeletePayroll,
  usePayroll,
} from "../../../../hooks/admin-school/useHR";
import { exportToCSV } from "../../../../lib/export-csv";
import AddEmployeeModal from "./AddEmployeeModal";

type PayrollTab = "Employees" | "Taxes" | "Benefits";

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
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<PayrollTab>("Employees");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminPayrollRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<AdminPayrollStatus | "">("");

  const payrollFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: search.trim() || undefined,
    }),
    [filterStatus, search],
  );

  const {
    data: payrolls,
    isLoading,
    isError,
    refetch,
  } = usePayroll(payrollFilters);
  const { data: allPayrolls } = usePayroll();
  const deletePayroll = useDeletePayroll();

  const records = payrolls ?? [];
  const statsSource = allPayrolls ?? records;

  const stats = useMemo(() => {
    const totalGross = statsSource.reduce((sum, row) => sum + row.amount, 0);
    const totalDeductions = statsSource.reduce(
      (sum, row) => sum + (row.deductions ?? 0),
      0,
    );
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
      averageDeduction: statsSource.length
        ? totalDeductions / statsSource.length
        : 0,
    };
  }, [statsSource]);

  const summaryItems = [
    {
      key: "gross",
      label: t("finance.total_payroll", "Total Payroll"),
      value: money(stats.totalGross),
      meta: t("finance.payroll_employee_count", {
        defaultValue: `${stats.count} employees`,
        count: stats.count,
      }),
      icon: DollarSign,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "net",
      label: t("finance.net_pay", "Net Pay"),
      value: money(stats.totalNet),
      meta: t("finance.payroll_processed_count", {
        defaultValue: `${stats.paidCount} processed`,
        count: stats.paidCount,
      }),
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "deductions",
      label: t("finance.deductions", "Deductions"),
      value: money(stats.totalDeductions),
      meta: t("finance.payroll_recorded_deductions", "Recorded deductions"),
      icon: FileText,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "completion",
      label: t("finance.completion_rate", "Completion Rate"),
      value: `${
        stats.count ? Math.round((stats.paidCount / stats.count) * 100) : 0
      }%`,
      meta: t("finance.payroll_cycle", "Payroll cycle"),
      icon: Users,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const statusFilters = useMemo<Array<{ key: AdminPayrollStatus | ""; label: string }>>(
    () => [
      { key: "", label: t("common.all", "All") },
      ...adminPayrollStatuses.map((status) => ({
        key: status,
        label: t(`finance.payroll_status.${status}`, titleCase(status)),
      })),
    ],
    [t],
  );

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
  };

  const handleExport = () => {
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
  };

  const renderTaxes = () => {
    const estimatedFederalTax = stats.totalGross * 0.22;
    const estimatedSocialSecurity = stats.totalGross * 0.062;
    const estimatedMedicare = stats.totalGross * 0.0145;

    return (
      <div className="flex-1 flex flex-col min-h-0 gap-4">
        <h2 className="text-xl font-bold text-gray-900">
          {t("finance.taxes_v2")}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              label: t("finance.total_gross", "Total Gross"),
              value: money(stats.totalGross),
              className: "text-gray-900",
            },
            {
              label: t("finance.estimated_federal_tax", "Est. Federal Tax"),
              value: money(estimatedFederalTax),
              className: "text-red-600",
            },
            {
              label: t(
                "finance.estimated_social_security",
                "Est. Social Security",
              ),
              value: money(estimatedSocialSecurity),
              className: "text-amber-600",
            },
            {
              label: t("finance.estimated_medicare", "Est. Medicare"),
              value: money(estimatedMedicare),
              className: "text-blue-600",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="p-5 bg-white border border-gray-200 rounded-2xl"
            >
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                {item.label}
              </p>
              <p className={`text-2xl font-bold ${item.className}`}>
                {item.value}
              </p>
            </div>
          ))}
        </div>
        <PayrollTable records={records} mode="tax" />
      </div>
    );
  };

  const renderBenefits = () => (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Heart className="w-5 h-5 text-rose-500" />
        {t("finance.benefits", "Benefits")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 bg-white border border-gray-200 rounded-2xl">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
            {t("finance.records_with_deductions", "Records With Deductions")}
          </p>
          <p className="text-2xl font-bold text-gray-900">
            {statsSource.filter((row) => row.deductions > 0).length}
          </p>
        </div>
        <div className="p-5 bg-white border border-gray-200 rounded-2xl">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
            {t("finance.total_deductions", "Total Deductions")}
          </p>
          <p className="text-2xl font-bold text-amber-600">
            {money(stats.totalDeductions)}
          </p>
        </div>
        <div className="p-5 bg-white border border-gray-200 rounded-2xl">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
            {t("finance.average_deduction", "Average Deduction")}
          </p>
          <p className="text-2xl font-bold text-indigo-600">
            {money(stats.averageDeduction)}
          </p>
        </div>
      </div>
      {statsSource.length === 0 ? (
        <div className="py-20 text-center text-gray-400 italic border border-dashed rounded-3xl">
          {t("finance.no_records")}
        </div>
      ) : (
        <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-2xl p-5">
          {t(
            "finance.benefits_payroll_note",
            "Benefits are represented here only where they appear as payroll deductions.",
          )}
        </p>
      )}
    </div>
  );

  const renderEmployees = () => (
    <div className="flex-1 flex flex-col min-h-0 gap-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">
          {t("finance.payroll_records")}
        </h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={handleExport}
            disabled={records.length === 0}
            className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {t("subnav.export")}
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {t("finance.create_payroll", "Create Payroll")}
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-2 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              "finance.payroll_search_placeholder",
              "Search employees, email, period, or user ID...",
            )}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {statusFilters.map((statusFilter) => (
            <button
              key={statusFilter.key}
              onClick={() => setFilterStatus(statusFilter.key)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                filterStatus === statusFilter.key
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {statusFilter.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        </div>
      ) : (
        <PayrollTable
          records={records}
          onEdit={setEditTarget}
          onDelete={setDeleteTarget}
        />
      )}
    </div>
  );

  if (isError) {
    return (
      <ErrorState
        message={t("finance.payroll_load_failed", "Failed to load payroll.")}
        onRetry={() => void refetch()}
      />
    );
  }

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
            {[
              {
                key: "Employees" as const,
                icon: Users,
                label: t("nav.hr"),
              },
              {
                key: "Taxes" as const,
                icon: FileText,
                label: t("finance.taxes_v2"),
              },
              {
                key: "Benefits" as const,
                icon: Heart,
                label: t("finance.benefits", "Benefits"),
              },
            ].map((tab) => (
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
                    activeTab === tab.key
                      ? "text-indigo-100"
                      : "text-slate-400"
                  }`}
                />
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {activeTab === "Employees" && renderEmployees()}
        {activeTab === "Taxes" && renderTaxes()}
        {activeTab === "Benefits" && renderBenefits()}
      </div>

      <AddEmployeeModal
        isOpen={showModal || editTarget !== null}
        onClose={closeModal}
        record={editTarget}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("finance.delete_payroll_record", "Delete Payroll Record")}
        message={t(
          "finance.delete_payroll_message",
          "Are you sure you want to delete this payroll record?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={deletePayroll.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deletePayroll.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("finance.record_deleted", "Record deleted"));
              },
              onError: () =>
                toast.error(
                  t(
                    "finance.payroll_delete_failed",
                    "Failed to delete payroll record.",
                  ),
                ),
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}

interface PayrollTableProps {
  records: AdminPayrollRecord[];
  mode?: "default" | "tax";
  onEdit?: (record: AdminPayrollRecord) => void;
  onDelete?: (id: string) => void;
}

function PayrollTable({
  records,
  mode = "default",
  onEdit,
  onDelete,
}: PayrollTableProps) {
  const { t } = useTranslation();

  if (records.length === 0) {
    return (
      <div className="py-20 text-center text-gray-400 italic border border-dashed rounded-3xl">
        {t("finance.no_records")}
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
      <table className="w-full text-start border-collapse">
        <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
          <tr>
            <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
              {t("finance.employee", "Employee")}
            </th>
            <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
              {t("finance.period")}
            </th>
            <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
              {t("finance.amount")}
            </th>
            <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
              {mode === "tax"
                ? t("finance.estimated_tax", "Est. Tax")
                : t("finance.net_pay", "Net Pay")}
            </th>
            <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
              {t("finance.status")}
            </th>
            {mode === "default" && (
              <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                {t("common.actions", "Actions")}
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {records.map((record) => (
            <tr
              key={record.id}
              className="hover:bg-gray-50/50 transition-colors group"
            >
              <td className="py-4 px-6">
                <p className="font-medium text-gray-900">
                  {record.employee_name ?? record.user_id.slice(0, 8)}
                </p>
                {record.employee_email && (
                  <p className="text-xs text-gray-500">
                    {record.employee_email}
                  </p>
                )}
              </td>
              <td className="py-4 px-6 text-sm text-gray-500">
                {record.pay_period}
              </td>
              <td className="py-4 px-6 text-sm font-bold text-gray-900">
                {money(record.amount)}
              </td>
              <td className="py-4 px-6 text-sm font-medium text-gray-700">
                {mode === "tax"
                  ? money(record.amount * 0.22)
                  : money(record.net_amount ?? record.amount - record.deductions)}
              </td>
              <td className="py-4 px-6">
                <span
                  className={`px-2 py-1 text-[10px] font-bold uppercase rounded-md border ${STATUS_STYLES[record.status]}`}
                >
                  {t(
                    `finance.payroll_status.${record.status}`,
                    titleCase(record.status),
                  )}
                </span>
              </td>
              {mode === "default" && (
                <td className="py-4 px-6 text-end">
                  <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => onEdit?.(record)}
                      className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                      aria-label={t("common.edit", "Edit")}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDelete?.(record.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      aria-label={t("common.delete", "Delete")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
