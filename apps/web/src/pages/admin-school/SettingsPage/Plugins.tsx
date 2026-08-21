import { Loader2, Power, Puzzle } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { PluginListItem } from "../../../../shared/plugins";
import ErrorState from "../../../components/ErrorState";
import { useAdminPlugins, useToggleAdminPlugin } from "../../../hooks/admin-school/usePlugins";

interface PluginCardProps {
  plugin: PluginListItem;
  isToggling: boolean;
  onToggle: (id: string, active: boolean) => void;
}

function PluginStatusBadge(): React.ReactElement {
  const { t } = useTranslation();
  return (
    <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-md font-medium border border-emerald-100 flex items-center gap-1">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
      {t("settings.plugins_running")}
    </span>
  );
}

function PluginsHeader(): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="mb-8">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Puzzle className="w-5 h-5 text-indigo-500" />
        {t("settings.plugins_title")}
      </h2>
      <p className="text-gray-500 text-sm mt-1">{t("settings.plugins_sub")}</p>
    </div>
  );
}

function PluginCard({ plugin, isToggling, onToggle }: PluginCardProps): React.ReactElement {
  const { t } = useTranslation();
  const actionLabel = plugin.active ? t("settings.plugins_stop") : t("settings.plugins_start");

  return (
    <div className="bg-white border text-start border-gray-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-sm hover:border-gray-300 transition-colors">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h3 className="font-semibold text-gray-900">{plugin.name}</h3>
          <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md font-medium border border-gray-200">
            v{plugin.version}
          </span>
          {plugin.active && <PluginStatusBadge />}
        </div>
        <p className="text-sm text-gray-500 mb-2 max-w-2xl">{plugin.description}</p>
        <div className="text-xs text-gray-400">
          {t("settings.plugins_author")}{" "}
          <span className="font-medium text-gray-600">{plugin.author}</span> -{" "}
          {t("settings.plugins_id")}{" "}
          <code className="bg-gray-100 px-1 py-0.5 rounded text-gray-600">{plugin.id}</code>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onToggle(plugin.id, !plugin.active)}
        disabled={isToggling}
        aria-pressed={plugin.active}
        aria-label={`${actionLabel}: ${plugin.name}`}
        title={actionLabel}
        className={`p-2 rounded-xl transition-all disabled:opacity-50 flex items-center gap-2 ${
          plugin.active
            ? "text-red-600 bg-red-50 hover:bg-red-100"
            : "text-emerald-600 bg-emerald-50 hover:bg-emerald-100"
        }`}
      >
        {isToggling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Power className="w-4 h-4" />}
        <span className="text-sm font-medium pe-1">{actionLabel}</span>
      </button>
    </div>
  );
}

function PluginsEmptyState(): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl">
      <Puzzle className="w-8 h-8 text-gray-300 mx-auto mb-3" />
      <h3 className="text-gray-900 font-medium mb-1">{t("settings.plugins_empty_title")}</h3>
      <p className="text-gray-500 text-sm">{t("settings.plugins_empty_desc")}</p>
    </div>
  );
}

export default function Plugins(): React.ReactElement {
  const { t } = useTranslation();
  const { data: plugins = [], isLoading, isError, refetch } = useAdminPlugins();
  const toggleMutation = useToggleAdminPlugin();
  const togglingPluginId = toggleMutation.isPending ? toggleMutation.variables?.id : null;

  const handleToggle = (id: string, active: boolean) => {
    toggleMutation.mutate(
      { id, active },
      {
        onSuccess: () => {
          toast.success(t("settings.plugins_updated"));
        },
        onError: () => {
          toast.error(t("settings.plugins_update_failed"));
        },
      },
    );
  };

  const retryPlugins = () => {
    refetch().catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : t("settings.plugins_load_failed"));
    });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={t("settings.plugins_load_failed")} onRetry={retryPlugins} />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-6 max-w-4xl"
    >
      <PluginsHeader />

      <div className="grid gap-4">
        {plugins.map((plugin) => (
          <PluginCard
            key={plugin.id}
            plugin={plugin}
            isToggling={togglingPluginId === plugin.id}
            onToggle={handleToggle}
          />
        ))}

        {plugins.length === 0 && <PluginsEmptyState />}
      </div>
    </motion.div>
  );
}
