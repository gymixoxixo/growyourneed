import { isAxiosError } from "axios";
import { Calendar, Crosshair, Edit2, Flag, Loader2, Plus, Target, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminObjective,
  type AdminObjectiveCreatePayload,
  type AdminObjectiveStatus,
  adminObjectiveStatuses,
} from "../../../../../shared/admin-strategic-goals";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateObjective,
  useDeleteObjective,
  useObjectives,
  useUpdateObjective,
} from "../../../../hooks/admin-school/useObjectives";

type ObjectiveStatusFilter = "" | AdminObjectiveStatus;

const STATUS_OPTIONS: AdminObjectiveStatus[] = [...adminObjectiveStatuses];
const STATUS_STYLE: Record<string, string> = {
  active: "bg-indigo-50 text-indigo-600",
  completed: "bg-emerald-50 text-emerald-600",
  cancelled: "bg-gray-100 text-gray-500",
  "on-hold": "bg-amber-50 text-amber-600",
};

interface ApiErrorResponse {
  message?: string;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function statusLabel(status: AdminObjectiveStatus) {
  return status.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Objectives() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<ObjectiveStatusFilter>("");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminObjective | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formStatus, setFormStatus] = useState<AdminObjectiveStatus>("active");
  const [formProgress, setFormProgress] = useState(0);

  const firstInputRef = useRef<HTMLInputElement>(null);

  const listFilters = useMemo(
    () => (statusFilter ? { status: statusFilter } : undefined),
    [statusFilter],
  );
  const {
    data: objectives,
    isLoading: objectivesLoading,
    isError: objectivesError,
    refetch: refetchObjectives,
  } = useObjectives(listFilters);
  const {
    data: allObjectives,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchAllObjectives,
  } = useObjectives();
  const createObjective = useCreateObjective();
  const updateObjective = useUpdateObjective();
  const deleteObjective = useDeleteObjective();
  const isPending = createObjective.isPending || updateObjective.isPending;

  const closeModal = (force = false) => {
    if (!force && isPending) return;
    setShowModal(false);
  };

  const openCreate = () => {
    setEditTarget(null);
    setFormTitle("");
    setFormDesc("");
    setFormDate("");
    setFormStatus("active");
    setFormProgress(0);
    setShowModal(true);
  };
  const openEdit = (obj: AdminObjective) => {
    setEditTarget(obj);
    setFormTitle(obj.title);
    setFormDesc(obj.description || "");
    setFormDate(obj.target_date || "");
    setFormStatus(obj.status || "active");
    setFormProgress(obj.progress ?? 0);
    setShowModal(true);
  };

