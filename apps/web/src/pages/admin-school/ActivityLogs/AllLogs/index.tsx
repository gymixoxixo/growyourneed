import { Clock, Database, List, Shield, User } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type ActivityLogFilters,
  type AuditLog,
  useActivityLogList,
} from "../../../../hooks/admin-school/useActivityLogs";

type ActivityLogTab = "all" | "logins" | "creates";

const tabs = [
  { key: "all", icon: Database, labelKey: "logs.tabs.all", label: "All" },
  { key: "logins", icon: Shield, labelKey: "logs.tabs.logins", label: "Logins" },
  { key: "creates", icon: List, labelKey: "logs.tabs.creates", label: "Creates" },
] as const satisfies ReadonlyArray<{
  key: ActivityLogTab;
  icon: typeof Database;
  labelKey: string;
  label: string;
}>;

function filterForTab(tab: ActivityLogTab): ActivityLogFilters {
  if (tab === "logins") return { action: "LOGIN", limit: 100 };
  if (tab === "creates") return { action: "CREATE", limit: 100 };
  return { limit: 100 };
}

function formatLogTitle(log: AuditLog, fallback: string): string {
  return (
    `${log.action}${log.entity_type ? `: ${log.entity_type}` : ""}${
      log.entity_id ? ` (${log.entity_id})` : ""
    }` || fallback
  );
}

function activityIconClass(action: string): string {
  if (action === "LOGIN") return "bg-blue-50 text-blue-600";
  if (action === "CREATE") return "bg-green-50 text-green-600";
  if (action === "DELETE") return "bg-red-50 text-red-600";
  return "bg-gray-50 text-gray-600";
}

function useActivityLogSummaryItems(logs: AuditLog[], total: number) {
  const { t } = useTranslation();

  return useMemo(() => {
    const actionCount = new Set(logs.map((log) => log.action)).size;
    const userCount = new Set(
      logs.map((log) => log.user_id).filter((userId): userId is string => Boolean(userId)),
    ).size;

    return [
      {
        key: "total",
        label: t("logs.total_logs", "Total Logs"),
        value: total,
        icon: Database,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "actions",
        label: t("logs.action_types", "Action Types"),
        value: actionCount,
        icon: Shield,
        iconClassName: "text-emerald-600",
        iconContainerClassName: "bg-emerald-50",
        surfaceClassName: "ring-emerald-100",
      },
      {
        key: "users",
        label: t("logs.users", "Users"),
        value: userCount,
        icon: Clock,
        iconClassName: "text-violet-600",
        iconContainerClassName: "bg-violet-100",
        surfaceClassName: "ring-violet-100",
      },
    ];
  }, [logs, t, total]);
}

interface ActivityLogTabsProps {
  activeTab: ActivityLogTab;
  onChange: (tab: ActivityLogTab) => void;
}

function ActivityLogTabs({ activeTab, onChange }: ActivityLogTabsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
            activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
          }`}
        >
          <tab.icon className="h-4 w-4" />
          {t(tab.labelKey, tab.label)}
        </button>
      ))}
    </div>
  );
}

function ActivityLogLoading() {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-center py-20">
      <div
        role="status"
        className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

function ActivityLogEmpty() {
  const { t } = useTranslation();

  return (
    <div className="py-20 text-center text-gray-500">
      <Database className="mx-auto mb-4 h-12 w-12 opacity-20" />
      <p className="font-medium">{t("logs.no_logs", "No activity logs found.")}</p>
    </div>
  );
}

interface ActivityLogCardProps {
  log: AuditLog;
}

function ActivityLogCard({ log }: ActivityLogCardProps) {
  const { t } = useTranslation();
  const isLogin = log.action === "LOGIN";

  return (
    <div className="rounded-xl border border-gray-100 p-4 transition-colors hover:bg-gray-50">
      <div className="flex items-start gap-4">
        <div className={`rounded-lg p-2 ${activityIconClass(log.action)}`}>
          {isLogin ? <Shield className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-900">
              {formatLogTitle(log, t("logs.activity_event", "Activity event"))}
            </p>
            <span className="text-xs text-gray-400">
              {new Date(log.created_at).toLocaleString()}
            </span>
          </div>
          {log.details ? <p className="mb-2 text-sm text-gray-500">{log.details}</p> : null}
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-gray-400" />
              {log.user_name || log.user_id || t("logs.system_user", "System")}
            </span>
            {log.ip_address ? (
              <span>
                {t("logs.ip_address", "IP")}: {log.ip_address}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActivityLogList({ logs }: { logs: AuditLog[] }) {
  return (
    <div className="space-y-4">
      {logs.map((log) => (
        <ActivityLogCard key={log.id} log={log} />
      ))}
    </div>
  );
}

interface ActivityLogContentProps {
  isLoading: boolean;
  logs: AuditLog[];
}

function ActivityLogContent({ isLoading, logs }: ActivityLogContentProps) {
  if (isLoading) return <ActivityLogLoading />;
  if (logs.length === 0) return <ActivityLogEmpty />;
  return <ActivityLogList logs={logs} />;
}

function ActivityLogPanel({ isLoading, logs }: ActivityLogContentProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <h1 className="mb-2 shrink-0 text-2xl font-black text-gray-900 md:text-3xl">
        {t("logs.audit_logs", "Audit Logs")}
      </h1>
      <p className="mb-6 shrink-0 text-sm text-gray-500 md:text-base">
        {t("logs.view_complete", "Review school-scoped administrative activity.")}
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ActivityLogContent isLoading={isLoading} logs={logs} />
      </div>
    </div>
  );
}

export default function AllLogs() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ActivityLogTab>("all");
  const filters = useMemo(() => filterForTab(activeTab), [activeTab]);
  const { data: response, isLoading, isError, refetch } = useActivityLogList(filters);
  const logs = response?.data ?? [];
  const summaryItems = useActivityLogSummaryItems(logs, response?.pagination.total ?? logs.length);
  const retryLogs = () => {
    refetch();
  };

  if (isError) {
    return (
      <ErrorState
        message={t("logs.load_failed", "Failed to load activity logs.")}
        onRetry={retryLogs}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={summaryItems} />
      <ActivityLogTabs activeTab={activeTab} onChange={setActiveTab} />
      <ActivityLogPanel isLoading={isLoading} logs={logs} />
    </motion.div>
  );
}
