import { isAxiosError } from "axios";
import { AlertCircle, CheckCircle, FileText, Plus, Send, X } from "lucide-react";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type ComplianceReportFilters,
  type ComplianceReportStatus,
  type ComplianceReportType,
  useComplianceReportTypes,
  useComplianceReports,
  useGenerateComplianceReport,
  useSubmitComplianceReport,
} from "../../../../hooks/admin-school/useAdminCompliance";
import {
  adminComplianceReportStatuses,
  adminComplianceReportTypes,
} from "../../../../../shared/admin-compliance";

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

function isComplianceReportStatus(
  value: string,
): value is ComplianceReportStatus {
  return adminComplianceReportStatuses.some((status) => status === value);
}

function readErrorMessage(error: Error, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message || fallback;
}

export default function Compliance() {
  const { t } = useTranslation();
  const [filterReportType, setFilterReportType] = useState<
    ComplianceReportType | "all"
  >("all");
  const [filterStatus, setFilterStatus] = useState<
    ComplianceReportStatus | "all"
  >("all");

  const activeFilters = useMemo<ComplianceReportFilters>(() => {
    const filters: ComplianceReportFilters = {};
    if (filterReportType !== "all") {
      filters.report_type = filterReportType;
    }
    if (filterStatus !== "all") {
      filters.status = filterStatus;
    }
    return filters;
  }, [filterReportType, filterStatus]);

  const isFiltered = filterReportType !== "all" || filterStatus !== "all";

  const {
    data: reports = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useComplianceReports(activeFilters);
  const {
    data: reportTypes = [],
    isLoading: reportTypesLoading,
    isError: reportTypesError,
  } = useComplianceReportTypes();
  const generateReport = useGenerateComplianceReport();
  const submitReport = useSubmitComplianceReport();

  const [showModal, setShowModal] = useState(false);
  const [selectedType, setSelectedType] = useState<ComplianceReportType | "">(
    "",
  );
  const [reportYear, setReportYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [notes, setNotes] = useState("");

  const canGenerateReport = reportTypes.length > 0 && !reportTypesLoading;

  const reportTypeLabel = (value: ComplianceReportType) =>
    t(`compliance.report_type_${value}`, formatReportType(value));

  const statusLabel = (value: ComplianceReportStatus) =>
    t(`compliance.status_${value}`, formatStatus(value));

  const resetFilters = () => {
    setFilterReportType("all");
    setFilterStatus("all");
  };

  const openCreate = () => {
    if (!canGenerateReport) {
      toast.error(
        t("compliance.no_report_types", "No report types are available"),
      );
      return;
    }
    setSelectedType(reportTypes[0] ?? "");
    setReportYear(new Date().getFullYear().toString());
    setNotes("");
    setShowModal(true);
  };

  const handleGenerate = async () => {
    if (!selectedType) {
      toast.error(t("compliance.select_type", "Select a report type"));
      return;
    }
    if (!/^\d{4}$/.test(reportYear.trim())) {
      toast.error(
        t("compliance.invalid_year", "Report year must be a 4-digit year"),
      );
      return;
    }
    try {
      await generateReport.mutateAsync({
        report_type: selectedType,
        report_year: reportYear.trim(),
        notes: notes.trim(),
      });
      toast.success(t("compliance.generated", "Report generated"));
      setShowModal(false);
    } catch (generateError) {
      const fallback = t(
        "compliance.generate_error",
        "Could not generate report",
      );
      toast.error(
        generateError instanceof Error
          ? readErrorMessage(generateError, fallback)
          : fallback,
      );
    }
  };

  const handleSubmit = async (id: string) => {
    try {
      await submitReport.mutateAsync(id);
      toast.success(t("compliance.submitted", "Report submitted"));
    } catch (submitError) {
      const fallback = t("compliance.submit_error", "Could not submit report");
      toast.error(
        submitError instanceof Error
          ? readErrorMessage(submitError, fallback)
          : fallback,
      );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("compliance.title", "Compliance Reports")}
          </h2>
        </div>
        <button
          onClick={openCreate}
          disabled={!canGenerateReport}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("compliance.generate_report", "Generate Report")}
        </button>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-500">
            {t("compliance.filter_report_type", "Report Type")}
          </span>
          <select
            value={filterReportType}
            onChange={(event) => {
              const nextType = event.target.value;
              if (nextType === "all") {
                setFilterReportType("all");
                return;
              }
              if (isComplianceReportType(nextType)) {
                setFilterReportType(nextType);
              }
            }}
            className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">
              {t("compliance.all_report_types", "All report types")}
            </option>
            {reportTypes.map((reportType) => (
              <option key={reportType} value={reportType}>
                {reportTypeLabel(reportType)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-500">
            {t("compliance.filter_status", "Status")}
          </span>
          <select
            value={filterStatus}
            onChange={(event) => {
              const nextStatus = event.target.value;
              if (nextStatus === "all") {
                setFilterStatus("all");
                return;
              }
              if (isComplianceReportStatus(nextStatus)) {
                setFilterStatus(nextStatus);
              }
            }}
            className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">
              {t("compliance.all_statuses", "All statuses")}
            </option>
            {adminComplianceReportStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <button
            onClick={resetFilters}
            disabled={!isFiltered}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
          >
            <X className="h-4 w-4" />
            {t("common.reset", "Reset")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center py-20 text-gray-500 gap-3">
          <AlertCircle className="w-10 h-10 text-red-400" />
          <p className="text-sm">
            {error?.message ||
              t("compliance.load_error", "Could not load compliance reports")}
          </p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : reports.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <FileText className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {isFiltered
              ? t(
                  "compliance.no_filtered_reports",
                  "No compliance reports match these filters",
                )
              : t("compliance.no_reports", "No compliance reports yet")}
          </p>
          <button
            onClick={openCreate}
            disabled={!canGenerateReport}
            className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {t("compliance.generate_first", "Generate your first report")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((report) => (
            <div
              key={report.id}
              className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2 rounded-xl ${report.status === "submitted" ? "bg-green-50" : report.status === "error" ? "bg-red-50" : "bg-indigo-50"}`}
                >
                  {report.status === "submitted" ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <FileText className="w-5 h-5 text-indigo-600" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-gray-800 text-sm">
                      {reportTypeLabel(report.report_type)}{" "}
                      {report.report_year}
                    </p>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${report.status === "submitted" ? "bg-green-50 text-green-600" : report.status === "error" ? "bg-red-50 text-red-600" : report.status === "generated" ? "bg-indigo-50 text-indigo-700" : "bg-amber-50 text-amber-600"}`}
                    >
                      {statusLabel(report.status)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {t("compliance.generated_by", "Generated by")}{" "}
                    {report.generated_by_name ?? report.generated_by}{" "}
                    {" - "}
                    {new Date(report.generated_at).toLocaleString()}
                  </p>
                  {report.notes && (
                    <p className="text-xs text-gray-400 mt-1 italic">
                      {report.notes}
                    </p>
                  )}
                </div>
              </div>
              {report.status === "generated" && (
                <button
                  onClick={() => handleSubmit(report.id)}
                  disabled={submitReport.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitReport.isPending
                    ? t("common.saving", "Saving...")
                    : t("compliance.submit", "Submit")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {t("compliance.generate_report", "Generate Compliance Report")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("compliance.report_type", "Report Type")} *
                </label>
                <select
                  value={selectedType}
                  onChange={(event) => {
                    const nextType = event.target.value;
                    if (nextType === "") {
                      setSelectedType("");
                      return;
                    }
                    if (isComplianceReportType(nextType)) {
                      setSelectedType(nextType);
                    }
                  }}
                  disabled={reportTypesLoading || reportTypes.length === 0}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="">
                    {reportTypesLoading
                      ? t("common.loading", "Loading...")
                      : t("compliance.select_type", "Select a report type")}
                  </option>
                  {reportTypes.map((reportType) => (
                    <option key={reportType} value={reportType}>
                      {reportTypeLabel(reportType)}
                    </option>
                  ))}
                </select>
                {reportTypesError && (
                  <p className="mt-1 text-xs text-red-500">
                    {t(
                      "compliance.report_types_error",
                      "Could not load report types",
                    )}
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("compliance.report_year", "Report Year")} *
                </label>
                <input
                  value={reportYear}
                  onChange={(e) => setReportYear(e.target.value)}
                  placeholder="2024"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("compliance.notes", "Notes")}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleGenerate}
                disabled={generateReport.isPending || !selectedType}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {generateReport.isPending
                  ? t("common.saving", "Saving...")
                  : t("compliance.generate", "Generate")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