  useEffect(() => {
    if (showModal) {
      firstInputRef.current?.focus();
    }
  }, [showModal]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error(t("strategic.title_required", "Title is required"));
      return;
    }
    const payload: AdminObjectiveCreatePayload = {
      title: formTitle.trim(),
      description: formDesc.trim() || undefined,
      target_date: formDate || undefined,
      status: formStatus,
      progress: formProgress,
    };
    if (editTarget) {
      updateObjective.mutate(
        { id: editTarget.id, ...payload },
        {
          onSuccess: () => {
            closeModal(true);
            toast.success(t("strategic.objective_updated", "Objective updated"));
          },
          onError: (error: Error) =>
            toast.error(
              getErrorMessage(
                error,
                t("strategic.objective_update_failed", "Failed to update objective"),
              ),
            ),
        },
      );
    } else {
      createObjective.mutate(payload, {
        onSuccess: () => {
          closeModal(true);
          toast.success(t("strategic.objective_created", "Objective created"));
        },
        onError: (error: Error) =>
          toast.error(
            getErrorMessage(
              error,
              t("strategic.objective_create_failed", "Failed to create objective"),
            ),
          ),
      });
    }
  };

  const objStats = useMemo(() => {
    const all = allObjectives ?? [];
    return {
      total: all.length,
      active: all.filter((o) => o.status === "active").length,
      completed: all.filter((o) => o.status === "completed").length,
      avgProgress: all.length
        ? Math.round(all.reduce((s, o) => s + (o.progress ?? 0), 0) / all.length)
        : 0,
    };
  }, [allObjectives]);

  const isLoading = objectivesLoading || statsLoading;
  const isError = objectivesError || statsError;

  const retryObjectives = () => {
    Promise.all([refetchObjectives(), refetchAllObjectives()]).catch((error: unknown) => {
      toast.error(
        getErrorMessage(
          error,
          t("strategic.objectives_load_failed", "Failed to load strategic objectives."),
        ),
      );
    });
  };

  const summaryItems = [
    {
      key: "total",
      label: t("strategic.total_objectives", "Total Objectives"),
      value: objStats.total,
      icon: Target,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
    },
    {
      key: "active",
      label: t("strategic.active", "Active"),
      value: objStats.active,
      icon: Crosshair,
      surfaceClassName: "border-blue-100/80",
      iconContainerClassName:
        "from-blue-100 via-white to-blue-50 shadow-[0_10px_24px_-18px_rgba(59,130,246,0.5)]",
      iconClassName: "text-blue-600",
    },
    {
      key: "completed",
      label: t("strategic.completed", "Completed"),
      value: objStats.completed,
      icon: Flag,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
    },
    {
      key: "progress",
      label: t("strategic.avg_progress", "Avg Progress"),
      value: `${objStats.avgProgress}%`,
      icon: Target,
      surfaceClassName: "border-purple-100/80",
      iconContainerClassName:
        "from-purple-100 via-white to-purple-50 shadow-[0_10px_24px_-18px_rgba(147,51,234,0.5)]",
      iconClassName: "text-purple-600",
    },
  ];

  if (isError) {
    return (
      <ErrorState
        message={t("strategic.objectives_load_failed", "Failed to load strategic objectives.")}
        onRetry={retryObjectives}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems}
        leading={[
          {
            key: "",
            icon: Target,
            label: t("strategic.all_statuses", "All Statuses"),
          },
          ...STATUS_OPTIONS.map((status) => ({
            key: status,
            icon: status === "completed" ? Flag : status === "active" ? Crosshair : Target,
            label: statusLabel(status),
          })),
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key as ObjectiveStatusFilter)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              statusFilter === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      />

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <Target className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                {t("strategic.objectives_title")}
              </h1>
              <p className="text-xs text-gray-400">{t("strategic.define_track")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> {t("strategic.add_objective", "Add Objective")}
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {objectives?.map((obj: AdminObjective) => (
              <div
                key={obj.id}
                className="p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:shadow-md transition-shadow group"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-lg font-bold text-gray-900 flex-1">{obj.title}</h3>
                  <div className="flex items-center gap-1 shrink-0 ms-2">
                    <span
                      className={`px-2 py-1 text-[10px] font-bold uppercase rounded-md ${STATUS_STYLE[obj.status || "active"] || "bg-gray-50 text-gray-600"}`}
                    >
                      {(obj.status || "active").replace("_", " ")}
                    </span>
                    <button
                      onClick={() => openEdit(obj)}
                      type="button"
                      aria-label={t("common.edit")}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(obj.id)}
                      type="button"
                      aria-label={t("common.delete")}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">{obj.description}</p>

                {/* Progress bar */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>{t("strategic.progress", "Progress")}</span>
                    <span>{obj.progress ?? 0}%</span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                      style={{ width: `${obj.progress ?? 0}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <Calendar className="w-3.5 h-3.5" />
                  {t("strategic.target_date")}:{" "}
                  {obj.target_date
                    ? new Date(obj.target_date).toLocaleDateString()
                    : t("common.not_set", "Not set")}
                </div>
              </div>
            ))}
            {(!objectives || objectives.length === 0) && (
              <div className="col-span-full py-20 text-center text-gray-500 italic border border-dashed rounded-3xl">
                <Target className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p>{t("strategic.no_objectives")}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <button
            type="button"
            aria-label={t("common.close", "Close")}
            onClick={() => closeModal()}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget
                  ? t("strategic.edit_objective", "Edit Objective")
                  : t("strategic.new_objective", "New Objective")}
              </h2>
              <button
                type="button"
                onClick={() => closeModal()}
                disabled={isPending}
                aria-label={t("common.close", "Close")}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="objective-title"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  {t("common.title", "Title")}
                </label>
                <input
                  ref={firstInputRef}
                  id="objective-title"
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={t("strategic.objective_title_placeholder", "Objective title")}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div>
                <label
                  htmlFor="objective-description"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  {t("common.description", "Description")}
                </label>
                <textarea
                  id="objective-description"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={3}
                  placeholder={t(
                    "strategic.objective_description_placeholder",
                    "Describe this objective...",
                  )}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="objective-target-date"
                    className="block text-sm font-medium text-gray-700 mb-1.5"
                  >
                    {t("strategic.target_date", "Target Date")}
                  </label>
                  <input
                    id="objective-target-date"
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label
                    htmlFor="objective-status"
                    className="block text-sm font-medium text-gray-700 mb-1.5"
                  >
                    {t("common.status", "Status")}
                  </label>
                  <select
                    id="objective-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AdminObjectiveStatus)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label
                  htmlFor="objective-progress"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  {t("strategic.progress", "Progress")}: {formProgress}%
                </label>
                <input
                  id="objective-progress"
                  type="range"
                  min={0}
                  max={100}
                  value={formProgress}
                  onChange={(e) => setFormProgress(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => closeModal()}
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="w-4 h-4 animate-spin" />}{" "}
                  {editTarget ? t("common.update", "Update") : t("common.create", "Create")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("strategic.delete_objective_title", "Delete Objective")}
        message={t(
          "strategic.delete_objective_message",
          "Are you sure you want to delete this objective? This action cannot be undone.",
        )}
        confirmLabel={t("common.delete")}
        variant="danger"
        loading={deleteObjective.isPending}
        onConfirm={() => {
          if (deleteTarget)
            deleteObjective.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("strategic.objective_deleted", "Objective deleted"));
              },
              onError: (error: Error) =>
                toast.error(
                  getErrorMessage(
                    error,
                    t("strategic.objective_delete_failed", "Failed to delete objective"),
                  ),
                ),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
