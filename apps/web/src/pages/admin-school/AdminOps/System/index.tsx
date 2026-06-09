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
import { type ReactNode, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { BackupRecord, IntegrationStatus } from "../../../../../shared/data-management";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type SecuritySettings,
  useSecuritySettings,
} from "../../../../hooks/admin-school/useSettings";
import {
  type SystemSettingsMap,
  useBackups,
  useCreateBackup,
  useDeleteBackup,
  useDownloadBackup,
  useIntegrations,
  useSystemSettings,
  useUpdateSystemSettings,
} from "../../../../hooks/admin-school/useSystem";

type Translate = ReturnType<typeof useTranslation>["t"];
type SystemTabKey = "general" | "security" | "backups" | "integrations";
type NumericSecurityKey = "min_password_length" | "session_timeout_minutes";
type BooleanSecurityKey = "require_uppercase" | "require_numbers";

interface SystemStats {
  totalBackups: number;
  totalIntegrations: number;
  settingsCount: number;
}

interface SystemFormState {
  general: SystemSettingsMap;
  security: Partial<SecuritySettings>;
}

interface SystemFormActions {
  replaceGeneral: (settings: SystemSettingsMap) => void;
  replaceSecurity: (settings: SecuritySettings) => void;
  setGeneralValue: (key: string, value: string) => void;
  setSecurityNumber: (key: NumericSecurityKey, value: string) => void;
  toggleSecurityFlag: (key: BooleanSecurityKey) => void;
}

interface SystemModalState {
  deleteTarget: string | null;
  downloadTarget: string | null;
}

interface SystemModalActions {
  setDownloadTarget: (id: string | null) => void;
  confirmDeleteBackup: (id: string) => void;
  cancelDeleteBackup: () => void;
}

interface SystemPageActions {
  saveGeneral: () => void;
  saveSecurity: () => void;
  createBackup: () => void;
  deleteBackup: () => void;
  downloadBackup: (backup: BackupRecord) => void;
  retrySystem: () => void;
  retryBackups: () => void;
  retryIntegrations: () => void;
}

interface SystemPageModel {
  t: Translate;
  activeTab: SystemTabKey;
  setActiveTab: (tab: SystemTabKey) => void;
  forms: SystemFormState;
  formActions: SystemFormActions;
  modals: SystemModalState;
  modalActions: SystemModalActions;
  actions: SystemPageActions;
  backups: BackupRecord[];
  integrations: IntegrationStatus[];
  stats: SystemStats;
  summaryItems: SummaryChipItem[];
  isLoading: boolean;
  isError: boolean;
  isSavingGeneral: boolean;
  isSavingSecurity: boolean;
  isCreatingBackup: boolean;
  isDeletingBackup: boolean;
  isBackupsLoading: boolean;
  isBackupsError: boolean;
  isIntegrationsLoading: boolean;
  isIntegrationsError: boolean;
}

interface SystemQueries {
  system: ReturnType<typeof useSystemSettings>;
  security: ReturnType<typeof useSecuritySettings>;
  backups: ReturnType<typeof useBackups>;
  integrations: ReturnType<typeof useIntegrations>;
}

interface SystemMutations {
  updateSettings: ReturnType<typeof useUpdateSystemSettings>;
  createBackup: ReturnType<typeof useCreateBackup>;
  deleteBackup: ReturnType<typeof useDeleteBackup>;
  downloadBackup: ReturnType<typeof useDownloadBackup>;
}

const TABS: Array<{ key: SystemTabKey; labelKey: string; fallback: string }> = [
  { key: "general", labelKey: "settings.tabs.general", fallback: "General" },
  { key: "security", labelKey: "settings.tabs.security", fallback: "Security" },
  { key: "backups", labelKey: "settings.tabs.backups", fallback: "Backups" },
  { key: "integrations", labelKey: "settings.tabs.integrations", fallback: "Integrations" },
];

const GENERAL_SETTING_KEYS = [
  "school_name",
  "school_email",
  "school_phone",
  "school_address",
  "timezone",
  "academic_year",
  "language",
  "currency",
] as const;

