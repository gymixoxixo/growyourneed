import {
  Activity,
  BookOpen,
  Clock,
  DollarSign,
  Download,
  Edit2,
  FileText,
  Loader2,
  type LucideIcon,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminCustomReportDatasets,
  adminCustomReportQueryTypeLabels,
} from "../../../../../shared/admin-custom-reports";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  type CustomReport,
  type ReportRunResult,
  useCustomReports,
  useDeleteCustomReport,
  useExportReport,
  useRunReport,
} from "../../../../hooks/admin-school/useCustomReports";
import {
  useAcademicReport,
  useAuditLogs,
  useFinancialReport,
} from "../../../../hooks/admin-school/useReports";
import NewReportModal from "./NewReportModal";
import RunResultViewer from "./RunResultViewer";

interface ReportsController {
  reports: CustomReport[];
  isLoading: boolean;
  isError: boolean;
  snapshotLoading: boolean;
  snapshotError: boolean;
  snapshotItems: ReportSnapshotItem[];
  isModalOpen: boolean;
  editTarget: CustomReport | null;
  deleteTarget: string | null;
  runResults: ReportRunResult | null;
  runningReport: CustomReport | null;
  runningId: string | null;
  exportingId: string | null;
  deleteLoading: boolean;
  retryReports: () => void;
  openCreate: () => void;
  openEdit: (report: CustomReport) => void;
  closeModal: () => void;
  setDeleteTarget: (id: string | null) => void;
  runSelectedReport: (report: CustomReport) => Promise<void>;
  exportSelectedReport: (report: CustomReport) => Promise<void>;
  deleteSelectedReport: () => Promise<void>;
  closeResults: () => void;
}

interface ReportSnapshotItem {
  key: string;
  label: string;
  value: string | number;
  icon: LucideIcon;
  surfaceClassName: string;
  iconClassName: string;
  iconContainerClassName: string;
}

interface SnapshotItemOptions {
  key: string;
  label: string;
  value: string | number;
  icon: LucideIcon;
  color: keyof typeof SNAPSHOT_COLORS;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function sumTotals(rows: Array<{ total: number }>): number {
  return rows.reduce((sum, row) => sum + row.total, 0);
}

function formatReportDate(iso: string | null, fallback: string): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function Reports() {
  const controller = useReportsController();
  const { t } = useTranslation();

  if (controller.isLoading) {
    return <ReportsLoading label={t("common.loading", "Loading")} />;
  }

  if (controller.isError) {
    return (
      <ErrorState
        message={t("reports.load_failed", "Failed to load reports")}
        onRetry={controller.retryReports}
      />
    );
  }

  return <ReportsView controller={controller} />;
}

function useReportsController(): ReportsController {
  const data = useReportsData();
  const state = useReportsUiState();
  const actions = useReportsActions(data, state);
  const snapshotItems = useReportSnapshotItems(data);

  return {
    ...data,
    ...state,
    ...actions,
    snapshotItems,
    deleteLoading: data.deleteReport.isPending,
  };
}

function useReportsData() {
  const reportsQuery = useCustomReports();
  const deleteReport = useDeleteCustomReport();
  const runReport = useRunReport();
  const exportReport = useExportReport();
  const financialReport = useFinancialReport();
  const academicReport = useAcademicReport();
  const auditLogs = useAuditLogs(1, 5);
  const snapshotLoading =
    financialReport.isLoading || academicReport.isLoading || auditLogs.isLoading;
  const snapshotError = financialReport.isError || academicReport.isError || auditLogs.isError;

  return {
    reports: reportsQuery.data ?? [],
    isLoading: reportsQuery.isLoading,
    isError: reportsQuery.isError,
    retryReports: () => {
      reportsQuery.refetch();
    },
    deleteReport,
    runReport,
    exportReport,
    financialReport,
    academicReport,
    auditLogs,
    snapshotLoading,
    snapshotError,
  };
}

function useReportsUiState() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CustomReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<ReportRunResult | null>(null);
  const [runningReport, setRunningReportState] = useState<CustomReport | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  return {
    isModalOpen,
    setIsModalOpen,
    editTarget,
    setEditTarget,
    deleteTarget,
    setDeleteTarget,
    runResults,
    setRunResults,
    runningReport,
    setRunningReportState,
    runningId,
    setRunningId,
    exportingId,
    setExportingId,
  };
}

