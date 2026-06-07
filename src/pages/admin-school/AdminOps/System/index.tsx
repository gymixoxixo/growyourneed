import {
  Clock,
  Database,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  Save,
  Settings,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useSecuritySettings,
  type SecuritySettings,
} from "../../../../hooks/admin-school/useSettings";
import {
  useBackups,
  useCreateBackup,
  useDeleteBackup,
  useDownloadBackup,
  useIntegrations,
  useSystemSettings,
  useUpdateSystemSettings,
} from "../../../../hooks/admin-school/useSystem";
import type { BackupRecord } from "../../../../../shared/data-management";

const TABS = [
  { key: "general", label: "General" },
  { key: "security", label: "Security" },
  { key: "backups", label: "Backups" },
  { key: "integrations", label: "Integrations" },
];

export default function System() {
  const { t } = useTranslation();
  const { data: settings, isLoading, isError, refetch } = useSystemSettings();
  const updateSettings = useUpdateSystemSettings();
  const {
    data: securitySettings,
    updateSettings: updateSecurity,
    isUpdating: isSecUpdating,
  } = useSecuritySettings();
  const {
    data: backups,
    isLoading: backupsLoading,
    isError: backupsError,
    refetch: refetchBackups,
  } = useBackups();
  const createBackup = useCreateBackup();
  const deleteBackup = useDeleteBackup();
  const downloadBackup = useDownloadBackup();
  const {
    data: integrations,
    isLoading: integrationsLoading,
    isError: integrationsError,
    refetch: refetchIntegrations,
  } = useIntegrations();

  const [activeTab, setActiveTab] = useState("general");
  const [form, setForm] = useState<Record<string, string>>({});
  const [secForm, setSecForm] = useState<Partial<SecuritySettings>>({});
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [downloadTarget, setDownloadTarget] = useState<string | null>(null);

  const sysStats = useMemo(() => {
    const totalBackups = backups?.length ?? 0;
    const totalIntegrations = integrations?.length ?? 0;
    const settingsCount = settings ? Object.keys(settings).length : 0;
    return { totalBackups, totalIntegrations, settingsCount };
  }, [backups, integrations, settings]);
  const summaryItems = [
    {
      key: "settings",
      label: "Settings",
      value: sysStats.settingsCount,
      icon: Settings,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "backups",
      label: "Backups",
      value: sysStats.totalBackups,
      icon: Database,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "integrations",
      label: "Integrations",
      value: sysStats.totalIntegrations,
      icon: RefreshCw,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);
  useEffect(() => {
    if (securitySettings) setSecForm(securitySettings);
  }, [securitySettings]);

  const handleSaveGeneral = () => {
    const items = Object.entries(form).map(([key, value]) => ({ key, value }));
    updateSettings.mutate(items);
  };

  const handleSaveSecurity = () => {
    updateSecurity(secForm);
  };

  const handleDeleteBackup = () => {
    if (!deleteTarget) return;
    deleteBackup.mutate(deleteTarget, {
      onSuccess: () => setDeleteTarget(null),
    });
  };

  const handleCreateBackup = () => {
    const promise = createBackup.mutateAsync();
    toast.promise(promise, {
      loading: t("settings.backing_up", "Creating backup..."),
      success: t("settings.backup_success", "Backup created"),
      error: t("settings.backup_failed", "Failed to create backup"),
    });
  };

  const handleDownloadBackup = (backup: BackupRecord) => {
    setDownloadTarget(backup.id);
    const promise = downloadBackup
      .mutateAsync({ id: backup.id, filename: backup.file_path })
      .finally(() => setDownloadTarget(null));

    toast.promise(promise, {
      loading: t("settings.downloading_backup", "Downloading backup..."),
      success: t("settings.backup_downloaded", "Backup downloaded"),
      error: t("settings.backup_download_failed", "Failed to download backup"),
    });
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) {
    return (
      <ErrorState
        message={t("settings.system_load_failed", "Failed to load settings.")}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        {/* Inline Filter Tabs */}
        <div className="flex gap-1.5 mb-6 shrink-0 flex-wrap">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          {activeTab === "general" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    System Settings
                  </h2>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Configure general system parameters
                  </p>
                </div>
                <button
                  onClick={handleSaveGeneral}
                  disabled={updateSettings.isPending}
                  className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
                >
                  <Save className="w-4 h-4" />{" "}
                  {updateSettings.isPending ? "Saving..." : "Save Changes"}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  "school_name",
                  "school_email",
                  "school_phone",
                  "school_address",
                  "timezone",
                  "academic_year",
                  "language",
                  "currency",
                ].map((key) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                      {key.replace(/_/g, " ")}
                    </label>
                    <input
                      value={form[key] || ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, [key]: e.target.value }))
                      }
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Security Settings
                  </h2>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Configure the subset of auth and session rules that are
                    currently enforced platform-wide
                  </p>
                </div>
                <button
                  onClick={handleSaveSecurity}
                  disabled={isSecUpdating}
                  className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
                >
                  <Save className="w-4 h-4" />{" "}
                  {isSecUpdating ? "Saving..." : "Save"}
                </button>
              </div>
              <div className="space-y-5">
                {[
                  {
                    key: "min_password_length",
                    label: "Minimum Password Length",
                    type: "number",
                  },
                  {
                    key: "session_timeout_minutes",
                    label: "Session Timeout (minutes)",
                    type: "number",
                  },
                ].map(({ key, label, type }) => {
                  const k = key as keyof SecuritySettings;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-xl"
                    >
                      <label className="text-sm font-medium text-gray-700">
                        {label}
                      </label>
                      <input
                        type={type}
                        value={secForm[k] != null ? String(secForm[k]) : ""}
                        onChange={(e) =>
                          setSecForm((f) => ({
                            ...f,
                            [k]:
                              type === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                          }))
                        }
                        className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm text-end focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  );
                })}
                {[
                  {
                    key: "require_uppercase",
                    label: "Require Uppercase Letters",
                  },
                  { key: "require_numbers", label: "Require Numbers" },
                ].map(({ key, label }) => {
                  const k = key as keyof SecuritySettings;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-xl"
                    >
                      <span className="text-sm font-medium text-gray-700">
                        {label}
                      </span>
                      <button
                        onClick={() =>
                          setSecForm((f) => ({ ...f, [k]: !f[k] }))
                        }
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${secForm[k] ? "bg-indigo-600" : "bg-gray-300"}`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${secForm[k] ? "translate-x-6" : "translate-x-1"}`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "backups" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Database Backups
                  </h2>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {backups?.length ?? 0} backups stored
                  </p>
                </div>
                <button
                  onClick={handleCreateBackup}
                  disabled={createBackup.isPending}
                  className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
                >
                  <Database className="w-4 h-4" />{" "}
                  {createBackup.isPending ? "Creating..." : "Create Backup"}
                </button>
              </div>
              {backupsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                </div>
              ) : backupsError ? (
                <ErrorState
                  message={t(
                    "settings.backups_load_failed",
                    "Failed to load backups.",
                  )}
                  onRetry={() => void refetchBackups()}
                />
              ) : (
                <div className="space-y-3">
                  {backups && backups.length > 0 ? (
                    backups.map((b, idx) => (
                      <motion.div
                        key={b.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        className="flex items-center justify-between p-4 border border-gray-100/80 rounded-xl hover:shadow-md transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <HardDrive className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-medium text-gray-900 text-sm">
                              {b.name || b.id}
                            </div>
                            <div className="text-xs text-gray-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />{" "}
                              {b.created_at
                                ? new Date(b.created_at).toLocaleString()
                                : "-"}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {b.file_path && (
                            <button
                              type="button"
                              onClick={() => handleDownloadBackup(b)}
                              disabled={downloadTarget === b.id}
                              className="p-2 hover:bg-gray-100 rounded-lg disabled:opacity-50"
                              aria-label={t("settings.download_backup", "Download backup")}
                            >
                              {downloadTarget === b.id ? (
                                <Loader2 className="w-4 h-4 text-gray-500 animate-spin" />
                              ) : (
                                <Download className="w-4 h-4 text-gray-500" />
                              )}
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteTarget(b.id)}
                            className="p-2 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </motion.div>
                    ))
                  ) : (
                    <div className="text-center py-16 border-2 border-dashed border-gray-100 rounded-2xl">
                      <Database className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                      <p className="text-sm text-gray-400">
                        No backups yet. Create one to get started.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "integrations" && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                Integrations
              </h2>
              <p className="text-sm text-gray-500 mb-6">
                Connected services and third-party tools
              </p>
              {integrationsLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                </div>
              ) : integrationsError ? (
                <ErrorState
                  message={t(
                    "settings.integrations_load_failed",
                    "Failed to load integration status.",
                  )}
                  onRetry={() => void refetchIntegrations()}
                />
              ) : integrations && integrations.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {integrations.map((intg, idx) => (
                    <motion.div
                      key={intg.name}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="border border-gray-100/80 rounded-xl p-5 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                          <RefreshCw className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 text-sm">
                            {intg.name}
                          </h3>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${intg.connected ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-gray-100 text-gray-500 border-gray-200"}`}
                        >
                          {intg.connected ? "Connected" : "Disconnected"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">{intg.lastSync}</p>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 border-2 border-dashed border-gray-100 rounded-2xl">
                  <RefreshCw className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                  <p className="text-sm text-gray-400">
                    No integrations configured yet.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Backup"
        message="This will permanently remove this backup. Are you sure?"
        loading={deleteBackup.isPending}
        onConfirm={handleDeleteBackup}
        onCancel={() => {
          if (!deleteBackup.isPending) {
            setDeleteTarget(null);
          }
        }}
      />
    </motion.div>
  );
}