const NUMERIC_SECURITY_FIELDS: Array<{
  key: NumericSecurityKey;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "min_password_length",
    labelKey: "settings.min_password_length",
    fallback: "Minimum Password Length",
  },
  {
    key: "session_timeout_minutes",
    labelKey: "settings.session_timeout_minutes",
    fallback: "Session Timeout (minutes)",
  },
];

const BOOLEAN_SECURITY_FIELDS: Array<{
  key: BooleanSecurityKey;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "require_uppercase",
    labelKey: "settings.require_uppercase",
    fallback: "Require Uppercase Letters",
  },
  {
    key: "require_numbers",
    labelKey: "settings.require_numbers",
    fallback: "Require Numbers",
  },
];

export default function System() {
  const model = useSystemPageModel();

  if (model.isLoading) {
    return <SystemLoading />;
  }

  if (model.isError) {
    return (
      <ErrorState
        message={model.t("settings.system_load_failed", "Failed to load settings.")}
        onRetry={model.actions.retrySystem}
      />
    );
  }

  return <SystemView model={model} />;
}

function useSystemPageModel(): SystemPageModel {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SystemTabKey>("general");
  const [forms, formActions] = useSystemForms();
  const [modals, modalActions] = useSystemModals();
  const queries = useSystemQueries();
  const mutations = useSystemMutations();
  useSystemFormSync(queries.system.data, queries.security.data, formActions);

  const stats = useSystemStats(
    queries.system.data,
    queries.backups.data,
    queries.integrations.data,
  );
  const summaryItems = useSystemSummaryItems(stats, t);
  const actions = useSystemPageActions({ t, forms, modals, modalActions, queries, mutations });

  return {
    t,
    activeTab,
    setActiveTab,
    forms,
    formActions,
    modals,
    modalActions,
    actions,
    backups: queries.backups.data ?? [],
    integrations: queries.integrations.data ?? [],
    stats,
    summaryItems,
    isLoading: queries.system.isLoading,
    isError: queries.system.isError,
    isSavingGeneral: mutations.updateSettings.isPending,
    isSavingSecurity: queries.security.isUpdating,
    isCreatingBackup: mutations.createBackup.isPending,
    isDeletingBackup: mutations.deleteBackup.isPending,
    isBackupsLoading: queries.backups.isLoading,
    isBackupsError: queries.backups.isError,
    isIntegrationsLoading: queries.integrations.isLoading,
    isIntegrationsError: queries.integrations.isError,
  };
}

function useSystemQueries(): SystemQueries {
  return {
    system: useSystemSettings(),
    security: useSecuritySettings(),
    backups: useBackups(),
    integrations: useIntegrations(),
  };
}

function useSystemMutations(): SystemMutations {
  return {
    updateSettings: useUpdateSystemSettings(),
    createBackup: useCreateBackup(),
    deleteBackup: useDeleteBackup(),
    downloadBackup: useDownloadBackup(),
  };
}

function useSystemForms(): [SystemFormState, SystemFormActions] {
  const [general, setGeneral] = useState<SystemSettingsMap>({});
  const [security, setSecurity] = useState<Partial<SecuritySettings>>({});
  const actions = useMemo<SystemFormActions>(
    () => ({
      replaceGeneral: setGeneral,
      replaceSecurity: setSecurity,
      setGeneralValue: (key, value) => setGeneral((current) => ({ ...current, [key]: value })),
      setSecurityNumber: (key, value) =>
        setSecurity((current) => ({ ...current, [key]: Number(value) })),
      toggleSecurityFlag: (key) => setSecurity((current) => ({ ...current, [key]: !current[key] })),
    }),
    [],
  );

  return [{ general, security }, actions];
}

function useSystemModals(): [SystemModalState, SystemModalActions] {
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [downloadTarget, setDownloadTarget] = useState<string | null>(null);

  return [
    { deleteTarget, downloadTarget },
    {
      setDownloadTarget,
      confirmDeleteBackup: setDeleteTarget,
      cancelDeleteBackup: () => setDeleteTarget(null),
    },
  ];
}

function useSystemFormSync(
  settings: SystemSettingsMap | undefined,
  securitySettings: SecuritySettings | undefined,
  formActions: SystemFormActions,
) {
  useEffect(() => {
    if (!settings) return;
    formActions.replaceGeneral(settings);
  }, [settings, formActions]);

  useEffect(() => {
    if (!securitySettings) return;
    formActions.replaceSecurity(securitySettings);
  }, [securitySettings, formActions]);
}

