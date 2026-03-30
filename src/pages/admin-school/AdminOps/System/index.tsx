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
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  SecuritySettings,
  useSecuritySettings,
} from "../../../../hooks/admin-school/useSettings";
import {
  useBackups,
  useCreateBackup,
  useDeleteBackup,
  useIntegrations,
  useSystemSettings,
  useUpdateSystemSettings,
} from "../../../../hooks/admin-school/useSystem";

const TABS = [
  { key: "general", label: "General" },
  { key: "security", label: "Security" },
  { key: "backups", label: "Backups" },
  { key: "integrations", label: "Integrations" },
];

export default function System() {
  const { data: settings, isLoading, isError } = useSystemSettings();
  const updateSettings = useUpdateSystemSettings();
  const {
    data: securitySettings,
    updateSettings: updateSecurity,
    isUpdating: isSecUpdating,
  } = useSecuritySettings();
  const { data: backups, isLoading: backupsLoading } = useBackups();
  const createBackup = useCreateBackup();
  const deleteBackup = useDeleteBackup();
  const { data: integrations } = useIntegrations();

  const [activeTab, setActiveTab] = useState("general");
  const [form, setForm] = useState<Record<string, string>>({});
  const [secForm, setSecForm] = useState<Partial<SecuritySettings>>({});
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const sysStats = useMemo(() => {
    const totalBackups = backups?.length ?? 0;
    const totalIntegrations = integrations?.length ?? 0;
    const settingsCount = settings ? Object.keys(settings).length : 0;
    return { totalBackups, totalIntegrations, settingsCount };
  }, [backups, integrations, settings]);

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

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-3 gap-3 md:gap-4 shrink-0">
        {[
          {
            label: "Settings",
            value: sysStats.settingsCount,
            icon: Settings,
            gradient: "from-indigo-500 to-indigo-600",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Backups",
            value: sysStats.totalBackups,
            icon: Database,
            gradient: "from-emerald-500 to-emerald-600",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Integrations",
            value: sysStats.totalIntegrations,
            icon: RefreshCw,
            gradient: "from-violet-500 to-violet-600",
            shadow: "shadow-violet-500/20",
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${card.gradient} p-4 md:p-5 text-white shadow-lg ${card.shadow} hover:-translate-y-0.5 transition-transform`}
          >
            <div className="absolute -top-4 -inset-e-4 w-20 h-20 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-white/70 uppercase tracking-wider">
                  {card.label}
                </p>
                <p className="text-2xl md:text-3xl font-bold mt-1">
                  {card.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <card.icon className="w-5 h-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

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
                    Configure authentication & access policies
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
                    key: "password_expiry_days",
                    label: "Password Expiry (days)",
                    type: "number",
                  },
                  {
                    key: "session_timeout_minutes",
                    label: "Session Timeout (minutes)",
                    type: "number",
                  },
                  {
                    key: "max_login_attempts",
                    label: "Max Login Attempts",
                    type: "number",
                  },
                  {
                    key: "lockout_duration_minutes",
                    label: "Lockout Duration (minutes)",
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
                    key: "two_factor_enabled",
                    label: "Two-Factor Authentication",
                  },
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
                  onClick={() => createBackup.mutate()}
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
                                : "—"}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {b.file_path && (
                            <a
                              href={`/api/data/backups/${b.id}/download`}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <Download className="w-4 h-4 text-gray-500" />
                            </a>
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
              {integrations && integrations.length > 0 ? (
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
        onConfirm={handleDeleteBackup}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
