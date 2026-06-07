import {
  Activity,
  BookOpen,
  Clock,
  Download,
  DollarSign,
  Edit2,
  FileText,
  Loader2,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminCustomReportDatasets,
  adminCustomReportQueryTypeLabels,
} from "../../../../../shared/admin-custom-reports";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCustomReports,
  useDeleteCustomReport,
  useExportReport,
  useRunReport,
  type CustomReport,
  type ReportRunResult,
} from "../../../../hooks/admin-school/useCustomReports";
import {
  useAcademicReport,
  useAuditLogs,
  useFinancialReport,
} from "../../../../hooks/admin-school/useReports";
import NewReportModal from "./NewReportModal";
import RunResultViewer from "./RunResultViewer";

function getErrorMessage(error: Error, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function sumTotals(rows: Array<{ total: number }>): number {
  return rows.reduce((sum, row) => sum + row.total, 0);
}

export default function Reports() {
  const { t } = useTranslation();
  const {
    data: reports = [],
    isLoading,
    isError,
    refetch,
  } = useCustomReports();
  const deleteReport = useDeleteCustomReport();
  const runReport = useRunReport();
  const exportReport = useExportReport();
  const financialReport = useFinancialReport();
  const academicReport = useAcademicReport();
  const auditLogs = useAuditLogs(1, 5);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CustomReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<ReportRunResult | null>(null);
  const [runningReport, setRunningReportState] = useState<CustomReport | null>(
    null,
  );
  const [runningId, setRunningId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const notAvailable = t("common.not_available", "-");
  const formatDate = (iso: string | null): string => {
    if (!iso) {
      return notAvailable;
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return notAvailable;
    }
    return date.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };
  const datasetLabel = (dataset: CustomReport["config_json"]["dataset"]) =>
    t(`reports.datasets.${dataset}`, adminCustomReportDatasets[dataset].label);
  const queryTypeLabel = (queryType: CustomReport["query_type"]) =>
    t(
      `reports.query_types.${queryType}`,
      adminCustomReportQueryTypeLabels[queryType],
    );
  const snapshotLoading =
    financialReport.isLoading || academicReport.isLoading || auditLogs.isLoading;
  const snapshotError =
    financialReport.isError || academicReport.isError || auditLogs.isError;
  const totalInvoiceValue = financialReport.data
    ? sumTotals(financialReport.data.invoices)
    : 0;
  const totalPayrollValue = financialReport.data
    ? sumTotals(financialReport.data.payroll)
    : 0;
  const attendanceRate = academicReport.data?.attendance_rate.rate;
  const reportSnapshotItems = [
    {
      key: "invoice-total",
      label: t("reports.invoice_total", "Invoice Total"),
      value: `$${totalInvoiceValue.toLocaleString()}`,
      icon: DollarSign,
      surfaceClassName: "border-emerald-100 bg-emerald-50/40",
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-100",
    },
    {
      key: "payroll-total",
      label: t("reports.payroll_total", "Payroll Total"),
      value: `$${totalPayrollValue.toLocaleString()}`,
      icon: Activity,
      surfaceClassName: "border-sky-100 bg-sky-50/40",
      iconClassName: "text-sky-600",
      iconContainerClassName: "bg-sky-100",
    },
    {
      key: "attendance-rate",
      label: t("reports.attendance_rate", "Attendance Rate"),
      value:
        attendanceRate === null || attendanceRate === undefined
          ? notAvailable
          : `${attendanceRate}%`,
      icon: BookOpen,
      surfaceClassName: "border-indigo-100 bg-indigo-50/40",
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-100",
    },
    {
      key: "audit-events",
      label: t("reports.audit_events", "Audit Events"),
      value: auditLogs.data?.total ?? 0,
      icon: FileText,
      surfaceClassName: "border-amber-100 bg-amber-50/40",
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-100",
    },
  ];

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2
          className="h-8 w-8 animate-spin text-indigo-600"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t("reports.load_failed", "Failed to load reports")}
        onRetry={() => void refetch()}
      />
    );
  }

  async function handleRun(report: CustomReport) {
    setRunningId(report.id);
    try {
      const result = await runReport.mutateAsync({ id: report.id });
      setRunningReportState(report);
      setRunResults(result);
    } catch (error) {
      const fallback = t("reports.run_failed", "Failed to run report");
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    } finally {
      setRunningId(null);
    }
  }

  async function handleExport(report: CustomReport) {
    setExportingId(report.id);
    try {
      await exportReport.mutateAsync({ id: report.id, name: report.name });
      toast.success(t("reports.csv_exported", "CSV exported"));
    } catch (error) {
      const fallback = t("reports.export_failed", "Export failed");
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    } finally {
      setExportingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteReport.mutateAsync(deleteTarget);
      toast.success(t("reports.deleted", "Report deleted"));
      setDeleteTarget(null);
    } catch (error) {
      const fallback = t(
        "reports.delete_failed",
        "Could not delete report",
      );
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  }

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto no-scrollbar">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t("reports.custom_reports", "Custom Reports")}
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {t(
              "reports.subtitle",
              "Build and run reports against your school data",
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditTarget(null);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {t("reports.new_report", "New Report")}
        </button>
      </div>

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
          {snapshotLoading && (
            <span className="inline-flex items-center gap-2 text-sm text-indigo-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("common.loading", "Loading")}
            </span>
          )}
        </div>
        {snapshotError ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            {t(
              "reports.snapshot_load_failed",
              "Report snapshots could not be loaded.",
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {reportSnapshotItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.key}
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
                    <p className="text-lg font-bold text-gray-900">
                      {snapshotLoading ? notAvailable : item.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {reports.length === 0 ? (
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
          <button
            type="button"
            onClick={() => {
              setEditTarget(null);
              setIsModalOpen(true);
            }}
            className="mt-5 flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("reports.new_report", "New Report")}
          </button>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((report, index) => (
            <motion.div
              key={report.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className="flex flex-col gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-indigo-50 p-2.5">
                    <FileText className="h-5 w-5 text-indigo-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="line-clamp-1 font-bold leading-tight text-gray-900">
                      {report.name}
                    </h3>
                    {report.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
                        {report.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(report);
                      setIsModalOpen(true);
                    }}
                    className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                    aria-label={t("common.edit", "Edit")}
                    title={t("common.edit", "Edit")}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(report.id)}
                    className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    aria-label={t("common.delete", "Delete")}
                    title={t("common.delete", "Delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {datasetLabel(report.config_json.dataset)}
                </span>
                <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                  {queryTypeLabel(report.query_type)}
                </span>
                <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                  {t("reports.columns_count", {
                    defaultValue: "{{count}} cols",
                    count: report.config_json.columns.length,
                  })}
                </span>
                {report.config_json.limit && (
                  <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                    {t("reports.max_rows", {
                      defaultValue: "max {{count}}",
                      count: report.config_json.limit,
                    })}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <Clock className="h-3.5 w-3.5" />
                {report.last_run_at
                  ? t("reports.last_run_at", {
                      defaultValue: "Last run: {{date}}",
                      date: formatDate(report.last_run_at),
                    })
                  : t("reports.never_run", "Never run")}
              </div>

              <div className="flex gap-2 border-t border-gray-50 pt-1">
                <button
                  type="button"
                  onClick={() => void handleRun(report)}
                  disabled={runningId === report.id}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {runningId === report.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  {t("reports.run", "Run")}
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport(report)}
                  disabled={exportingId === report.id}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={t("reports.export_csv", "Export CSV")}
                  title={t("reports.export_csv", "Export CSV")}
                >
                  {exportingId === report.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {t("reports.csv", "CSV")}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <NewReportModal
          onClose={() => {
            setIsModalOpen(false);
            setEditTarget(null);
          }}
          editReport={editTarget}
        />
      )}

      {runResults && runningReport && (
        <RunResultViewer
          result={runResults}
          queryType={runningReport.query_type}
          config={runningReport.config_json}
          onClose={() => {
            setRunResults(null);
            setRunningReportState(null);
          }}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={t("reports.delete_confirm_title", "Delete Report")}
        message={t(
          "reports.delete_confirm_message",
          "This will permanently delete this report and its cached results.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={deleteReport.isPending}
      />
    </div>
  );
}
