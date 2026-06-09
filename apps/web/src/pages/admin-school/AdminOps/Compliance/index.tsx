import { isAxiosError } from "axios";
import { AlertCircle, CheckCircle, FileText, Plus, Send, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminComplianceReportStatuses,
  adminComplianceReportTypes,
} from "../../../../../shared/admin-compliance";
import {
  type ComplianceReport,
  type ComplianceReportFilters,
  type ComplianceReportStatus,
  type ComplianceReportType,
  useComplianceReports,
  useComplianceReportTypes,
  useGenerateComplianceReport,
  useSubmitComplianceReport,
} from "../../../../hooks/admin-school/useAdminCompliance";

type Translate = ReturnType<typeof useTranslation>["t"];

function formatReportType(value: ComplianceReportType) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatStatus(value: ComplianceReportStatus) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isComplianceReportType(value: string): value is ComplianceReportType {
  return adminComplianceReportTypes.some((reportType) => reportType === value);
}

function isComplianceReportStatus(value: string): value is ComplianceReportStatus {
  return adminComplianceReportStatuses.some((status) => status === value);
}

function readErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }
  return error.response?.data?.message ?? fallback;
}

export default function Compliance() {
  return <ComplianceView model={useComplianceModel()} />;
}

function useComplianceModel() {
  const { t } = useTranslation();
  const filters = useComplianceFilters();
  const reportsQuery = useComplianceReports(filters.activeFilters);
  const reportTypesQuery = useComplianceReportTypes();
  const generateReport = useGenerateComplianceReport();
  const submitReport = useSubmitComplianceReport();
  const reportTypeLabel = (value: ComplianceReportType) =>
    t(`compliance.report_type_${value}`, formatReportType(value));
  const statusLabel = (value: ComplianceReportStatus) =>
    t(`compliance.status_${value}`, formatStatus(value));
  const dialog = useComplianceGenerateDialog({
    generateReport,
    reportTypes: reportTypesQuery.data ?? [],
    reportTypesLoading: reportTypesQuery.isLoading,
    t,
  });
  const submitAction = useComplianceSubmitAction({ submitReport, t });
  const retryReports = () => {
    reportsQuery.refetch();
  };

  return {
    dialog,
    filters,
    reportsQuery,
    reportTypeLabel,
    reportTypesError: reportTypesQuery.isError,
    reportTypesLoading: reportTypesQuery.isLoading,
    statusLabel,
    submitAction,
    submitPending: submitReport.isPending,
    t,
    retryReports,
  };
}

function useComplianceFilters() {
  const [reportType, setReportType] = useState<ComplianceReportType | "all">("all");
  const [status, setStatus] = useState<ComplianceReportStatus | "all">("all");
  const activeFilters = useMemo<ComplianceReportFilters>(() => {
    const filters: ComplianceReportFilters = {};
    if (reportType !== "all") {
      filters.report_type = reportType;
    }
    if (status !== "all") {
      filters.status = status;
    }
    return filters;
  }, [reportType, status]);

  return {
    activeFilters,
    isFiltered: reportType !== "all" || status !== "all",
    reportType,
    reset: () => {
      setReportType("all");
      setStatus("all");
    },
    setReportType: (value: string) => setReportType(readReportTypeFilter(value)),
    setStatus: (value: string) => setStatus(readStatusFilter(value)),
    status,
  };
}

