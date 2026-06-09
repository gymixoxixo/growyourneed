import { Filter as FilterIcon, Loader2, Search, Sliders } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type ActivityLogFilters,
  type AuditLog,
  useActivityLogs,
} from "../../../../hooks/admin-school/useActivityLogs";

type FilterTab = "search" | "advanced";
type Translate = ReturnType<typeof useTranslation>["t"];

interface FilterStats {
  matching: number;
  actions: number;
  activeFilters: number;
}

const tabs = [
  { key: "search", icon: Search, labelKey: "logs.tabs.search", label: "Search" },
  {
    key: "advanced",
    icon: Sliders,
    labelKey: "logs.tabs.advanced",
    label: "Advanced",
  },
] as const satisfies ReadonlyArray<{
  key: FilterTab;
  icon: typeof Search;
  labelKey: string;
  label: string;
}>;

export default function Filter() {
  const model = useActivityLogFilterModel();

  if (model.isError) {
    return (
      <ErrorState
        message={model.t("logs.filter_failed", "Failed to filter activity logs.")}
        onRetry={model.handlers.handleRetry}
      />
    );
  }

  return <FilterView model={model} />;
}

function useActivityLogFilterModel() {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("search");
  const [actionFilter, setActionFilter] = useState("all");

  const requestFilters = useMemo<ActivityLogFilters>(
    () => ({
      limit: 100,
      action: actionFilter === "all" ? undefined : actionFilter,
      search: searchTerm.trim() || undefined,
    }),
    [actionFilter, searchTerm],
  );
  const { data: logs = [], isLoading, isError, refetch } = useActivityLogs(requestFilters);
  const { data: actionCatalog = [] } = useActivityLogs({ limit: 100 });

  const availableActions = useMemo(
    () => [...new Set(actionCatalog.map((log) => log.action))].sort(),
    [actionCatalog],
  );
  const summaryItems = useFilterSummaryItems(t, {
    matching: logs.length,
    actions: availableActions.length,
    activeFilters: Number(actionFilter !== "all") + Number(searchTerm.trim().length > 0),
  });

  const handleRetry = () => {
    refetch();
  };

  const clearFilters = () => {
    setActionFilter("all");
    setSearchTerm("");
  };

  return {
    actionFilter,
    activeTab,
    availableActions,
    handlers: {
      clearFilters,
      handleRetry,
      setActionFilter,
      setActiveTab,
      setSearchTerm,
    },
    isError,
    isLoading,
    logs,
    searchTerm,
    summaryItems,
    t,
  };
}

function FilterView({ model }: { model: ReturnType<typeof useActivityLogFilterModel> }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={model.summaryItems} />
      <FilterTabs activeTab={model.activeTab} onChange={model.handlers.setActiveTab} t={model.t} />
      <FilterPanel
        activeTab={model.activeTab}
        actionFilter={model.actionFilter}
        availableActions={model.availableActions}
        isLoading={model.isLoading}
        logs={model.logs}
        searchTerm={model.searchTerm}
        t={model.t}
        onActionFilterChange={model.handlers.setActionFilter}
        onClearFilters={model.handlers.clearFilters}
        onSearchChange={model.handlers.setSearchTerm}
      />
    </motion.div>
  );
}

function useFilterSummaryItems(t: Translate, stats: FilterStats) {
  return useMemo<SummaryChipItem[]>(
    () => [
      {
        key: "matching",
        label: t("logs.matching", "Matching"),
        value: stats.matching,
        icon: FilterIcon,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "actions",
        label: t("logs.action_types", "Action Types"),
        value: stats.actions,
        icon: Search,
        iconClassName: "text-emerald-600",
        iconContainerClassName: "bg-emerald-50",
        surfaceClassName: "ring-emerald-100",
      },
      {
        key: "active",
        label: t("logs.active_filters", "Active Filters"),
        value: stats.activeFilters,
        icon: Sliders,
        iconClassName: "text-violet-600",
        iconContainerClassName: "bg-violet-50",
        surfaceClassName: "ring-violet-100",
      },
    ],
    [stats.actions, stats.activeFilters, stats.matching, t],
  );
}