function useReportsActions(data: ReportsDataState, state: ReportsUiState) {
  const { t } = useTranslation();
  const openCreate = () => {
    state.setEditTarget(null);
    state.setIsModalOpen(true);
  };
  const openEdit = (report: CustomReport) => {
    state.setEditTarget(report);
    state.setIsModalOpen(true);
  };
  const closeModal = () => {
    state.setIsModalOpen(false);
    state.setEditTarget(null);
  };

  return {
    openCreate,
    openEdit,
    closeModal,
    runSelectedReport: (report: CustomReport) => runSelectedReport(report, data, state, t),
    exportSelectedReport: (report: CustomReport) => exportSelectedReport(report, data, state, t),
    deleteSelectedReport: () => deleteSelectedReport(data, state, t),
    closeResults: () => {
      state.setRunResults(null);
      state.setRunningReportState(null);
    },
  };
}

type ReportsDataState = ReturnType<typeof useReportsData>;
type ReportsUiState = ReturnType<typeof useReportsUiState>;

function useReportSnapshotItems(data: ReportsDataState): ReportSnapshotItem[] {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");
  const totalInvoiceValue = data.financialReport.data
    ? sumTotals(data.financialReport.data.invoices)
    : 0;
  const totalPayrollValue = data.financialReport.data
    ? sumTotals(data.financialReport.data.payroll)
    : 0;
  const attendanceRate = data.academicReport.data?.attendance_rate.rate;

  return [
    snapshotItem({
      key: "invoice-total",
      label: t("reports.invoice_total", "Invoice Total"),
      value: `$${totalInvoiceValue.toLocaleString()}`,
      icon: DollarSign,
      color: "emerald",
    }),
    snapshotItem({
      key: "payroll-total",
      label: t("reports.payroll_total", "Payroll Total"),
      value: `$${totalPayrollValue.toLocaleString()}`,
      icon: Activity,
      color: "sky",
    }),
    snapshotItem({
      key: "attendance-rate",
      label: t("reports.attendance_rate", "Attendance Rate"),
      value:
        attendanceRate === null || attendanceRate === undefined
          ? notAvailable
          : `${attendanceRate}%`,
      icon: BookOpen,
      color: "indigo",
    }),
    snapshotItem({
      key: "audit-events",
      label: t("reports.audit_events", "Audit Events"),
      value: data.auditLogs.data?.total ?? 0,
      icon: FileText,
      color: "amber",
    }),
  ];
}

function snapshotItem(options: SnapshotItemOptions): ReportSnapshotItem {
  const colors = SNAPSHOT_COLORS[options.color];

  return {
    key: options.key,
    label: options.label,
    value: options.value,
    icon: options.icon,
    surfaceClassName: colors.surface,
    iconClassName: colors.icon,
    iconContainerClassName: colors.iconContainer,
  };
}

const SNAPSHOT_COLORS = {
  emerald: {
    surface: "border-emerald-100 bg-emerald-50/40",
    icon: "text-emerald-600",
    iconContainer: "bg-emerald-100",
  },
  sky: {
    surface: "border-sky-100 bg-sky-50/40",
    icon: "text-sky-600",
    iconContainer: "bg-sky-100",
  },
  indigo: {
    surface: "border-indigo-100 bg-indigo-50/40",
    icon: "text-indigo-600",
    iconContainer: "bg-indigo-100",
  },
  amber: {
    surface: "border-amber-100 bg-amber-50/40",
    icon: "text-amber-600",
    iconContainer: "bg-amber-100",
  },
} as const;

function ReportsView({ controller }: { controller: ReportsController }) {
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto no-scrollbar">
      <ReportsHeader onCreate={controller.openCreate} />
      <ReportSnapshotSection controller={controller} />
      <ReportsList controller={controller} />
      <ReportsOverlays controller={controller} />
    </div>
  );
}

function ReportsLoading({ label }: { label: string }) {
  return (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-label={label} />
    </div>
  );
}

function ReportsHeader({ onCreate }: { onCreate: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {t("reports.custom_reports", "Custom Reports")}
        </h1>
        <p className="mt-0.5 text-sm text-gray-500">
          {t("reports.subtitle", "Build and run reports against your school data")}
        </p>
      </div>
      <NewReportButton onClick={onCreate} />
    </div>
  );
}

function NewReportButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
    >
      <Plus className="h-4 w-4" />
      {t("reports.new_report", "New Report")}
    </button>
  );
}

