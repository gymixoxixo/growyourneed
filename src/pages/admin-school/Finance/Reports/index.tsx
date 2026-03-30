import {
  Clock,
  Download,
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
import NewReportModal from "./NewReportModal";
import RunResultViewer from "./RunResultViewer";

const QUERY_TYPE_LABELS: Record<string, string> = {
  tabular: "Table",
  chart: "Chart",
  kpi: "KPI Card",
  crosstab: "Crosstab",
};

const DATASET_LABELS: Record<string, string> = {
  students: "Students",
  attendance: "Attendance",
  invoices: "Invoices",
  grades: "Grades",
  users: "Users",
  enrollments: "Enrollments",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Reports() {
  const { t } = useTranslation();
  const { data: reports = [], isLoading, isError } = useCustomReports();
  const deleteReport = useDeleteCustomReport();
  const runReport = useRunReport();
  const exportReport = useExportReport();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CustomReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<ReportRunResult | null>(null);
  const [runningReport, setRunningReportState] = useState<CustomReport | null>(
    null,
  );
  const [runningId, setRunningId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (isError) return <ErrorState />;

  async function handleRun(report: CustomReport) {
    setRunningId(report.id);
    try {
      const result = await runReport.mutateAsync({ id: report.id });
      setRunningReportState(report);
      setRunResults(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to run report";
      toast.error(msg);
    } finally {
      setRunningId(null);
    }
  }

  async function handleExport(report: CustomReport) {
    setExportingId(report.id);
    try {
      await exportReport.mutateAsync({ id: report.id, name: report.name });
      toast.success("CSV exported");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Export failed";
      toast.error(msg);
    } finally {
      setExportingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteReport.mutateAsync(deleteTarget);
      toast.success(t("reports.deleted", "Report deleted"));
    } catch {
      toast.error(t("common.error", "Something went wrong"));
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 h-full overflow-y-auto no-scrollbar">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t("reports.custom_reports", "Custom Reports")}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {t(
              "reports.subtitle",
              "Build and run reports against your school data",
            )}
          </p>
        </div>
        <button
          onClick={() => {
            setEditTarget(null);
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
        >
          <Plus className="w-4 h-4" />
          {t("reports.new_report", "New Report")}
        </button>
      </div>

      {/* Empty state */}
      {reports.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center justify-center py-24 text-center"
        >
          <div className="p-5 bg-indigo-50 rounded-3xl mb-4">
            <FileText className="w-10 h-10 text-indigo-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">
            {t("reports.no_reports", "No reports yet")}
          </h3>
          <p className="text-sm text-gray-500 max-w-xs">
            {t(
              "reports.no_reports_desc",
              "Create your first custom report to query and export your school data.",
            )}
          </p>
          <button
            onClick={() => setIsModalOpen(true)}
            className="mt-5 flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("reports.new_report", "New Report")}
          </button>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {reports.map((report, i) => (
            <motion.div
              key={report.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="bg-white border border-gray-100 rounded-3xl p-6 flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Card header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-indigo-50 rounded-xl shrink-0">
                    <FileText className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 leading-tight line-clamp-1">
                      {report.name}
                    </h3>
                    {report.description && (
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                        {report.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setEditTarget(report);
                      setIsModalOpen(true);
                    }}
                    className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(report.id)}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Metadata chips */}
              <div className="flex flex-wrap gap-1.5">
                <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-medium">
                  {DATASET_LABELS[report.config_json?.dataset ?? ""] ??
                    report.config_json?.dataset ??
                    "—"}
                </span>
                <span className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium">
                  {QUERY_TYPE_LABELS[report.query_type] ?? report.query_type}
                </span>
                <span className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs">
                  {report.config_json?.columns?.length ?? 0} cols
                </span>
                {report.config_json?.limit && (
                  <span className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs">
                    max {report.config_json.limit}
                  </span>
                )}
              </div>

              {/* Last run */}
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <Clock className="w-3.5 h-3.5" />
                {report.last_run_at
                  ? `Last run: ${formatDate(report.last_run_at)}`
                  : t("reports.never_run", "Never run")}
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-1 border-t border-gray-50">
                <button
                  onClick={() => handleRun(report)}
                  disabled={runningId === report.id}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {runningId === report.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  {t("reports.run", "Run")}
                </button>
                <button
                  onClick={() => handleExport(report)}
                  disabled={exportingId === report.id}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Export CSV"
                >
                  {exportingId === report.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  CSV
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create/Edit modal */}
      {isModalOpen && (
        <NewReportModal
          onClose={() => {
            setIsModalOpen(false);
            setEditTarget(null);
          }}
          editReport={editTarget}
        />
      )}

      {/* Results viewer */}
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

      {/* Delete confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t("reports.delete_confirm_title", "Delete Report")}
        message={t(
          "reports.delete_confirm_message",
          "This will permanently delete this report and its cached results.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
      />
    </div>
  );
}
