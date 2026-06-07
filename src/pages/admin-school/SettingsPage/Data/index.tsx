import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Cloud,
  Cpu,
  Database,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  Server,
  Shield,
  Trash2,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { useExportLogs } from "../../../../hooks/admin-school/useActivityLogs";
import { useDbStats } from "../../../../hooks/admin-school/useSettings";
import {
  useBackups,
  useCreateBackup,
  useDeleteBackup,
  useDownloadBackup,
  useExportSchoolData,
  useIntegrations,
  useSystemSettings,
} from "../../../../hooks/admin-school/useSystem";
import { useCreateSupportTicket } from "../../../../hooks/useSupportTickets";
import type { AdminExportHistoryItem } from "../../../../../shared/admin-exports";
import type {
  BackupRecord,
  IntegrationStatus,
} from "../../../../../shared/data-management";

type DataTab = "storage" | "backups" | "sync";

const INTEGRATION_ICONS: Record<string, LucideIcon> = {
  "JWT Auth": Shield,
  "Ollama AI": Server,
  "Gemini AI": Cpu,
  "SQLite Database": Database,
};

const INTEGRATION_COLORS: Record<string, string> = {
  "JWT Auth": "text-amber-600 bg-amber-50",
  "Ollama AI": "text-purple-600 bg-purple-50",
  "Gemini AI": "text-blue-600 bg-blue-50",
  "SQLite Database": "text-emerald-600 bg-emerald-50",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function Data() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<DataTab>("storage");
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteBackupId, setDeleteBackupId] = useState<string | null>(null);
  const [downloadingBackupId, setDownloadingBackupId] = useState<string | null>(
    null,
  );

  const { data: systemSettings } = useSystemSettings();
  const { data: exportHistory } = useExportLogs();
  const {
    data: backups,
    isLoading: backupsLoading,
    isError: backupsError,
    refetch: refetchBackups,
  } = useBackups();
  const createBackup = useCreateBackup();
  const deleteBkp = useDeleteBackup();
  const exportSchoolData = useExportSchoolData();
  const downloadBackup = useDownloadBackup();
  const createDeletionTicket = useCreateSupportTicket();
  const {
    data: integrations,
    isLoading: integrationsLoading,
    isError: integrationsError,
    refetch: refetchIntegrations,
  } = useIntegrations();
  const {
    data: dbStats,
    isLoading: dbStatsLoading,
    isError: dbStatsError,
    refetch: refetchDbStats,
  } = useDbStats();

  const handleExport = () => {
    const promise = exportSchoolData.mutateAsync();
    toast.promise(promise, {
      loading: t("settings.exporting_data", "Preparing export..."),
      success: t("settings.export_downloaded", "School data export downloaded"),
      error: t("settings.export_failed", "Failed to export school data"),
    });
  };

  const handleDownloadBackup = (backup: BackupRecord) => {
    setDownloadingBackupId(backup.id);
    const promise = downloadBackup
      .mutateAsync({ id: backup.id, filename: backup.file_path })
      .finally(() => setDownloadingBackupId(null));

    toast.promise(promise, {
      loading: t("settings.downloading_backup", "Downloading backup..."),
      success: t("settings.backup_downloaded", "Backup downloaded"),
      error: t("settings.backup_download_failed", "Failed to download backup"),
    });
  };

  const requestAccountDeletion = () => {
    createDeletionTicket
      .mutateAsync({
        subject: t(
          "settings.delete_account_ticket_subject",
          "School account deletion request",
        ),
        category: "other",
        priority: "urgent",
        message: t(
          "settings.delete_account_ticket_message",
          "Please review this school account deletion request. The request was submitted from the school admin data-management danger zone and should be handled through the provider support workflow before any destructive action.",
        ),
      })
      .then(() => {
        toast.success(
          t(
            "settings.delete_account_ticket_success",
            "Deletion request submitted to support",
          ),
        );
        setShowDeleteAccount(false);
      })
      .catch((error: Error) => {
        toast.error(
          error.message ||
            t(
              "settings.delete_account_ticket_failed",
              "Failed to submit deletion request",
            ),
        );
      });
  };

  const renderContent = () => {
    switch (activeTab) {
      case "backups":
        return (
          <>
            <h1 className="text-2xl font-black text-gray-900 mb-2 shrink-0">
              {t("settings.backups")}
            </h1>
            <p className="text-gray-500 mb-6 text-sm shrink-0">
              {t("settings.backup_description")}
            </p>

            {/* Create backup */}
            <div className="p-5 bg-indigo-50 rounded-2xl border border-indigo-100 mb-6 shrink-0 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-indigo-900">
                  {t("settings.create_backup")}
                </h3>
                <p className="text-xs text-indigo-600 mt-0.5">
                  {t("settings.create_backup_desc")}
                </p>
              </div>
              <button
                onClick={() => {
                  const promise = createBackup.mutateAsync();
                  toast.promise(promise, {
                    loading: t("settings.backing_up"),
                    success: t("settings.backup_success"),
                    error: t("settings.backup_failed"),
                  });
                }}
                disabled={createBackup.isPending}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                {createBackup.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <HardDrive className="w-4 h-4" />
                )}
                {createBackup.isPending
                  ? t("settings.backing_up")
                  : t("settings.backup_now")}
              </button>
            </div>

            {/* Backup schedule from settings */}
            <div className="p-5 border border-gray-100 rounded-2xl mb-6 shrink-0">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-gray-900">
                  {t("settings.backup_schedule")}
                </h3>
                <span className="text-xs font-medium bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-lg">
                  {t("common.active")}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">
                    {t("settings.frequency")}
                  </p>
                  <p className="font-medium text-gray-900">
                    {systemSettings?.backup_frequency ??
                      t("settings.not_configured", "Not configured")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">
                    {t("settings.retention")}
                  </p>
                  <p className="font-medium text-gray-900">
                    {systemSettings?.backup_retention ??
                      t("settings.not_configured", "Not configured")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">
                    {t("settings.total_backups")}
                  </p>
                  <p className="font-medium text-gray-900">
                    {backups?.length ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {/* Backup history */}
            <h3 className="font-bold text-gray-900 mb-3 shrink-0">
              {t("settings.backup_history")}
            </h3>
            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              {backupsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                </div>
              ) : !backups?.length ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                  <HardDrive className="w-10 h-10 mb-2" />
                  <p className="text-sm">{t("settings.no_backups")}</p>
                </div>
              ) : (
                <table className="w-full text-start">
                  <thead className="bg-gray-50/50 sticky top-0">
                    <tr>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.type")}
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.date")}
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.size")}
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.status")}
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                        {t("common.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {backups.map((b: BackupRecord) => (
                      <tr
                        key={b.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="py-3 px-5 font-medium text-gray-900">
                          {b.name}
                        </td>
                        <td className="py-3 px-5 text-sm text-gray-500">
                          {new Date(b.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 px-5 text-sm text-gray-500">
                          {formatBytes(b.size_bytes)}
                        </td>
                        <td className="py-3 px-5">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <CheckCircle className="w-3.5 h-3.5" />
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-end flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadBackup(b)}
                            disabled={downloadingBackupId === b.id}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                          >
                            {downloadingBackupId === b.id && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            {t("common.download")}
                          </button>
                          <button
                            onClick={() => setDeleteBackupId(b.id)}
                            className="text-xs font-medium text-red-500 hover:text-red-700"
                          >
                            {t("common.delete") || "Delete"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        );
      case "sync":
        return (
          <>
            <div className="flex items-center gap-3 mb-2 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <RefreshCw className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("settings.integrations")}
                </h1>
                <p className="text-xs text-gray-400">
                  {t("settings.integrations_desc")}
                </p>
              </div>
            </div>

            {integrationsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              </div>
            ) : integrationsError ? (
              <ErrorState
                message={t(
                  "settings.integrations_load_failed",
                  "Failed to load integration status.",
                )}
                onRetry={() => void refetchIntegrations()}
              />
            ) : (
              <div className="space-y-4">
                {(integrations || []).map((svc: IntegrationStatus) => {
                  const Icon = INTEGRATION_ICONS[svc.name] || Cloud;
                  const color = svc.connected
                    ? INTEGRATION_COLORS[svc.name] || "text-gray-600 bg-gray-50"
                    : "text-gray-400 bg-gray-50";
                  return (
                    <div
                      key={svc.name}
                      className="p-5 border border-gray-100 rounded-2xl flex items-center justify-between hover:border-gray-200 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-900">
                            {svc.name}
                          </h4>
                          <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            {svc.lastSync}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {svc.connected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <Wifi className="w-3.5 h-3.5" />
                            {t("common.connected")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-400">
                            <WifiOff className="w-3.5 h-3.5" />
                            {t("common.disconnected")}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        );
      case "storage":
      default:
        return (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              {t("settings.data_management")}
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base xl:text-lg shrink-0">
              {t("settings.data_management_desc")}
            </p>

            <div className="space-y-8">
              <section className="space-y-4">
                <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <Download className="w-5 h-5 text-[#1e3a5f]" />
                  {t("settings.export_data") || "Export Data"}
                </h2>
                <p className="text-gray-600 text-sm">
                  {t("settings.export_data_desc") ||
                    "Download all your school's data in a structured format (JSON)."}
                </p>
                <button
                  onClick={handleExport}
                  disabled={exportSchoolData.isPending}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                >
                  {exportSchoolData.isPending
                    ? t("settings.exporting_data", "Preparing export...")
                    : t("settings.start_export", "Start Full Export")}
                </button>
                {exportHistory && exportHistory.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">
                      {t("settings.recent_exports", "Recent exports")}
                    </h4>
                    <div className="space-y-2">
                      {exportHistory.slice(0, 5).map((exp: AdminExportHistoryItem) => (
                        <div
                          key={exp.id}
                          className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg text-sm"
                        >
                          <span className="text-gray-700">
                            {exp.entity_type || exp.action}
                          </span>
                          <span className="text-xs text-gray-400">
                            {new Date(exp.created_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <div className="h-px bg-gray-100" />

              <section className="space-y-4">
                <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <HardDrive className="w-5 h-5 text-[#1e3a5f]" />
                  {t("settings.database_info") || "Database Info"}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 bg-blue-50 text-blue-700 rounded-xl">
                    <p className="text-xs text-blue-500">
                      {t("settings.engine") || "Engine"}
                    </p>
                    <p className="font-semibold">
                      {dbStatsLoading
                        ? t("common.loading", "Loading...")
                        : dbStats
                          ? `${dbStats.engine} (${dbStats.journal_mode} mode)`
                          : "-"}
                    </p>
                  </div>
                  <div className="p-4 bg-blue-50 text-blue-700 rounded-xl">
                    <p className="text-xs text-blue-500">
                      {t("settings.tables") || "Tables"}
                    </p>
                    <p className="font-semibold">
                      {dbStatsLoading ? (
                        t("common.loading", "Loading...")
                      ) : dbStatsError ? (
                        <button
                          type="button"
                          onClick={() => void refetchDbStats()}
                          className="text-xs font-medium text-blue-700 underline"
                        >
                          {t("common.retry", "Retry")}
                        </button>
                      ) : (
                        `${dbStats?.table_count ?? "-"} ${
                          t("settings.tables_lower") || "tables"
                        }`
                      )}
                    </p>
                  </div>
                  <div className="p-4 bg-blue-50 text-blue-700 rounded-xl">
                    <p className="text-xs text-blue-500">
                      {t("settings.db_size") || "Database Size"}
                    </p>
                    <p className="font-semibold">
                      {dbStatsLoading
                        ? t("common.loading", "Loading...")
                        : dbStats
                          ? formatBytes(dbStats.db_size_bytes)
                          : "-"}
                    </p>
                  </div>
                  <div className="p-4 bg-blue-50 text-blue-700 rounded-xl">
                    <p className="text-xs text-blue-500">
                      {t("settings.multi_tenancy") || "Multi-Tenancy"}
                    </p>
                    <p className="font-semibold">
                      {dbStatsLoading
                        ? t("common.loading", "Loading...")
                        : dbStats
                          ? `${dbStats.multi_tenant ? t("common.enabled") || "Enabled" : t("common.disabled") || "Disabled"} (school_id)`
                          : "-"}
                    </p>
                  </div>
                </div>
              </section>

              <div className="h-px bg-gray-100" />

              <section className="space-y-4">
                <h2 className="text-xl font-semibold text-red-600 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" />
                  {t("settings.danger_zone", "Danger Zone")}
                </h2>
                <div className="p-4 border border-red-100 rounded-xl space-y-4">
                  <div>
                    <h4 className="font-medium text-gray-900">
                      {t("settings.delete_school_account", "Delete School Account")}
                    </h4>
                    <p className="text-sm text-gray-500">
                      {t("settings.delete_warning")}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowDeleteAccount(true)}
                    className="flex items-center gap-2 px-6 py-2 border border-red-600 text-red-600 rounded-xl hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t("settings.request_deletion", "Request Deletion")}
                  </button>
                </div>
              </section>
            </div>
          </>
        );
    }
  };

  if (backupsError) {
    return (
      <ErrorState
        message={t("settings.backups_load_failed", "Failed to load backups.")}
        onRetry={() => void refetchBackups()}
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
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            {
              key: "storage",
              icon: Database,
              label: t("settings.storage") || "Storage",
            },
            {
              key: "backups",
              icon: HardDrive,
              label: t("settings.backups") || "Backups",
            },
            { key: "sync", icon: Cloud, label: t("settings.sync") || "Sync" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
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
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col overflow-y-auto flex-1">
        {renderContent()}
      </div>
      <ConfirmModal
        isOpen={showDeleteAccount}
        title={t("settings.delete_account_title") || "Delete School Account"}
        message={
          t("settings.delete_account_msg") ||
          "Are you sure you want to request account deletion? This action cannot be undone."
        }
        confirmLabel={t("settings.submit_request", "Submit Request")}
        loading={createDeletionTicket.isPending}
        onConfirm={requestAccountDeletion}
        onCancel={() => {
          if (!createDeletionTicket.isPending) {
            setShowDeleteAccount(false);
          }
        }}
      />
      <ConfirmModal
        isOpen={!!deleteBackupId}
        title={t("settings.delete_backup_title") || "Delete Backup"}
        message={
          t("settings.delete_backup_msg") ||
          "Are you sure you want to delete this backup? This cannot be undone."
        }
        onConfirm={() => {
          if (deleteBackupId) {
            deleteBkp.mutate(deleteBackupId, {
              onSuccess: () => setDeleteBackupId(null),
            });
          }
        }}
        loading={deleteBkp.isPending}
        onCancel={() => {
          if (!deleteBkp.isPending) {
            setDeleteBackupId(null);
          }
        }}
      />
    </motion.div>
  );
}
