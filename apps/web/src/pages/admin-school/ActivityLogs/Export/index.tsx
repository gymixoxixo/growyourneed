import { Download, FileText, Loader2, Share } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { AdminExportHistoryItem, AdminExportType } from "../../../../../shared/admin-exports";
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

const exportTabs = [
  { key: "download", icon: Download, labelKey: "exports.download_tab", label: "Download" },
  { key: "reports", icon: FileText, labelKey: "exports.reports_tab", label: "Reports" },
  { key: "share", icon: Share, labelKey: "exports.share_tab", label: "Share" },
] as const satisfies ReadonlyArray<{
  key: ExportView;
  icon: typeof Download;
  labelKey: string;
  label: string;
}>;

function useExportSummaryItems(exportHistory: AdminExportHistoryItem[]) {
  const { t } = useTranslation();

  return useMemo(() => {
    const exportTypeCount = new Set(exportHistory.map((log) => log.entity_type)).size;
    return [
      {
        key: "history",
        label: t("exports.history", "Export History"),
        value: exportHistory.length,
        icon: Download,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "formats",
        label: t("exports.formats", "Export Formats"),
        value: exportTypeCount,
        icon: FileText,
        iconClassName: "text-violet-600",
        iconContainerClassName: "bg-violet-50",
        surfaceClassName: "ring-violet-100",
      },
    ];
  }, [exportHistory, t]);
}

function useExportPageActions() {
  const { t } = useTranslation();
  const downloadExport = useDownloadAdminExport();
  const [downloadingType, setDownloadingType] = useState<AdminExportType | null>(null);

  const handleExport = (type: AdminExportType) => {
    setDownloadingType(type);
    const promise = downloadExport.mutateAsync({ type }).finally(() => setDownloadingType(null));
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

  return { downloadingType, handleExport, handleShare };
}

interface ExportTabsProps {
  activeView: ExportView;
  onChange: (view: ExportView) => void;
}

function ExportTabs({ activeView, onChange }: ExportTabsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {exportTabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            activeView === tab.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          <tab.icon className="w-4 h-4" />
          {t(tab.labelKey, tab.label)}
        </button>
      ))}
    </div>
  );
}

interface ExportActionCardProps {
  description: string;
  icon: typeof Download;
  isDownloading: boolean;
  label: string;
  onClick: () => void;
}

function ExportActionCard({
  description,
  icon: Icon,
  isDownloading,
  label,
  onClick,
}: ExportActionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDownloading}
      className="p-4 border border-gray-100 rounded-xl hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-start"
    >
      {isDownloading ? (
        <Loader2 className="w-5 h-5 text-indigo-600 mb-2 animate-spin" />
      ) : (
        <Icon className="w-5 h-5 text-indigo-600 mb-2" />
      )}
      <p className="text-sm font-semibold text-gray-900 capitalize">{label}</p>
      <p className="text-xs text-gray-400 mt-1">{description}</p>
    </button>
  );
}

interface ExportViewProps {
  downloadingType: AdminExportType | null;
  onExport: (type: AdminExportType) => void;
}

function DownloadExportView({ downloadingType, onExport }: ExportViewProps) {
  const { t } = useTranslation();
  const getExportTypeLabel = (type: AdminExportType) =>
    t(`exports.types.${type}`, exportTypeLabels[type]);

  return (
    <>
      <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
        {t("exports.title", "Export")}
      </h1>
      <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base shrink-0">
        {t("exports.description", "Export logs and generate compliance reports.")}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {downloadTypes.map((type) => (
          <ExportActionCard
            key={type}
            description={t("exports.download_csv", "Download as CSV")}
            icon={Download}
            isDownloading={downloadingType === type}
            label={getExportTypeLabel(type)}
            onClick={() => onExport(type)}
          />
        ))}
      </div>
    </>
  );
}