function ReportSnapshotSection({ controller }: { controller: ReportsController }) {
  const { t } = useTranslation();

  return (
    <section className="space-y-4">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500">
            {t("reports.school_snapshots", "School Report Snapshots")}
          </h2>
          <p className="text-sm text-gray-500">
            {t(
              "reports.school_snapshots_desc",
              "Live financial, academic, and audit summaries from school records.",
            )}
          </p>
        </div>
        {controller.snapshotLoading && <SnapshotLoading />}
      </div>
      {controller.snapshotError ? <SnapshotError /> : <SnapshotGrid controller={controller} />}
    </section>
  );
}

function SnapshotLoading() {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-2 text-sm text-indigo-600">
      <Loader2 className="h-4 w-4 animate-spin" />
      {t("common.loading", "Loading")}
    </span>
  );
}

function SnapshotError() {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
      {t("reports.snapshot_load_failed", "Report snapshots could not be loaded.")}
    </div>
  );
}

function SnapshotGrid({ controller }: { controller: ReportsController }) {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {controller.snapshotItems.map((item) => (
        <SnapshotCard
          key={item.key}
          item={item}
          value={controller.snapshotLoading ? notAvailable : item.value}
        />
      ))}
    </div>
  );
}

function SnapshotCard({ item, value }: { item: ReportSnapshotItem; value: string | number }) {
  const Icon = item.icon;

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${item.surfaceClassName}`}
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconContainerClassName}`}
      >
        <Icon className={`h-5 w-5 ${item.iconClassName}`} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-gray-500">
          {item.label}
        </p>
        <p className="text-lg font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function ReportsList({ controller }: { controller: ReportsController }) {
  if (controller.reports.length === 0) {
    return <ReportsEmptyState onCreate={controller.openCreate} />;
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {controller.reports.map((report, index) => (
        <ReportCard key={report.id} report={report} index={index} controller={controller} />
      ))}
    </div>
  );
}

function ReportsEmptyState({ onCreate }: { onCreate: () => void }) {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-24 text-center"
    >
      <div className="mb-4 rounded-3xl bg-indigo-50 p-5">
        <FileText className="h-10 w-10 text-indigo-400" />
      </div>
      <h3 className="mb-1 text-lg font-semibold text-gray-900">
        {t("reports.no_reports", "No reports yet")}
      </h3>
      <p className="max-w-xs text-sm text-gray-500">
        {t(
          "reports.no_reports_desc",
          "Create your first custom report to query and export your school data.",
        )}
      </p>
      <div className="mt-5">
        <NewReportButton onClick={onCreate} />
      </div>
    </motion.div>
  );
}

function ReportCard({
  report,
  index,
  controller,
}: {
  report: CustomReport;
  index: number;
  controller: ReportsController;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex flex-col gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
    >
      <ReportCardHeader
        report={report}
        onEdit={controller.openEdit}
        onDelete={controller.setDeleteTarget}
      />
      <ReportBadges report={report} />
      <ReportLastRun report={report} />
      <ReportActions report={report} controller={controller} />
    </motion.div>
  );
}

function ReportCardHeader({
  report,
  onEdit,
  onDelete,
}: {
  report: CustomReport;
  onEdit: (report: CustomReport) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3">
        <div className="shrink-0 rounded-xl bg-indigo-50 p-2.5">
          <FileText className="h-5 w-5 text-indigo-600" />
        </div>
        <ReportTitle report={report} />
      </div>
      <div className="flex shrink-0 gap-1">
        <IconAction label={t("common.edit", "Edit")} onClick={() => onEdit(report)} icon={Edit2} />
        <IconAction
          label={t("common.delete", "Delete")}
          onClick={() => onDelete(report.id)}
          icon={Trash2}
        />
      </div>
    </div>
  );
}

function ReportTitle({ report }: { report: CustomReport }) {
  return (
    <div className="min-w-0">
      <h3 className="line-clamp-1 font-bold leading-tight text-gray-900">{report.name}</h3>
      {report.description && (
        <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{report.description}</p>
      )}
    </div>
  );
}

