import { Activity, Clock, Loader2, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useRecentLogs } from "../../../../hooks/admin-school/useActivityLogs";
import type { AuditLog } from "../../../../types";

export default function Recent() {
  const { data: logs, isLoading, isError } = useRecentLogs();

  const recentStats = useMemo(() => {
    const all = logs ?? [];
    return {
      total: all.length,
      types: new Set(all.map((l: AuditLog) => l.action)).size,
    };
  }, [logs]);
  const summaryItems = [
    {
      key: "events",
      label: "Recent Events",
      value: recentStats.total,
      icon: Zap,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "types",
      label: "Event Types",
      value: recentStats.types,
      icon: Clock,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
  ] as const;

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center gap-3 mb-2 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shadow-sm">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Recent Activity
            </h1>
            <p className="text-xs text-gray-400">Last 10 system events</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : (
            <div className="space-y-4">
              {logs?.map((log: AuditLog) => (
                <div
                  key={log.id}
                  className="p-4 border-s-4 border-indigo-500 bg-indigo-50/30 rounded-e-xl"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-start gap-3">
                      <Activity className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                      <div>
                        <h4 className="font-bold text-gray-900">
                          {log.action}: {log.entity_type}
                        </h4>
                        <p className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-widest">
                          {new Date(log.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-[10px] font-mono text-indigo-400">
                      ID: {log.id.slice(0, 8)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
