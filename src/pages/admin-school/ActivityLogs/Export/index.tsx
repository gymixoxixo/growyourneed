import { Download, FileText, Loader2, Share } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useExportLogs } from "../../../../hooks/admin-school/useActivityLogs";
import type { AuditLog } from "../../../../types";

const tabs = [
  { key: "download" as const, icon: Download, label: "Download" },
  { key: "reports" as const, icon: FileText, label: "Reports" },
  { key: "share" as const, icon: Share, label: "Share" },
];

export default function Export() {
  const { t } = useTranslation();
  const { data: exportHistory, isLoading, isError } = useExportLogs();
  const [activeView, setActiveView] = useState<
    "download" | "reports" | "share"
  >("download");

  const exportStats = useMemo(() => {
    const all = exportHistory ?? [];
    return {
      total: all.length,
      types: new Set(all.map((l: AuditLog) => l.action)).size,
    };
  }, [exportHistory]);

  const handleExport = (type: string) => {
    window.location.href = `/api/exports/${type}`;
  };

  const handleShare = () => {
    const url = `${window.location.origin}/api/exports/all`;
    navigator.clipboard.writeText(url).then(
      () => toast.success("Export link copied to clipboard"),
      () => toast.error("Failed to copy link"),
    );
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Export History
              </p>
              <p className="text-2xl font-semibold mt-1">{exportStats.total}</p>
            </div>
            <Download className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-violet-500 to-purple-700 p-5 text-white shadow-lg shadow-violet-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Export Formats
              </p>
              <p className="text-2xl font-semibold mt-1">{exportStats.types}</p>
            </div>
            <FileText className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveView(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeView === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        {activeView === "download" && (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              Export
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
              Export logs and generate compliance reports.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
              {[
                "students",
                "users",
                "invoices",
                "attendance",
                "grades",
                "all",
              ].map((type) => (
                <button
                  key={type}
                  onClick={() => handleExport(type)}
                  className="p-4 border border-gray-100 rounded-xl hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-start"
                >
                  <Download className="w-5 h-5 text-indigo-600 mb-2" />
                  <p className="text-sm font-semibold text-gray-900 capitalize">
                    {type === "all" ? "Full Export" : type}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Download as CSV</p>
                </button>
              ))}
            </div>
          </>
        )}

        {activeView === "reports" && (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              Reports
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
              Generate compliance and summary reports from your activity logs.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { type: "all", label: "Full Activity Report" },
                { type: "students", label: "Student Report" },
                { type: "attendance", label: "Attendance Report" },
                { type: "grades", label: "Grades Report" },
              ].map((r) => (
                <button
                  key={r.type}
                  onClick={() => handleExport(r.type)}
                  className="p-5 border border-gray-100 rounded-xl hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-start"
                >
                  <FileText className="w-5 h-5 text-indigo-600 mb-2" />
                  <p className="text-sm font-semibold text-gray-900">
                    {r.label}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Generate & Download
                  </p>
                </button>
              ))}
            </div>
          </>
        )}

        {activeView === "share" && (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              Share
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
              Copy export links to share with colleagues.
            </p>
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-2 bg-indigo-600 text-white px-5 py-3 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
            >
              <Share className="w-4 h-4" />
              Copy Full Export Link
            </button>
          </>
        )}

        {isLoading ? (
          <div className="flex justify-center py-10 mt-6">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          </div>
        ) : exportHistory && exportHistory.length > 0 ? (
          <div className="mt-8">
            <h3 className="font-semibold text-gray-900 mb-3">Export History</h3>
            <div className="space-y-2">
              {exportHistory.map((exp: AuditLog) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-xl text-sm"
                >
                  <div>
                    <span className="font-medium text-gray-900">
                      {exp.entity_type || exp.action}
                    </span>
                    <span className="text-gray-400 ms-2 text-xs">
                      by {exp.user_id?.slice(0, 8)}
                    </span>
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(exp.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-gray-400 text-sm text-center py-10 mt-6">
            {t("logs.no_export_history")}
          </p>
        )}
      </div>
    </motion.div>
  );
}
