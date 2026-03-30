import { Archive, Clock, Database, List, Shield, User } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useActivityLogs } from "../../../../hooks/admin-school/useActivityLogs";
import type { AuditLog } from "../../../../types";

const tabs = [
  { key: "System", icon: Database, label: "System" },
  { key: "Audit", icon: List, label: "Audit" },
  { key: "Archived", icon: Archive, label: "Archived" },
] as const;

export default function AllLogs() {
  const { t } = useTranslation();
  const { data: logs, isLoading, isError } = useActivityLogs();
  const [activeTab, setActiveTab] = useState("System");

  const logStats = useMemo(() => {
    const all = logs ?? [];
    return {
      total: all.length,
      logins: all.filter((l: AuditLog) => l.action === "LOGIN").length,
      creates: all.filter((l: AuditLog) => l.action === "CREATE").length,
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Total Logs
              </p>
              <p className="text-2xl font-semibold mt-1">{logStats.total}</p>
            </div>
            <Database className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Logins
              </p>
              <p className="text-2xl font-semibold mt-1">{logStats.logins}</p>
            </div>
            <Shield className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-violet-500 to-purple-700 p-5 text-white shadow-lg shadow-violet-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Creates
              </p>
              <p className="text-2xl font-semibold mt-1">{logStats.creates}</p>
            </div>
            <Clock className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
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
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0">
        <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 shrink-0">
          {activeTab === "Audit"
            ? t("logs.audit_logs")
            : activeTab === "Archived"
              ? "Archived Logs"
              : t("logs.audit_logs")}
        </h1>
        <p className="text-gray-500 mb-6 text-sm md:text-base shrink-0">
          {t("logs.view_complete")}
        </p>

        <div className="flex-1 overflow-y-auto min-h-0">
          {activeTab === "Archived" ? (
            <div className="text-center py-20 text-gray-400">
              <Archive className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="font-medium mb-1">No archived logs</p>
              <p className="text-sm">
                Logs will appear here once archival policies are configured.
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {(activeTab === "Audit"
                ? logs?.filter((l: AuditLog) => l.action !== "LOGIN")
                : logs
              )?.map((log: AuditLog) => (
                <div
                  key={log.id}
                  className="p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-2 rounded-lg ${
                        log.action === "LOGIN"
                          ? "bg-blue-50 text-blue-600"
                          : log.action === "CREATE"
                            ? "bg-green-50 text-green-600"
                            : log.action === "DELETE"
                              ? "bg-red-50 text-red-600"
                              : "bg-gray-50 text-gray-600"
                      }`}
                    >
                      {log.action === "LOGIN" ? (
                        <Shield className="w-5 h-5" />
                      ) : (
                        <Clock className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-semibold text-gray-900">
                          {log.action}: {log.entity_type}
                        </p>
                        <span className="text-xs text-gray-400">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mb-2">
                        {t("logs.performed_on")}: {log.entity_id}
                      </p>
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-gray-400" />
                        <span className="text-xs text-gray-600">
                          {t("logs.user_id")}: {log.user_id}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {(!logs || logs.length === 0) && (
                <div className="text-center py-20 text-gray-500">
                  <Archive className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>{t("logs.no_logs")}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