function useSystemStats(
  settings: SystemSettingsMap | undefined,
  backups: BackupRecord[] | undefined,
  integrations: IntegrationStatus[] | undefined,
) {
  return useMemo<SystemStats>(
    () => ({
      totalBackups: backups?.length ?? 0,
      totalIntegrations: integrations?.length ?? 0,
      settingsCount: settings ? Object.keys(settings).length : 0,
    }),
    [backups, integrations, settings],
  );
}

function useSystemSummaryItems(stats: SystemStats, t: Translate) {
  return useMemo<SummaryChipItem[]>(
    () => [
      {
        key: "settings",
        label: t("settings.summary_settings", "Settings"),
        value: stats.settingsCount,
        icon: Settings,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "backups",
        label: t("settings.summary_backups", "Backups"),
        value: stats.totalBackups,
        icon: Database,
        iconClassName: "text-emerald-600",
        iconContainerClassName: "bg-emerald-50",
        surfaceClassName: "ring-emerald-100",
      },
      {
        key: "integrations",
        label: t("settings.summary_integrations", "Integrations"),
        value: stats.totalIntegrations,
        icon: RefreshCw,
        iconClassName: "text-violet-600",
        iconContainerClassName: "bg-violet-50",
        surfaceClassName: "ring-violet-100",
      },
    ],
    [stats.settingsCount, stats.totalBackups, stats.totalIntegrations, t],
  );
}

function useSystemPageActions({
  t,
  forms,
  modals,
  modalActions,
  queries,
  mutations,
}: {
  t: Translate;
  forms: SystemFormState;
  modals: SystemModalState;
  modalActions: SystemModalActions;
  queries: SystemQueries;
  mutations: SystemMutations;
}) {
  return useSystemActions({
    t,
    forms,
    modals,
    modalActions,
    updateGeneral: mutations.updateSettings.mutate,
    updateSecurity: queries.security.updateSettings,
    createBackup: mutations.createBackup.mutateAsync,
    deleteBackup: mutations.deleteBackup.mutate,
    downloadBackup: mutations.downloadBackup.mutateAsync,
    refetchSystem: queries.system.refetch,
    refetchBackups: queries.backups.refetch,
    refetchIntegrations: queries.integrations.refetch,
  });
}

function useSystemActions({
  t,
  forms,
  modals,
  modalActions,
  updateGeneral,
  updateSecurity,
  createBackup,
  deleteBackup,
  downloadBackup,
  refetchSystem,
  refetchBackups,
  refetchIntegrations,
}: {
  t: Translate;
  forms: SystemFormState;
  modals: SystemModalState;
  modalActions: SystemModalActions;
  updateGeneral: (settings: Array<{ key: string; value: string }>) => void;
  updateSecurity: (settings: Partial<SecuritySettings>) => void;
  createBackup: () => Promise<BackupRecord>;
  deleteBackup: (id: string, options?: { onSuccess?: () => void }) => void;
  downloadBackup: (request: { id: string; filename?: string }) => Promise<unknown>;
  refetchSystem: () => Promise<unknown>;
  refetchBackups: () => Promise<unknown>;
  refetchIntegrations: () => Promise<unknown>;
}): SystemPageActions {
  return {
    saveGeneral: () => updateGeneral(toSystemSettingsInput(forms.general)),
    saveSecurity: () => updateSecurity(forms.security),
    createBackup: () => toastBackupPromise(createBackup(), t),
    deleteBackup: () => {
      if (!modals.deleteTarget) return;
      deleteBackup(modals.deleteTarget, { onSuccess: modalActions.cancelDeleteBackup });
    },
    downloadBackup: (backup) => {
      modalActions.setDownloadTarget(backup.id);
      const download = downloadBackup({ id: backup.id, filename: backup.file_path }).finally(() =>
        modalActions.setDownloadTarget(null),
      );
      toastDownloadPromise(download, t);
    },
    retrySystem: () => {
      refetchSystem();
    },
    retryBackups: () => {
      refetchBackups();
    },
    retryIntegrations: () => {
      refetchIntegrations();
    },
  };
}