function ReportsExportView({ downloadingType, onExport }: ExportViewProps) {
  const { t } = useTranslation();

  return (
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
        {reportTypes.map((report) => (
          <ExportActionCard
            key={report.type}
            description={t("exports.generate_download", "Generate and download")}
            icon={FileText}
            isDownloading={downloadingType === report.type}
            label={t(`exports.reports.${report.type}`, report.label)}
            onClick={() => onExport(report.type)}
          />
        ))}
      </div>
    </>
  );
}

function ShareExportView({ onShare }: { onShare: () => void }) {
  const { t } = useTranslation();

  return (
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
        type="button"
        onClick={onShare}
        className="inline-flex items-center gap-2 bg-indigo-600 text-white px-5 py-3 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
      >
        <Share className="w-4 h-4" />
        {t("exports.copy_page_link", "Copy export page link")}
      </button>
    </>
  );
}

interface ActiveExportViewProps extends ExportViewProps {
  activeView: ExportView;
  onShare: () => void;
}

function ActiveExportView({
  activeView,
  downloadingType,
  onExport,
  onShare,
}: ActiveExportViewProps) {
  if (activeView === "reports") {
    return <ReportsExportView downloadingType={downloadingType} onExport={onExport} />;
  }
  if (activeView === "share") {
    return <ShareExportView onShare={onShare} />;
  }
  return <DownloadExportView downloadingType={downloadingType} onExport={onExport} />;
}

function ExportHistoryItem({ item }: { item: AdminExportHistoryItem }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-xl text-sm">
      <div>
        <span className="font-medium text-gray-900">{item.entity_type || item.action}</span>
        <span className="text-gray-400 ms-2 text-xs">
          {t("exports.by_user", "by {{user}}", {
            user: item.user_id ? item.user_id.slice(0, 8) : t("exports.system_user", "system"),
          })}
        </span>
      </div>
      <span className="text-xs text-gray-400">{new Date(item.created_at).toLocaleString()}</span>
    </div>
  );
}

function ExportHistoryList({ exportHistory }: { exportHistory: AdminExportHistoryItem[] }) {
  const { t } = useTranslation();

  if (exportHistory.length === 0) {
    return (
      <p className="text-gray-400 text-sm text-center py-10 mt-6">{t("logs.no_export_history")}</p>
    );
  }

  return (
    <div className="mt-8">
      <h3 className="font-semibold text-gray-900 mb-3">{t("exports.history", "Export History")}</h3>
      <div className="space-y-2">
        {exportHistory.map((item) => (
          <ExportHistoryItem key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

function ExportHistorySection({
  exportHistory,
  isLoading,
}: {
  exportHistory: AdminExportHistoryItem[];
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-10 mt-6">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  return <ExportHistoryList exportHistory={exportHistory} />;
}

interface ExportContentCardProps extends ActiveExportViewProps {
  exportHistory: AdminExportHistoryItem[];
  isLoading: boolean;
}

function ExportContentCard({
  activeView,
  downloadingType,
  exportHistory,
  isLoading,
  onExport,
  onShare,
}: ExportContentCardProps) {
  return (
    <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
      <ActiveExportView
        activeView={activeView}
        downloadingType={downloadingType}
        onExport={onExport}
        onShare={onShare}
      />
      <ExportHistorySection exportHistory={exportHistory} isLoading={isLoading} />
    </div>
  );
}

export default function Export() {
  const { data: exportHistory = [], isLoading, isError } = useExportLogs();
  const [activeView, setActiveView] = useState<ExportView>("download");
  const summaryItems = useExportSummaryItems(exportHistory);
  const { downloadingType, handleExport, handleShare } = useExportPageActions();

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems} />
      <ExportTabs activeView={activeView} onChange={setActiveView} />
      <ExportContentCard
        activeView={activeView}
        downloadingType={downloadingType}
        exportHistory={exportHistory}
        isLoading={isLoading}
        onExport={handleExport}
        onShare={handleShare}
      />
    </motion.div>
  );
}
