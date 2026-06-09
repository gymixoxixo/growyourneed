import { Activity, Clock, Loader2, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { type AuditLog, useRecentLogs } from "../../../../hooks/admin-school/useActivityLogs";

function useRecentSummaryItems(logs: AuditLog[]) {
  const { t } = useTranslation();

  return useMemo(() => {
    const eventTypeCount = new Set(logs.map((log) => log.action)).size;
    return [
      {
        key: "events",
        label: t("logs.recent_events", "Recent Events"),
        value: logs.length,
        icon: Zap,
        iconClassName: "text-amber-600",
        iconContainerClassName: "bg-amber-50",
        surfaceClassName: "ring-amber-100",
      },
      {
        key: "types",
        label: t("logs.event_types", "Event Types"),
        value: eventTypeCount,
        icon: Clock,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
    ];
  }, [logs, t]);
}

function RecentPanelHeader() {
  const { t } = useTranslation();

  return (
    <div className="mb-2 flex shrink-0 items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 shadow-sm">
        <Zap className="h-5 w-5 text-white" />
      </div>
      <div>
        <h1 className="text-lg font-black text-gray-900">
          {t("logs.recent_activity", "Recent Activity")}
        </h1>
        <p className="text-xs text-gray-400">
          {t("logs.last_ten_events", "Last 10 school activity events")}
        </p>
      </div>
    </div>
  );
}

function RecentLoading() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className="flex justify-center py-20"
      aria-label={t("common.loading", "Loading")}
    >
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" aria-hidden="true" />
    </div>
  );
}

function RecentEmpty() {
  const { t } = useTranslation();

  return (
    <div className="py-20 text-center text-gray-500">
      <Activity className="mx-auto mb-4 h-12 w-12 opacity-20" />
      <p className="font-medium">{t("logs.no_recent_logs", "No recent activity found.")}</p>
    </div>
  );
}

function RecentLogCard({ log }: { log: AuditLog }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-e-xl border-s-4 border-indigo-500 bg-indigo-50/30 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <Activity className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
          <div className="min-w-0">
            <h4 className="truncate font-bold text-gray-900">
              {log.action}
              {log.entity_type ? `: ${log.entity_type}` : ""}
            </h4>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-gray-500">
              {new Date(log.created_at).toLocaleString()}
            </p>
            {log.details ? <p className="mt-2 text-sm text-gray-600">{log.details}</p> : null}
          </div>
        </div>
        <div className="shrink-0 font-mono text-[10px] text-indigo-400">
          {t("logs.short_id", "ID")}: {log.id.slice(0, 8)}
        </div>
      </div>
    </div>
  );
}

function RecentLogList({ logs }: { logs: AuditLog[] }) {
  return (
    <div className="space-y-4">
      {logs.map((log) => (
        <RecentLogCard key={log.id} log={log} />
      ))}
    </div>
  );
}

function RecentPanelContent({ isLoading, logs }: { isLoading: boolean; logs: AuditLog[] }) {
  if (isLoading) return <RecentLoading />;
  if (logs.length === 0) return <RecentEmpty />;
  return <RecentLogList logs={logs} />;
}

function RecentPanel({ isLoading, logs }: { isLoading: boolean; logs: AuditLog[] }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <RecentPanelHeader />
      <div className="flex-1 overflow-y-auto">
        <RecentPanelContent isLoading={isLoading} logs={logs} />
      </div>
    </div>
  );
}

export default function Recent() {
  const { t } = useTranslation();
  const { data: logs = [], isLoading, isError, refetch } = useRecentLogs({ limit: 10 });
  const summaryItems = useRecentSummaryItems(logs);
  const retryLogs = () => {
    refetch();
  };

  if (isError) {
    return (
      <ErrorState
        message={t("logs.load_recent_failed", "Failed to load recent activity.")}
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
      <RecentPanel isLoading={isLoading} logs={logs} />
    </motion.div>
  );
}