function toSystemSettingsInput(form: SystemSettingsMap) {
  return Object.entries(form).map(([key, value]) => ({ key, value }));
}

function SystemLoading() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function SystemView({ model }: { model: SystemPageModel }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4"
    >
      <SummaryChipStrip items={model.summaryItems} />
      <SystemPanel model={model} />
      <DeleteBackupConfirm model={model} />
    </motion.div>
  );
}

function SystemPanel({ model }: { model: SystemPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100/80 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <SystemTabs model={model} />
      <div className="min-h-0 flex-1 overflow-auto">
        <SystemTabContent model={model} />
      </div>
    </div>
  );
}

function SystemTabs({ model }: { model: SystemPageModel }) {
  return (
    <div className="mb-6 flex shrink-0 flex-wrap gap-1.5">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => model.setActiveTab(tab.key)}
          className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
            model.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {model.t(tab.labelKey, tab.fallback)}
        </button>
      ))}
    </div>
  );
}

function SystemTabContent({ model }: { model: SystemPageModel }) {
  if (model.activeTab === "security") return <SecuritySettingsPanel model={model} />;
  if (model.activeTab === "backups") return <BackupsPanel model={model} />;
  if (model.activeTab === "integrations") return <IntegrationsPanel model={model} />;
  return <GeneralSettingsPanel model={model} />;
}

function GeneralSettingsPanel({ model }: { model: SystemPageModel }) {
  return (
    <div>
      <SectionHeader
        title={model.t("settings.system_settings", "System Settings")}
        description={model.t(
          "settings.system_settings_description",
          "Configure general system parameters",
        )}
      >
        <SaveButton
          label={model.t("settings.save_changes", "Save Changes")}
          loadingLabel={model.t("settings.saving", "Saving...")}
          isLoading={model.isSavingGeneral}
          onClick={model.actions.saveGeneral}
        />
      </SectionHeader>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {GENERAL_SETTING_KEYS.map((key) => (
          <GeneralSettingsField key={key} fieldKey={key} model={model} />
        ))}
      </div>
    </div>
  );
}

