import { Filter as FilterIcon, Loader2, Search, Sliders } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useActivityLogs } from "../../../../hooks/admin-school/useActivityLogs";
import type { AuditLog } from "../../../../types";

const tabs = [
  { key: "Search", icon: Search, label: "Search" },
  { key: "Advanced", icon: Sliders, label: "Advanced" },
] as const;

export default function Filter() {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("Search");
  const [actionFilter, setActionFilter] = useState("all");
  const { data: allLogs, isLoading, isError } = useActivityLogs();

  const logs = useMemo(() => {
    if (!allLogs) return [];
    let filtered = allLogs;
    if (actionFilter !== "all") {
      filtered = filtered.filter((l: AuditLog) => l.action === actionFilter);
    }
    if (!searchTerm) return filtered;
    return filtered.filter(
      (l: AuditLog) =>
        (l.action || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (l.entity_type || "").toLowerCase().includes(searchTerm.toLowerCase()),
    );
  }, [allLogs, searchTerm, actionFilter]);

  const filterStats = useMemo(
    () => ({
      total: allLogs?.length ?? 0,
      matching: logs.length,
      actions: new Set((allLogs ?? []).map((l: AuditLog) => l.action)).size,
    }),
    [allLogs, logs],
  );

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
              <p className="text-2xl font-semibold mt-1">{filterStats.total}</p>
            </div>
            <FilterIcon className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Matching
              </p>
              <p className="text-2xl font-semibold mt-1">
                {filterStats.matching}
              </p>
            </div>
            <Search className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-violet-500 to-purple-700 p-5 text-white shadow-lg shadow-violet-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Action Types
              </p>
              <p className="text-2xl font-semibold mt-1">
                {filterStats.actions}
              </p>
            </div>
            <Sliders className="w-8 h-8 text-white/40" />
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
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <FilterIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {activeTab === "Search" ? "Log Explorer" : "Advanced Filters"}
            </h1>
            <p className="text-xs text-gray-400">Search & filter system logs</p>
          </div>
        </div>

        {activeTab === "Search" ? (
          <div className="relative mb-8 shrink-0">
            <Search className="absolute inset-s-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by action or entity type (e.g. LOGIN, USER)..."
              className="w-full ps-12 pe-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        ) : (
          <div className="flex flex-wrap gap-4 mb-8 shrink-0">
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
            >
              <option value="all">All Actions</option>
              {[
                ...new Set<string>(
                  (allLogs || []).map((l: AuditLog) => l.action),
                ),
              ]
                .sort()
                .map((action: string) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
            </select>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Refine by entity type..."
              className="flex-1 min-w-50 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
            />
            {(actionFilter !== "all" || searchTerm) && (
              <button
                onClick={() => {
                  setActionFilter("all");
                  setSearchTerm("");
                }}
                className="px-4 py-2.5 bg-red-50 text-red-600 rounded-xl text-sm font-medium hover:bg-red-100 transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : (
            <div className="space-y-3">
              {logs?.map((log: AuditLog) => (
                <div
                  key={log.id}
                  className="p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors flex justify-between items-center"
                >
                  <div>
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[10px] font-bold uppercase me-3">
                      {log.action}
                    </span>
                    <span className="text-sm font-medium text-gray-800">
                      {log.entity_type}
                    </span>
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(log.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
              {logs?.length === 0 && (
                <div className="text-center py-10 text-gray-400 italic">
                  {t("logs.no_match_search")}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
