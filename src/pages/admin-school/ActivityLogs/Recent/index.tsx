import { Activity, Clock, Loader2, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import ErrorState from "../../../../components/ErrorState";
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
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 to-orange-600 p-5 text-white shadow-lg shadow-amber-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Recent Events
              </p>
              <p className="text-2xl font-semibold mt-1">{recentStats.total}</p>
            </div>
            <Zap className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-violet-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Event Types
              </p>
              <p className="text-2xl font-semibold mt-1">{recentStats.types}</p>
            </div>
            <Clock className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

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