function GeneralSettingsField({ fieldKey, model }: { fieldKey: string; model: SystemPageModel }) {
  const inputId = `system-${fieldKey}`;
  return (
    <div>
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-gray-500"
      >
        {formatSettingKey(fieldKey)}
      </label>
      <input
        id={inputId}
        value={model.forms.general[fieldKey] || ""}
        onChange={(event) => model.formActions.setGeneralValue(fieldKey, event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function SecuritySettingsPanel({ model }: { model: SystemPageModel }) {
  return (
    <div>
      <SectionHeader
        title={model.t("settings.security_settings", "Security Settings")}
        description={model.t(
          "settings.security_settings_description",
          "Configure the subset of auth and session rules that are currently enforced platform-wide",
        )}
      >
        <SaveButton
          label={model.t("common.save", "Save")}
          loadingLabel={model.t("settings.saving", "Saving...")}
          isLoading={model.isSavingSecurity}
          onClick={model.actions.saveSecurity}
        />
      </SectionHeader>
      <div className="space-y-5">
        <SecurityNumberFields model={model} />
        <SecurityBooleanFields model={model} />
      </div>
    </div>
  );
}

function SecurityNumberFields({ model }: { model: SystemPageModel }) {
  return (
    <>
      {NUMERIC_SECURITY_FIELDS.map((field) => (
        <div
          key={field.key}
          className="flex items-center justify-between rounded-xl bg-gray-50 p-4"
        >
          <label htmlFor={field.key} className="text-sm font-medium text-gray-700">
            {model.t(field.labelKey, field.fallback)}
          </label>
          <input
            id={field.key}
            type="number"
            value={
              model.forms.security[field.key] != null ? String(model.forms.security[field.key]) : ""
            }
            onChange={(event) => model.formActions.setSecurityNumber(field.key, event.target.value)}
            className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-end text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      ))}
    </>
  );
}

function SecurityBooleanFields({ model }: { model: SystemPageModel }) {
  return (
    <>
      {BOOLEAN_SECURITY_FIELDS.map((field) => (
        <div
          key={field.key}
          className="flex items-center justify-between rounded-xl bg-gray-50 p-4"
        >
          <span className="text-sm font-medium text-gray-700">
            {model.t(field.labelKey, field.fallback)}
          </span>
          <button
            type="button"
            onClick={() => model.formActions.toggleSecurityFlag(field.key)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              model.forms.security[field.key] ? "bg-indigo-600" : "bg-gray-300"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                model.forms.security[field.key] ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      ))}
    </>
  );
}

function BackupsPanel({ model }: { model: SystemPageModel }) {
  return (
    <div>
      <SectionHeader
        title={model.t("settings.database_backups", "Database Backups")}
        description={model.t("settings.backups_stored", "{{count}} backups stored", {
          count: model.backups.length,
        })}
      >
        <CreateBackupButton model={model} />
      </SectionHeader>
      <BackupsContent model={model} />
    </div>
  );
}

function BackupsContent({ model }: { model: SystemPageModel }) {
  if (model.isBackupsLoading) return <InlineLoader />;
  if (model.isBackupsError) {
    return (
      <ErrorState
        message={model.t("settings.backups_load_failed", "Failed to load backups.")}
        onRetry={model.actions.retryBackups}
      />
    );
  }
  if (model.backups.length === 0) return <EmptyBackups t={model.t} />;

  return (
    <div className="space-y-3">
      {model.backups.map((backup, index) => (
        <BackupCard key={backup.id} backup={backup} index={index} model={model} />
      ))}
    </div>
  );
}

function CreateBackupButton({ model }: { model: SystemPageModel }) {
  return (
    <button
      type="button"
      onClick={model.actions.createBackup}
      disabled={model.isCreatingBackup}
      className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700 disabled:opacity-50"
    >
      <Database className="h-4 w-4" />
      {model.isCreatingBackup
        ? model.t("settings.creating", "Creating...")
        : model.t("settings.create_backup", "Create Backup")}
    </button>
  );
}

function BackupCard({
  backup,
  index,
  model,
}: {
  backup: BackupRecord;
  index: number;
  model: SystemPageModel;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      className="flex items-center justify-between rounded-xl border border-gray-100/80 p-4 transition-all hover:shadow-md"
    >
      <BackupCardIdentity backup={backup} />
      <BackupCardActions backup={backup} model={model} />
    </motion.div>
  );
}

function BackupCardIdentity({ backup }: { backup: BackupRecord }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <HardDrive className="h-5 w-5" />
      </div>
      <div>
        <div className="text-sm font-medium text-gray-900">{backup.name || backup.id}</div>
        <div className="flex items-center gap-1 text-xs text-gray-400">
          <Clock className="h-3 w-3" />
          {formatDateTime(backup.created_at)}
        </div>
      </div>
    </div>
  );
}

function BackupCardActions({ backup, model }: { backup: BackupRecord; model: SystemPageModel }) {
  return (
    <div className="flex gap-2">
      {backup.file_path ? <DownloadBackupButton backup={backup} model={model} /> : null}
      <button
        type="button"
        onClick={() => model.modalActions.confirmDeleteBackup(backup.id)}
        className="rounded-lg p-2 hover:bg-red-50"
        aria-label={model.t("settings.delete_backup", "Delete backup")}
      >
        <Trash2 className="h-4 w-4 text-red-400" />
      </button>
    </div>
  );
}

function DownloadBackupButton({ backup, model }: { backup: BackupRecord; model: SystemPageModel }) {
  const isDownloading = model.modals.downloadTarget === backup.id;

  return (
    <button
      type="button"
      onClick={() => model.actions.downloadBackup(backup)}
      disabled={isDownloading}
      className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-50"
      aria-label={model.t("settings.download_backup", "Download backup")}
    >
      {isDownloading ? (
        <Loader2 className="h-4 w-4 animate-spin text-gray-500" />
      ) : (
        <Download className="h-4 w-4 text-gray-500" />
      )}
    </button>
  );
}

function IntegrationsPanel({ model }: { model: SystemPageModel }) {
  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-gray-900">
        {model.t("settings.integrations", "Integrations")}
      </h2>
      <p className="mb-6 text-sm text-gray-500">
        {model.t("settings.integrations_description", "Connected services and third-party tools")}
      </p>
      <IntegrationsContent model={model} />
    </div>
  );
}

function IntegrationsContent({ model }: { model: SystemPageModel }) {
  if (model.isIntegrationsLoading) return <InlineLoader />;
  if (model.isIntegrationsError) {
    return (
      <ErrorState
        message={model.t("settings.integrations_load_failed", "Failed to load integration status.")}
        onRetry={model.actions.retryIntegrations}
      />
    );
  }
  if (model.integrations.length === 0) return <EmptyIntegrations t={model.t} />;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {model.integrations.map((integration, index) => (
        <IntegrationCard
          key={integration.name}
          integration={integration}
          index={index}
          t={model.t}
        />
      ))}
    </div>
  );
}

function IntegrationCard({
  integration,
  index,
  t,
}: {
  integration: IntegrationStatus;
  index: number;
  t: Translate;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="rounded-xl border border-gray-100/80 p-5 transition-all hover:shadow-md"
    >
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
          <RefreshCw className="h-5 w-5" />
        </div>
        <h3 className="flex-1 text-sm font-semibold text-gray-900">{integration.name}</h3>
        <IntegrationStatusBadge connected={integration.connected} t={t} />
      </div>
      <p className="text-xs text-gray-500">{integration.lastSync}</p>
    </motion.div>
  );
}

function IntegrationStatusBadge({ connected, t }: { connected: boolean; t: Translate }) {
  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
        connected
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-gray-200 bg-gray-100 text-gray-500"
      }`}
    >
      {connected
        ? t("settings.connected", "Connected")
        : t("settings.disconnected", "Disconnected")}
    </span>
  );
}

function SectionHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <div>
        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
        <p className="mt-0.5 text-sm text-gray-500">{description}</p>
      </div>
      {children}
    </div>
  );
}

function SaveButton({
  label,
  loadingLabel,
  isLoading,
  onClick,
}: {
  label: string;
  loadingLabel: string;
  isLoading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLoading}
      className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700 disabled:opacity-50"
    >
      <Save className="h-4 w-4" />
      {isLoading ? loadingLabel : label}
    </button>
  );
}

function InlineLoader() {
  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
    </div>
  );
}

function EmptyBackups({ t }: { t: Translate }) {
  return (
    <EmptyState
      icon={<Database className="mx-auto mb-3 h-10 w-10 text-gray-200" />}
      message={t("settings.no_backups", "No backups yet. Create one to get started.")}
    />
  );
}

function EmptyIntegrations({ t }: { t: Translate }) {
  return (
    <EmptyState
      icon={<RefreshCw className="mx-auto mb-3 h-10 w-10 text-gray-200" />}
      message={t("settings.no_integrations", "No integrations configured yet.")}
    />
  );
}

function EmptyState({ icon, message }: { icon: ReactNode; message: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-gray-100 py-16 text-center">
      {icon}
      <p className="text-sm text-gray-400">{message}</p>
    </div>
  );
}

function DeleteBackupConfirm({ model }: { model: SystemPageModel }) {
  return (
    <ConfirmModal
      isOpen={Boolean(model.modals.deleteTarget)}
      title={model.t("settings.delete_backup", "Delete Backup")}
      message={model.t(
        "settings.delete_backup_confirm",
        "This will permanently remove this backup. Are you sure?",
      )}
      loading={model.isDeletingBackup}
      onConfirm={model.actions.deleteBackup}
      onCancel={() => {
        if (!model.isDeletingBackup) {
          model.modalActions.cancelDeleteBackup();
        }
      }}
    />
  );
}

function toastBackupPromise(promise: Promise<BackupRecord>, t: Translate) {
  toast.promise(promise, {
    loading: t("settings.backing_up", "Creating backup..."),
    success: t("settings.backup_success", "Backup created"),
    error: t("settings.backup_failed", "Failed to create backup"),
  });
}

function toastDownloadPromise(promise: Promise<unknown>, t: Translate) {
  toast.promise(promise, {
    loading: t("settings.downloading_backup", "Downloading backup..."),
    success: t("settings.backup_downloaded", "Backup downloaded"),
    error: t("settings.backup_download_failed", "Failed to download backup"),
  });
}

function formatSettingKey(key: string) {
  return key.replace(/_/g, " ");
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}
