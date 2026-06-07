import { Loader2, Puzzle, ToggleLeft, ToggleRight } from "lucide-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import {
  type ModuleConfig,
  useModuleConfig,
  useUpdateModuleConfig,
} from "../../../../hooks/admin-school/useModuleConfig";
import {
  moduleCategoryOrder,
  type ModuleCategory,
  type PlatformModuleKey,
} from "../../../../../shared/modules";

interface ModuleRowProps {
  module: ModuleConfig;
  onToggle: (key: PlatformModuleKey, enabled: boolean) => void;
  isMutating: boolean;
}

function createEmptyModuleGroups(): Record<ModuleCategory, ModuleConfig[]> {
  return {
    Core: [],
    Academic: [],
    Operations: [],
    Communication: [],
    AI: [],
    Management: [],
    Analytics: [],
    Platform: [],
  };
}

function ModuleRow({
  module,
  onToggle,
  isMutating,
}: ModuleRowProps): ReactElement {
  const { t } = useTranslation();
  const actionLabel = module.is_enabled
    ? t("settings.disable_module", "Disable module")
    : t("settings.enable_module", "Enable module");

  return (
    <div className="flex items-center gap-4 py-3 px-4 rounded-xl hover:bg-gray-50 transition-colors group">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">
          {module.label}
        </p>
        <p className="text-xs text-gray-500 truncate mt-0.5">
          {module.description}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`text-[10px] font-bold uppercase tracking-wider ${
            module.is_enabled ? "text-emerald-600" : "text-gray-400"
          }`}
        >
          {module.is_enabled
            ? t("common.enabled", "Enabled")
            : t("common.disabled", "Disabled")}
        </span>
        {isMutating ? (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
        ) : (
          <button
            type="button"
            onClick={() => onToggle(module.key, !module.is_enabled)}
            title={actionLabel}
            aria-label={`${actionLabel}: ${module.label}`}
            className="text-gray-400 hover:text-indigo-600 transition-colors"
          >
            {module.is_enabled ? (
              <ToggleRight className="w-7 h-7 text-indigo-600" />
            ) : (
              <ToggleLeft className="w-7 h-7" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function Modules() {
  const { t } = useTranslation();
  const { data: modules, isLoading, isError, refetch } = useModuleConfig();
  const updateMutation = useUpdateModuleConfig();

  function handleToggle(key: PlatformModuleKey, enabled: boolean) {
    updateMutation.mutate({ key, payload: { is_enabled: enabled } });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t("settings.modules_load_failed", "Failed to load modules.")}
        onRetry={() => void refetch()}
      />
    );
  }

  const grouped = createEmptyModuleGroups();
  for (const module of modules ?? []) {
    grouped[module.category].push(module);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Puzzle className="w-5 h-5 text-indigo-600" />
          {t("settings.modules", "Modules")}
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {t(
            "settings.modules_sub",
            "Enable or disable system modules for your school",
          )}
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
        <p className="text-xs text-blue-800 font-medium leading-relaxed">
          {t(
            "settings.modules_hint",
            "Disabling a module hides it from the navigation but does not delete any data. You can re-enable it at any time.",
          )}
        </p>
      </div>

      {/* Category sections */}
      {moduleCategoryOrder.map((category) => {
        const items = grouped[category];
        if (!items || items.length === 0) return null;
        return (
          <div
            key={category}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
          >
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                {category}
              </h2>
            </div>
            <div className="divide-y divide-gray-50">
              {items.map((mod) => (
                <ModuleRow
                  key={mod.key}
                  module={mod}
                  onToggle={handleToggle}
                  isMutating={
                    updateMutation.isPending &&
                    updateMutation.variables?.key === mod.key
                  }
                />
              ))}
            </div>
          </div>
        );
      })}

    </div>
  );
}
