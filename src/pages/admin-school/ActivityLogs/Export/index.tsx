import { Download, FileText, Loader2, Share } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminExportHistoryItem,
  AdminExportType,
} from "../../../../../shared/admin-exports";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useDownloadAdminExport,
  useExportLogs,
} from "../../../../hooks/admin-school/useActivityLogs";

type ExportView = "download" | "reports" | "share";

const downloadTypes: AdminExportType[] = [
  "students",
  "users",
  "invoices",
  "attendance",
  "grades",
  "all",
];

const reportTypes: Array<{ type: AdminExportType; label: string }> = [
  { type: "all", label: "Full Activity Report" },
  { type: "students", label: "Student Report" },
  { type: "attendance", label: "Attendance Report" },
  { type: "grades", label: "Grades Report" },
];

const exportTypeLabels: Record<AdminExportType, string> = {
  students: "Students",
  users: "Users",
  invoices: "Invoices",
  attendance: "Attendance",
  grades: "Grades",
  courses: "Courses",
  payroll: "Payroll",
  all: "Full Export",
};

export default function Export() {
  const { t } = useTranslation();
  const { data: exportHistory, isLoading, isError } = useExportLogs();
  const downloadExport = useDownloadAdminExport();
  const [activeView, setActiveView] = useState<ExportView>("download");
  const [downloadingType, setDownloadingType] =
    useState<AdminExportType | null>(null);

  const tabs = [
    {
      key: "download" as const,
      icon: Download,
      label: t("exports.download_tab", "Download"),
    },
    {
      key: "reports" as const,
      icon: FileText,
      label: t("exports.reports_tab", "Reports"),
    },
    {
      key: "share" as const,
      icon: Share,
      label: t("exports.share_tab", "Share"),
    },
  ];

  const exportStats = useMemo(() => {
    const all = exportHistory ?? [];
    return {
      total: all.length,
      types: new Set(all.map((log: AdminExportHistoryItem) => log.entity_type)).size,
    };
  }, [exportHistory]);
  const summaryItems = [
    {
      key: "history",
      label: t("exports.history", "Export History"),
      value: exportStats.total,
      icon: Download,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "formats",
      label: t("exports.formats", "Export Formats"),
      value: exportStats.types,
      icon: FileText,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const getExportTypeLabel = (type: AdminExportType) =>
    t(`exports.types.${type}`, exportTypeLabels[type]);

  const handleExport = (type: AdminExportType) => {
    setDownloadingType(type);
    const promise = downloadExport
      .mutateAsync({ type })
      .finally(() => setDownloadingType(null));

    toast.promise(promise, {
      loading: t("exports.downloading", "Preparing export..."),
      success: t("exports.downloaded", "Export downloaded"),
      error: t("exports.download_failed", "Failed to download export"),
    });
  };

  const handleShare = () => {
    if (!navigator.clipboard) {
      toast.error(t("exports.copy_failed", "Failed to copy link"));
      return;
    }

    navigator.clipboard.writeText(window.location.href).then(
      () => toast.success(t("exports.page_link_copied", "Export page link copied")),
      () => toast.error(t("exports.copy_failed", "Failed to copy link")),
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
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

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
              {t("exports.title", "Export")}
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
              {t(
                "exports.description",
                "Export logs and generate compliance reports.",
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
              {downloadTypes.map((type) => (
                <button
                  key={type}
                  onClick={() => handleExport(type)}
                  disabled={downloadingType === type}
                  className="p-4 border border-gray-100 rounded-xl hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-start"
                >
                  {downloadingType === type ? (
                    <Loader2 className="w-5 h-5 text-indigo-600 mb-2 animate-spin" />
                  ) : (
                    <Download className="w-5 h-5 text-indigo-600 mb-2" />
                  )}
                  <p className="text-sm font-semibold text-gray-900 capitalize">
                    {getExportTypeLabel(type)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {t("exports.download_csv", "Download as CSV")}
                  </p>
                </button>
              ))}
            </div>
          </>
        )}

        {activeView === "reports" && (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              {t("exports.reports", "Reports")}
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
              {t(
                "exports.reports_description",
                "Generate compliance and summary reports from your activity logs.",
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {reportTypes.map((r) => (
                <button
                  key={r.type}
                  onClick={() => handleExport(r.type)}
                  disabled={downloadingType === r.type}
                  className="p-5 border border-gray-100 rounded-xl hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-start"
                >
                  {downloadingType === r.type ? (
                    <Loader2 className="w-5 h-5 text-indigo-600 mb-2 animate-spin" />
                  ) : (
                    <FileText className="w-5 h-5 text-indigo-600 mb-2" />
                  )}
                  <p className="text-sm font-semibold text-gray-900">
                    {t(`exports.reports.${r.type}`, r.label)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {t("exports.generate_download", "Generate and download")}
                  </p>
                </button>
              ))}
            </div>
          </>
        )}

        {activeView === "share" && (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              {t("exports.share", "Share")}
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
              {t(
                "exports.share_description",
                "Copy this admin page link so signed-in colleagues can generate their own exports.",
              )}
            </p>
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-2 bg-indigo-600 text-white px-5 py-3 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
            >
              <Share className="w-4 h-4" />
              {t("exports.copy_page_link", "Copy export page link")}
            </button>
          </>
        )}

        {isLoading ? (
          <div className="flex justify-center py-10 mt-6">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          </div>
        ) : exportHistory && exportHistory.length > 0 ? (
          <div className="mt-8">
            <h3 className="font-semibold text-gray-900 mb-3">
              {t("exports.history", "Export History")}
            </h3>
            <div className="space-y-2">
              {exportHistory.map((exp: AdminExportHistoryItem) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-xl text-sm"
                >
                  <div>
                    <span className="font-medium text-gray-900">
                      {exp.entity_type || exp.action}
                    </span>
                    <span className="text-gray-400 ms-2 text-xs">
                      {t("exports.by_user", "by {{user}}", {
                        user: exp.user_id
                          ? exp.user_id.slice(0, 8)
                          : t("exports.system_user", "system"),
                      })}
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