function useComplianceGenerateDialog({
  generateReport,
  reportTypes,
  reportTypesLoading,
  t,
}: {
  generateReport: ReturnType<typeof useGenerateComplianceReport>;
  reportTypes: ComplianceReportType[];
  reportTypesLoading: boolean;
  t: Translate;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<ComplianceReportType | "">("");
  const [reportYear, setReportYear] = useState(new Date().getFullYear().toString());
  const [notes, setNotes] = useState("");
  const canGenerateReport = reportTypes.length > 0 && !reportTypesLoading;
  const open = () => {
    if (!canGenerateReport) {
      toast.error(t("compliance.no_report_types", "No report types are available"));
      return;
    }
    setSelectedType(reportTypes[0] ?? "");
    setReportYear(new Date().getFullYear().toString());
    setNotes("");
    setIsOpen(true);
  };
  const generate = async () => {
    if (!selectedType) {
      toast.error(t("compliance.select_type", "Select a report type"));
      return;
    }
    const trimmedYear = reportYear.trim();
    if (!/^\d{4}$/.test(trimmedYear)) {
      toast.error(t("compliance.invalid_year", "Report year must be a 4-digit year"));
      return;
    }
    try {
      await generateReport.mutateAsync({
        report_type: selectedType,
        report_year: trimmedYear,
        notes: notes.trim(),
      });
      toast.success(t("compliance.generated", "Report generated"));
      setIsOpen(false);
    } catch (error) {
      toast.error(
        readErrorMessage(error, t("compliance.generate_error", "Could not generate report")),
      );
    }
  };

  return {
    canGenerateReport,
    generate,
    isGenerating: generateReport.isPending,
    isOpen,
    notes,
    open,
    reportTypes,
    reportYear,
    selectedType,
    setIsOpen,
    setNotes,
    setReportYear,
    setSelectedType: (value: string) => setSelectedType(readSelectedReportType(value)),
  };
}

function useComplianceSubmitAction({
  submitReport,
  t,
}: {
  submitReport: ReturnType<typeof useSubmitComplianceReport>;
  t: Translate;
}) {
  return async (id: string) => {
    try {
      await submitReport.mutateAsync(id);
      toast.success(t("compliance.submitted", "Report submitted"));
    } catch (error) {
      toast.error(readErrorMessage(error, t("compliance.submit_error", "Could not submit report")));
    }
  };
}

function readReportTypeFilter(value: string) {
  return value === "all" || !isComplianceReportType(value) ? "all" : value;
}

function readStatusFilter(value: string) {
  return value === "all" || !isComplianceReportStatus(value) ? "all" : value;
}

function readSelectedReportType(value: string) {
  return value === "" || !isComplianceReportType(value) ? "" : value;
}

function ComplianceView({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <ComplianceHeader
        canGenerateReport={model.dialog.canGenerateReport}
        onOpenCreate={model.dialog.open}
        t={model.t}
      />
      <ComplianceFilters model={model} />
      <ComplianceContent model={model} />
      {model.dialog.isOpen ? <GenerateReportDialog model={model} /> : null}
    </motion.div>
  );
}

function ComplianceHeader({
  canGenerateReport,
  onOpenCreate,
  t,
}: {
  canGenerateReport: boolean;
  onOpenCreate: () => void;
  t: Translate;
}) {
  return (
    <div className="mb-5 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <FileText className="h-5 w-5 text-indigo-600" />
        <h2 className="font-semibold text-gray-800">
          {t("compliance.title", "Compliance Reports")}
        </h2>
      </div>
      <button
        type="button"
        onClick={onOpenCreate}
        disabled={!canGenerateReport}
        className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-medium text-sm text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        <Plus className="h-4 w-4" />
        {t("compliance.generate_report", "Generate Report")}
      </button>
    </div>
  );
}

function ComplianceFilters({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
      <ComplianceReportTypeFilter model={model} />
      <ComplianceStatusFilter model={model} />
      <div className="flex items-end">
        <button
          type="button"
          onClick={model.filters.reset}
          disabled={!model.filters.isFiltered}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 font-medium text-gray-600 text-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
        >
          <X className="h-4 w-4" />
          {model.t("common.reset", "Reset")}
        </button>
      </div>
    </div>
  );
}

function ComplianceReportTypeFilter({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium text-gray-500 text-xs">
        {model.t("compliance.filter_report_type", "Report Type")}
      </span>
      <select
        value={model.filters.reportType}
        onChange={(event) => model.filters.setReportType(event.target.value)}
        className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-gray-700 text-sm outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
      >
        <option value="all">{model.t("compliance.all_report_types", "All report types")}</option>
        {model.dialog.reportTypes.map((reportType) => (
          <option key={reportType} value={reportType}>
            {model.reportTypeLabel(reportType)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ComplianceStatusFilter({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium text-gray-500 text-xs">
        {model.t("compliance.filter_status", "Status")}
      </span>
      <select
        value={model.filters.status}
        onChange={(event) => model.filters.setStatus(event.target.value)}
        className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-gray-700 text-sm outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
      >
        <option value="all">{model.t("compliance.all_statuses", "All statuses")}</option>
        {adminComplianceReportStatuses.map((status) => (
          <option key={status} value={status}>
            {model.statusLabel(status)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ComplianceContent({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  if (model.reportsQuery.isLoading) {
    return <ComplianceLoading />;
  }
  if (model.reportsQuery.isError) {
    return <ComplianceError model={model} />;
  }
  if ((model.reportsQuery.data ?? []).length === 0) {
    return <ComplianceEmpty model={model} />;
  }
  return <ComplianceReportList model={model} reports={model.reportsQuery.data ?? []} />;
}

function ComplianceLoading() {
  return (
    <div className="flex justify-center py-24">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
    </div>
  );
}

function ComplianceError({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-gray-500">
      <AlertCircle className="h-10 w-10 text-red-400" />
      <p className="text-sm">
        {model.reportsQuery.error?.message ??
          model.t("compliance.load_error", "Could not load compliance reports")}
      </p>
      <button
        type="button"
        onClick={model.retryReports}
        className="cursor-pointer rounded-xl border border-gray-200 bg-white px-4 py-2 text-gray-700 text-sm hover:bg-gray-50"
      >
        {model.t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function ComplianceEmpty({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="flex flex-col items-center gap-2 py-20 text-gray-400">
      <FileText className="h-10 w-10 text-gray-200" />
      <p className="text-sm">
        {model.filters.isFiltered
          ? model.t("compliance.no_filtered_reports", "No compliance reports match these filters")
          : model.t("compliance.no_reports", "No compliance reports yet")}
      </p>
      <button
        type="button"
        onClick={model.dialog.open}
        disabled={!model.dialog.canGenerateReport}
        className="mt-2 cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 font-medium text-sm text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {model.t("compliance.generate_first", "Generate your first report")}
      </button>
    </div>
  );
}

function ComplianceReportList({
  model,
  reports,
}: {
  model: ReturnType<typeof useComplianceModel>;
  reports: ComplianceReport[];
}) {
  return (
    <div className="flex flex-col gap-3">
      {reports.map((report) => (
        <ComplianceReportCard key={report.id} model={model} report={report} />
      ))}
    </div>
  );
}

function ComplianceReportCard({
  model,
  report,
}: {
  model: ReturnType<typeof useComplianceModel>;
  report: ComplianceReport;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className={`rounded-xl p-2 ${getReportIconSurface(report.status)}`}>
          {report.status === "submitted" ? (
            <CheckCircle className="h-5 w-5 text-green-600" />
          ) : (
            <FileText className="h-5 w-5 text-indigo-600" />
          )}
        </div>
        <ComplianceReportDetails model={model} report={report} />
      </div>
      {report.status === "generated" ? (
        <SubmitReportButton model={model} reportId={report.id} />
      ) : null}
    </div>
  );
}

function ComplianceReportDetails({
  model,
  report,
}: {
  model: ReturnType<typeof useComplianceModel>;
  report: ComplianceReport;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <p className="font-semibold text-gray-800 text-sm">
          {model.reportTypeLabel(report.report_type)} {report.report_year}
        </p>
        <span
          className={`rounded-full px-2 py-0.5 font-medium text-xs ${getStatusBadgeClass(report.status)}`}
        >
          {model.statusLabel(report.status)}
        </span>
      </div>
      <p className="mt-0.5 text-gray-500 text-xs">
        {model.t("compliance.generated_by", "Generated by")}{" "}
        {report.generated_by_name ?? report.generated_by} {" - "}
        {new Date(report.generated_at).toLocaleString()}
      </p>
      {report.notes ? <p className="mt-1 text-gray-400 text-xs italic">{report.notes}</p> : null}
    </div>
  );
}

function SubmitReportButton({
  model,
  reportId,
}: {
  model: ReturnType<typeof useComplianceModel>;
  reportId: string;
}) {
  return (
    <button
      type="button"
      onClick={() => model.submitAction(reportId)}
      disabled={model.submitPending}
      className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 font-medium text-white text-xs hover:bg-indigo-700 disabled:opacity-60"
    >
      <Send className="h-3.5 w-3.5" />
      {model.submitPending
        ? model.t("common.saving", "Saving...")
        : model.t("compliance.submit", "Submit")}
    </button>
  );
}

function getReportIconSurface(status: ComplianceReportStatus) {
  if (status === "submitted") {
    return "bg-green-50";
  }
  if (status === "error") {
    return "bg-red-50";
  }
  return "bg-indigo-50";
}

function getStatusBadgeClass(status: ComplianceReportStatus) {
  const classes: Record<ComplianceReportStatus, string> = {
    error: "bg-red-50 text-red-600",
    generated: "bg-indigo-50 text-indigo-700",
    pending: "bg-amber-50 text-amber-600",
    submitted: "bg-green-50 text-green-600",
  };
  return classes[status];
}

function GenerateReportDialog({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        onClick={() => model.dialog.setIsOpen(false)}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generate-compliance-title"
        className="relative w-full max-w-md rounded-2xl bg-white shadow-xl"
      >
        <GenerateReportHeader model={model} />
        <GenerateReportFields model={model} />
        <GenerateReportFooter model={model} />
      </div>
    </div>
  );
}

function GenerateReportHeader({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="flex items-center justify-between border-gray-100 border-b px-6 py-4">
      <h3 id="generate-compliance-title" className="font-semibold text-gray-800">
        {model.t("compliance.generate_report", "Generate Compliance Report")}
      </h3>
      <button
        type="button"
        onClick={() => model.dialog.setIsOpen(false)}
        className="cursor-pointer text-gray-400 hover:text-gray-600"
        aria-label={model.t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function GenerateReportFields({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="flex flex-col gap-4 p-6">
      <GenerateReportTypeField model={model} />
      <GenerateReportYearField model={model} />
      <GenerateReportNotesField model={model} />
    </div>
  );
}

function GenerateReportTypeField({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div>
      <label
        htmlFor="compliance-report-type"
        className="mb-1 block font-medium text-gray-500 text-xs"
      >
        {model.t("compliance.report_type", "Report Type")} *
      </label>
      <select
        id="compliance-report-type"
        value={model.dialog.selectedType}
        onChange={(event) => model.dialog.setSelectedType(event.target.value)}
        disabled={model.reportTypesLoading || model.dialog.reportTypes.length === 0}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      >
        <option value="">
          {model.reportTypesLoading
            ? model.t("common.loading", "Loading...")
            : model.t("compliance.select_type", "Select a report type")}
        </option>
        {model.dialog.reportTypes.map((reportType) => (
          <option key={reportType} value={reportType}>
            {model.reportTypeLabel(reportType)}
          </option>
        ))}
      </select>
      {model.reportTypesError ? (
        <p className="mt-1 text-red-500 text-xs">
          {model.t("compliance.report_types_error", "Could not load report types")}
        </p>
      ) : null}
    </div>
  );
}

function GenerateReportYearField({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div>
      <label
        htmlFor="compliance-report-year"
        className="mb-1 block font-medium text-gray-500 text-xs"
      >
        {model.t("compliance.report_year", "Report Year")} *
      </label>
      <input
        id="compliance-report-year"
        value={model.dialog.reportYear}
        onChange={(event) => model.dialog.setReportYear(event.target.value)}
        placeholder="2024"
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
    </div>
  );
}

function GenerateReportNotesField({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div>
      <label
        htmlFor="compliance-report-notes"
        className="mb-1 block font-medium text-gray-500 text-xs"
      >
        {model.t("compliance.notes", "Notes")}
      </label>
      <textarea
        id="compliance-report-notes"
        value={model.dialog.notes}
        onChange={(event) => model.dialog.setNotes(event.target.value)}
        rows={3}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
    </div>
  );
}

function GenerateReportFooter({ model }: { model: ReturnType<typeof useComplianceModel> }) {
  return (
    <div className="flex justify-end gap-2 px-6 pb-5">
      <button
        type="button"
        onClick={() => model.dialog.setIsOpen(false)}
        className="cursor-pointer rounded-xl border border-gray-200 px-4 py-2 text-gray-600 text-sm hover:bg-gray-50"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={model.dialog.generate}
        disabled={model.dialog.isGenerating || !model.dialog.selectedType}
        className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 font-medium text-sm text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {model.dialog.isGenerating
          ? model.t("common.saving", "Saving...")
          : model.t("compliance.generate", "Generate")}
      </button>
    </div>
  );
}