function IconAction({
  label,
  onClick,
  icon: Icon,
}: {
  label: string;
  onClick: () => void;
  icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
      aria-label={label}
      title={label}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function ReportBadges({ report }: { report: CustomReport }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap gap-1.5">
      <ReportBadge className="bg-indigo-50 font-medium text-indigo-700">
        {t(
          `reports.datasets.${report.config_json.dataset}`,
          adminCustomReportDatasets[report.config_json.dataset].label,
        )}
      </ReportBadge>
      <ReportBadge className="bg-gray-100 font-medium text-gray-700">
        {t(
          `reports.query_types.${report.query_type}`,
          adminCustomReportQueryTypeLabels[report.query_type],
        )}
      </ReportBadge>
      <ReportBadge className="bg-gray-100 text-gray-600">
        {t("reports.columns_count", {
          defaultValue: "{{count}} cols",
          count: report.config_json.columns.length,
        })}
      </ReportBadge>
      {report.config_json.limit && (
        <ReportBadge className="bg-gray-100 text-gray-600">
          {t("reports.max_rows", {
            defaultValue: "max {{count}}",
            count: report.config_json.limit,
          })}
        </ReportBadge>
      )}
    </div>
  );
}

function ReportBadge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`rounded-lg px-2.5 py-1 text-xs ${className}`}>{children}</span>;
}

function ReportLastRun({ report }: { report: CustomReport }) {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");

  return (
    <div className="flex items-center gap-1.5 text-xs text-gray-400">
      <Clock className="h-3.5 w-3.5" />
      {report.last_run_at
        ? t("reports.last_run_at", {
            defaultValue: "Last run: {{date}}",
            date: formatReportDate(report.last_run_at, notAvailable),
          })
        : t("reports.never_run", "Never run")}
    </div>
  );
}

function ReportActions({
  report,
  controller,
}: {
  report: CustomReport;
  controller: ReportsController;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex gap-2 border-t border-gray-50 pt-1">
      <button
        type="button"
        onClick={() => controller.runSelectedReport(report)}
        disabled={controller.runningId === report.id}
        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {controller.runningId === report.id ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Play className="h-3.5 w-3.5" />
        )}
        {t("reports.run", "Run")}
      </button>
      <button
        type="button"
        onClick={() => controller.exportSelectedReport(report)}
        disabled={controller.exportingId === report.id}
        className="flex items-center justify-center gap-1.5 rounded-xl bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
        aria-label={t("reports.export_csv", "Export CSV")}
        title={t("reports.export_csv", "Export CSV")}
      >
        {controller.exportingId === report.id ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        {t("reports.csv", "CSV")}
      </button>
    </div>
  );
}

function ReportsOverlays({ controller }: { controller: ReportsController }) {
  const { t } = useTranslation();

  return (
    <>
      {controller.isModalOpen && (
        <NewReportModal onClose={controller.closeModal} editReport={controller.editTarget} />
      )}
      {controller.runResults && controller.runningReport && (
        <RunResultViewer
          result={controller.runResults}
          queryType={controller.runningReport.query_type}
          config={controller.runningReport.config_json}
          onClose={controller.closeResults}
        />
      )}
      <ConfirmModal
        isOpen={Boolean(controller.deleteTarget)}
        onCancel={() => controller.setDeleteTarget(null)}
        onConfirm={controller.deleteSelectedReport}
        title={t("reports.delete_confirm_title", "Delete Report")}
        message={t(
          "reports.delete_confirm_message",
          "This will permanently delete this report and its cached results.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={controller.deleteLoading}
      />
    </>
  );
}

async function runSelectedReport(
  report: CustomReport,
  data: ReportsDataState,
  state: ReportsUiState,
  t: ReturnType<typeof useTranslation>["t"],
) {
  state.setRunningId(report.id);
  try {
    const result = await data.runReport.mutateAsync({ id: report.id });
    state.setRunningReportState(report);
    state.setRunResults(result);
  } catch (error) {
    const fallback = t("reports.run_failed", "Failed to run report");
    toast.error(getErrorMessage(error, fallback));
  } finally {
    state.setRunningId(null);
  }
}

async function exportSelectedReport(
  report: CustomReport,
  data: ReportsDataState,
  state: ReportsUiState,
  t: ReturnType<typeof useTranslation>["t"],
) {
  state.setExportingId(report.id);
  try {
    await data.exportReport.mutateAsync({ id: report.id, name: report.name });
    toast.success(t("reports.csv_exported", "CSV exported"));
  } catch (error) {
    toast.error(getErrorMessage(error, t("reports.export_failed", "Export failed")));
  } finally {
    state.setExportingId(null);
  }
}

async function deleteSelectedReport(
  data: ReportsDataState,
  state: ReportsUiState,
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (!state.deleteTarget) return;

  try {
    await data.deleteReport.mutateAsync(state.deleteTarget);
    toast.success(t("reports.deleted", "Report deleted"));
    state.setDeleteTarget(null);
  } catch (error) {
    toast.error(getErrorMessage(error, t("reports.delete_failed", "Could not delete report")));
  }
}
