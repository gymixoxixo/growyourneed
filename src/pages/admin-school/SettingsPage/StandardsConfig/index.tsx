import { Edit2, Plus, Settings, Star, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreateGradingStandardsConfig,
  useDeleteGradingStandardsConfig,
  useGradingStandardsConfigs,
  useUpdateGradingStandardsConfig,
} from "../../../../hooks/admin-school/useAdminStandardsConfig";

interface GradingStandardsConfig {
  id: string;
  name: string;
  levels_json: string;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export default function StandardsConfig() {
  const { t } = useTranslation();
  const { data: configs = [], isLoading } = useGradingStandardsConfigs();
  const createConfig = useCreateGradingStandardsConfig();
  const updateConfig = useUpdateGradingStandardsConfig();
  const deleteConfig = useDeleteGradingStandardsConfig();

  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<GradingStandardsConfig | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [levelsJson, setLevelsJson] = useState(
    '[{"label":"A","minScore":90},{"label":"B","minScore":80},{"label":"C","minScore":70},{"label":"D","minScore":60},{"label":"F","minScore":0}]',
  );
  const [isDefault, setIsDefault] = useState(false);
  const [jsonError, setJsonError] = useState("");

  const openCreate = () => {
    setEditTarget(null);
    setName("");
    setLevelsJson(
      '[{"label":"A","minScore":90},{"label":"B","minScore":80},{"label":"C","minScore":70},{"label":"D","minScore":60},{"label":"F","minScore":0}]',
    );
    setIsDefault(false);
    setJsonError("");
    setShowModal(true);
  };

  const openEdit = (c: GradingStandardsConfig) => {
    setEditTarget(c);
    setName(c.name);
    setLevelsJson(c.levels_json);
    setIsDefault(c.is_default === 1);
    setJsonError("");
    setShowModal(true);
  };

  const validateJson = (val: string): boolean => {
    try {
      JSON.parse(val);
      setJsonError("");
      return true;
    } catch {
      setJsonError(t("standards_config.invalid_json", "Invalid JSON format"));
      return false;
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error(t("standards_config.fill_required", "Name is required"));
      return;
    }
    if (!validateJson(levelsJson)) return;
    try {
      const levels = JSON.parse(levelsJson);
      if (editTarget) {
        await updateConfig.mutateAsync({
          id: editTarget.id,
          name: name.trim(),
          levels,
          is_default: isDefault,
        });
        toast.success(t("standards_config.updated", "Config updated"));
      } else {
        await createConfig.mutateAsync({
          name: name.trim(),
          levels,
          is_default: isDefault,
        });
        toast.success(t("standards_config.created", "Config created"));
      }
      setShowModal(false);
    } catch {
      toast.error(t("standards_config.save_error", "Could not save config"));
    }
  };

  const handleSetDefault = async (c: GradingStandardsConfig) => {
    try {
      await updateConfig.mutateAsync({
        id: c.id,
        name: c.name,
        is_default: true,
      });
      toast.success(t("standards_config.set_default", "Set as default"));
    } catch {
      toast.error(
        t("standards_config.default_error", "Could not set as default"),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteConfig.mutateAsync(deleteTarget);
      toast.success(t("standards_config.deleted", "Config deleted"));
    } catch {
      toast.error(
        t("standards_config.delete_error", "Could not delete config"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const parseLevels = (
    json: string,
  ): Array<{ label: string; minScore: number }> => {
    try {
      return JSON.parse(json) as Array<{ label: string; minScore: number }>;
    } catch {
      return [];
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("standards_config.title", "Grading Standards Configuration")}
          </h2>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("standards_config.new_config", "New Config")}
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (configs as GradingStandardsConfig[]).length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <Settings className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t(
              "standards_config.no_configs",
              "No grading standards configured",
            )}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {(configs as GradingStandardsConfig[]).map((c) => {
            const levels = parseLevels(c.levels_json);
            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-gray-800">{c.name}</p>
                    {c.is_default === 1 && (
                      <span className="flex items-center gap-1 text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-medium">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {t("standards_config.default", "Default")}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {c.is_default !== 1 && (
                      <button
                        onClick={() => handleSetDefault(c)}
                        title={t(
                          "standards_config.set_as_default",
                          "Set as default",
                        )}
                        className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-400 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => openEdit(c)}
                      className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(c.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {levels.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {levels.map((lv) => (
                      <div
                        key={lv.label}
                        className="flex items-center gap-1 bg-indigo-50 rounded-xl px-3 py-1"
                      >
                        <span className="font-bold text-indigo-600 text-sm">
                          {lv.label}
                        </span>
                        <span className="text-xs text-gray-500">
                          ≥{lv.minScore}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-400 mt-3">
                  {t("standards_config.created_at", "Created")}{" "}
                  {new Date(c.created_at).toLocaleDateString()}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("standards_config.edit_config", "Edit Config")
                  : t("standards_config.new_config", "New Config")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("standards_config.name", "Name")} *
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  placeholder={t(
                    "standards_config.name_placeholder",
                    "e.g. Standard Letter Grades",
                  )}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("standards_config.levels_json", "Grade Levels (JSON)")} *
                </label>
                <textarea
                  value={levelsJson}
                  onChange={(e) => {
                    setLevelsJson(e.target.value);
                    if (jsonError) validateJson(e.target.value);
                  }}
                  onBlur={() => validateJson(levelsJson)}
                  rows={6}
                  className={`w-full border rounded-xl px-3 py-2 text-sm focus:outline-none resize-none font-mono ${jsonError ? "border-red-400 focus:border-red-400" : "border-gray-200 focus:border-indigo-500"}`}
                />
                {jsonError ? (
                  <p className="text-xs text-red-500 mt-1">{jsonError}</p>
                ) : (
                  <p className="text-xs text-gray-400 mt-1">
                    {t(
                      "standards_config.json_hint",
                      'Array of {label, minScore} objects, e.g. [{"label":"A","minScore":90}]',
                    )}
                  </p>
                )}
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                <span className="text-sm text-gray-700">
                  {t("standards_config.set_as_default", "Set as default")}
                </span>
              </label>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleSave}
                disabled={createConfig.isPending || updateConfig.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("standards_config.confirm_delete", "Delete Config?")}
        message={t(
          "standards_config.confirm_delete_msg",
          "This will permanently remove the grading standard.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
