import { Loader2, Puzzle, ToggleLeft, ToggleRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import {
  type ModuleConfig,
  useModuleConfig,
  useUpdateModuleConfig,
} from "../../../../hooks/admin-school/useModuleConfig";

// Group order for display
const CATEGORY_ORDER = [
  "Core",
  "Academic",
  "Operations",
  "Communication",
  "AI",
  "Management",
  "Analytics",
  "Platform",
] as const;

type Category = (typeof CATEGORY_ORDER)[number];

interface ModuleRowProps {
  module: ModuleConfig;
  onToggle: (key: string, enabled: boolean) => void;
  isMutating: boolean;
}

function ModuleRow({ module, onToggle, isMutating }: ModuleRowProps) {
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
          {module.is_enabled ? "Enabled" : "Disabled"}
        </span>
        {isMutating ? (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
        ) : (
          <button
            onClick={() => onToggle(module.key, !module.is_enabled)}
            title={module.is_enabled ? "Disable module" : "Enable module"}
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
  const { data: modules, isLoading, isError } = useModuleConfig();
  const updateMutation = useUpdateModuleConfig();

  function handleToggle(key: string, enabled: boolean) {
    updateMutation.mutate({ key, payload: { is_enabled: enabled } });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (isError) return <ErrorState />;

  // Group modules by category, preserving CATEGORY_ORDER
  const grouped = CATEGORY_ORDER.reduce<Record<Category, ModuleConfig[]>>(
    (acc, cat) => {
      acc[cat] = (modules ?? []).filter((m) => m.category === cat);
      return acc;
    },
    {} as Record<Category, ModuleConfig[]>,
  );

  // Modules with unknown categories fall into "Other"
  const known = new Set(CATEGORY_ORDER as ReadonlyArray<string>);
  const other = (modules ?? []).filter((m) => !known.has(m.category));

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
          Disabling a module hides it from the navigation but does not delete
          any data. You can re-enable it at any time.
        </p>
      </div>

      {/* Category sections */}
      {CATEGORY_ORDER.map((category) => {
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
                    (updateMutation.variables as { key: string } | undefined)
                      ?.key === mod.key
                  }
                />
              ))}
            </div>
          </div>
        );
      })}

      {/* Catch-all for uncategorised modules */}
      {other.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Other
            </h2>
          </div>
          <div className="divide-y divide-gray-50">
            {other.map((mod) => (
              <ModuleRow
                key={mod.key}
                module={mod}
                onToggle={handleToggle}
                isMutating={
                  updateMutation.isPending &&
                  (updateMutation.variables as { key: string } | undefined)
                    ?.key === mod.key
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