function FilterTabs({
  activeTab,
  onChange,
  t,
}: {
  activeTab: FilterTab;
  onChange: (tab: FilterTab) => void;
  t: Translate;
}) {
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

function FilterPanel({
  activeTab,
  actionFilter,
  availableActions,
  isLoading,
  logs,
  searchTerm,
  t,
  onActionFilterChange,
  onClearFilters,
  onSearchChange,
}: {
  activeTab: FilterTab;
  actionFilter: string;
  availableActions: string[];
  isLoading: boolean;
  logs: AuditLog[];
  searchTerm: string;
  t: Translate;
  onActionFilterChange: (value: string) => void;
  onClearFilters: () => void;
  onSearchChange: (value: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <FilterPanelHeader activeTab={activeTab} t={t} />
      <FilterControls
        activeTab={activeTab}
        actionFilter={actionFilter}
        availableActions={availableActions}
        searchTerm={searchTerm}
        t={t}
        onActionFilterChange={onActionFilterChange}
        onClearFilters={onClearFilters}
        onSearchChange={onSearchChange}
      />
      <LogResults isLoading={isLoading} logs={logs} t={t} />
    </div>
  );
}

function FilterPanelHeader({ activeTab, t }: { activeTab: FilterTab; t: Translate }) {
  return (
    <div className="mb-6 flex shrink-0 items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
        <FilterIcon className="h-5 w-5 text-white" />
      </div>
      <div>
        <h1 className="text-lg font-black text-gray-900">
          {activeTab === "search"
            ? t("logs.explorer", "Log Explorer")
            : t("logs.advanced_filters", "Advanced Filters")}
        </h1>
        <p className="text-xs text-gray-400">
          {t("logs.search_filter_description", "Search and filter activity logs")}
        </p>
      </div>
    </div>
  );
}

function FilterControls(props: {
  activeTab: FilterTab;
  actionFilter: string;
  availableActions: string[];
  searchTerm: string;
  t: Translate;
  onActionFilterChange: (value: string) => void;
  onClearFilters: () => void;
  onSearchChange: (value: string) => void;
}) {
  if (props.activeTab === "search") {
    return (
      <SearchControl
        searchTerm={props.searchTerm}
        t={props.t}
        onSearchChange={props.onSearchChange}
      />
    );
  }

  return <AdvancedControls {...props} />;
}

function SearchControl({
  searchTerm,
  t,
  onSearchChange,
}: {
  searchTerm: string;
  t: Translate;
  onSearchChange: (value: string) => void;
}) {
  return (
    <div className="relative mb-8 shrink-0">
      <Search className="absolute inset-s-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        value={searchTerm}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={t("logs.search_placeholder", "Search by action, entity, details, or user...")}
        aria-label={t("logs.search_placeholder", "Search by action, entity, details, or user...")}
        className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-3 pe-4 ps-12 outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AdvancedControls({
  actionFilter,
  availableActions,
  searchTerm,
  t,
  onActionFilterChange,
  onClearFilters,
  onSearchChange,
}: {
  actionFilter: string;
  availableActions: string[];
  searchTerm: string;
  t: Translate;
  onActionFilterChange: (value: string) => void;
  onClearFilters: () => void;
  onSearchChange: (value: string) => void;
}) {
  const hasFilters = actionFilter !== "all" || Boolean(searchTerm.trim());

  return (
    <div className="mb-8 flex shrink-0 flex-wrap gap-4">
      <select
        value={actionFilter}
        onChange={(event) => onActionFilterChange(event.target.value)}
        aria-label={t("logs.action_filter", "Action filter")}
        className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="all">{t("logs.all_actions", "All Actions")}</option>
        {availableActions.map((action) => (
          <option key={action} value={action}>
            {action}
          </option>
        ))}
      </select>
      <input
        type="text"
        value={searchTerm}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={t("logs.refine_placeholder", "Refine by entity, details, or user...")}
        aria-label={t("logs.refine_placeholder", "Refine by entity, details, or user...")}
        className="min-w-[12rem] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
      />
      {hasFilters ? (
        <button
          type="button"
          onClick={onClearFilters}
          className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-100"
        >
          {t("logs.clear_filters", "Clear Filters")}
        </button>
      ) : null}
    </div>
  );
}

function LogResults({
  isLoading,
  logs,
  t,
}: {
  isLoading: boolean;
  logs: AuditLog[];
  t: Translate;
}) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2
          className="h-8 w-8 animate-spin text-indigo-500"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="py-10 text-center text-gray-400">
        {t("logs.no_match_search", "No logs match your filters.")}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="space-y-3">
        {logs.map((log) => (
          <LogCard key={log.id} log={log} t={t} />
        ))}
      </div>
    </div>
  );
}

function LogCard({ log, t }: { log: AuditLog; t: Translate }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 p-4 transition-colors hover:bg-gray-50">
      <div className="min-w-0">
        <span className="me-3 rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-600">
          {log.action}
        </span>
        <span className="text-sm font-medium text-gray-800">
          {log.entity_type || t("logs.no_entity", "No entity")}
        </span>
        {log.details ? <p className="mt-1 truncate text-xs text-gray-500">{log.details}</p> : null}
      </div>
      <span className="shrink-0 text-xs text-gray-400">
        {new Date(log.created_at).toLocaleDateString()}
      </span>
    </div>
  );
}
