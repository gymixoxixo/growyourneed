import { CheckCircle, FileText, Plus, Send, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useComplianceReportTypes,
  useComplianceReports,
  useGenerateComplianceReport,
  useSubmitComplianceReport,
} from "../../../../hooks/admin-school/useAdminCompliance";

interface ComplianceReport {
  id: string;
  report_type: string;
  report_year: string;
  status: "pending" | "generated" | "submitted" | "error";
  generated_by: string;
  generated_at: string;
  submitted_at: string | null;
  file_url: string | null;
  notes: string | null;
  generated_by_name?: string;
}

export default function Compliance() {
  const { t } = useTranslation();
  const { data: reports = [], isLoading } = useComplianceReports();
  const { data: reportTypes = [] } = useComplianceReportTypes();
  const generateReport = useGenerateComplianceReport();
  const submitReport = useSubmitComplianceReport();

  const [showModal, setShowModal] = useState(false);
  const [selectedType, setSelectedType] = useState("");
  const [reportYear, setReportYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setSelectedType((reportTypes as string[])[0] ?? "");
    setReportYear(new Date().getFullYear().toString());
    setNotes("");
    setShowModal(true);
  };

  const handleGenerate = async () => {
    if (!selectedType) {
      toast.error(t("compliance.select_type", "Select a report type"));
      return;
    }
    try {
      await generateReport.mutateAsync({
        report_type: selectedType,
        report_year: reportYear,
        notes: notes || undefined,
      });
      toast.success(t("compliance.generated", "Report generated"));
      setShowModal(false);
    } catch {
      toast.error(t("compliance.generate_error", "Could not generate report"));
    }
  };

  const handleSubmit = async (id: string) => {
    try {
      await submitReport.mutateAsync(id);
      toast.success(t("compliance.submitted", "Report submitted"));
    } catch {
      toast.error(t("compliance.submit_error", "Could not submit report"));
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("compliance.title", "Compliance Reports")}
          </h2>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("compliance.generate_report", "Generate Report")}
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (reports as ComplianceReport[]).length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <FileText className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("compliance.no_reports", "No compliance reports yet")}
          </p>
          <button
            onClick={openCreate}
            className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            {t("compliance.generate_first", "Generate your first report")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {(reports as ComplianceReport[]).map((report) => (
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
                      {report.report_type} {report.report_year}
                    </p>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${report.status === "submitted" ? "bg-green-50 text-green-600" : report.status === "error" ? "bg-red-50 text-red-600" : report.status === "generated" ? "bg-indigo-50 text-indigo-700" : "bg-amber-50 text-amber-600"}`}
                    >
                      {report.status.charAt(0).toUpperCase() +
                        report.status.slice(1)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {t("compliance.generated_by", "Generated by")}{" "}
                    {report.generated_by_name ?? report.generated_by} ·{" "}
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
                  {t("compliance.submit", "Submit")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Generate Modal */}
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
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {(reportTypes as string[]).map((rt) => (
                    <option key={rt} value={rt}>
                      {rt.charAt(0).toUpperCase() +
                        rt.slice(1).replace(/_/g, " ")}
                    </option>
                  ))}
                  {(reportTypes as string[]).length === 0 && (
                    <option value="general">
                      {t("compliance.general", "General")}
                    </option>
                  )}
                </select>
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
                disabled={generateReport.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("compliance.generate", "Generate")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
