import { isAxiosError } from "axios";
import { Calendar, CheckSquare, Edit2, Flag, Loader2, Plus, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminMilestone,
  type AdminMilestoneStatus,
  adminMilestoneStatuses,
} from "../../../../../shared/admin-strategic-goals";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useObjectives } from "../../../../hooks/admin-school/useObjectives";
import {
  useDeleteMilestone,
  useMilestones,
  useUpdateMilestone,
} from "../../../../hooks/admin-school/useStrategic";
import CreateMilestoneModal from "./CreateMilestoneModal";

type MilestoneStatusFilter = "" | AdminMilestoneStatus;

const STATUS_OPTIONS: AdminMilestoneStatus[] = [...adminMilestoneStatuses];
const STATUS_STYLE: Record<AdminMilestoneStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  "in-progress": "bg-blue-100 text-blue-700",
  completed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-gray-100 text-gray-600",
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

function statusLabel(status: AdminMilestoneStatus) {
  return status.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Milestones() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<MilestoneStatusFilter>("");
  const [showModal, setShowModal] = useState(false);
  const listFilters = useMemo(
    () => (statusFilter ? { status: statusFilter } : undefined),
    [statusFilter],
  );
  const {
    data: milestones,
    isLoading: milestonesLoading,
    isError: milestonesError,
    refetch: refetchMilestones,
  } = useMilestones(listFilters);
  const {
    data: allMilestones,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchAllMilestones,
  } = useMilestones();
  const {
    data: objectives,
    isLoading: isObjectivesLoading,
    isError: isObjectivesError,
  } = useObjectives();
  const updateMilestone = useUpdateMilestone();
  const deleteMilestone = useDeleteMilestone();
  const [editTarget, setEditTarget] = useState<AdminMilestone | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const isSavingMilestone = updateMilestone.isPending;

  const closeCreateModal = () => {
    setShowModal(false);
  };

  const closeEditModal = (force = false) => {
    if (!force && isSavingMilestone) return;
    setEditTarget(null);
  };

  const mileStats = useMemo(() => {
    const all = allMilestones ?? [];
    return {
      total: all.length,
      completed: all.filter((m) => m.status === "completed").length,
      pending: all.filter((m) => m.status === "pending").length,
      inProgress: all.filter((m) => m.status === "in-progress").length,
    };
  }, [allMilestones]);
  const summaryItems = [
    {
      key: "total",
      label: t("strategic.total_milestones", "Total Milestones"),
      value: mileStats.total,
      icon: Flag,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
    },
    {
      key: "completed",
      label: t("strategic.completed", "Completed"),
      value: mileStats.completed,
      icon: CheckSquare,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
    },
    {
      key: "inProgress",
      label: t("strategic.in_progress", "In Progress"),
      value: mileStats.inProgress,
      icon: Calendar,
      surfaceClassName: "border-purple-100/80",
      iconContainerClassName:
        "from-purple-100 via-white to-purple-50 shadow-[0_10px_24px_-18px_rgba(147,51,234,0.5)]",
      iconClassName: "text-purple-600",
    },
  ];
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDue, setEditDue] = useState("");
  const [editStatus, setEditStatus] = useState<AdminMilestoneStatus>("pending");
  const [editObjectiveId, setEditObjectiveId] = useState("");
  const firstInputRef = useRef<HTMLInputElement>(null);

  const openEdit = (m: AdminMilestone) => {
    setEditTarget(m);
    setEditTitle(m.title);
    setEditDesc(m.description || "");
    setEditDue(m.due_date || "");
    setEditStatus(m.status);
    setEditObjectiveId(m.objective_id || "");
  };
  useEffect(() => {
    if (editTarget) {
      firstInputRef.current?.focus();
    }
  }, [editTarget]);

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!(editTarget && editTitle.trim())) return;
    updateMilestone.mutate(
      {
        id: editTarget.id,
        title: editTitle.trim(),
        description: editDesc.trim() || undefined,
        due_date: editDue || undefined,
        status: editStatus,
        objective_id: editObjectiveId || null,
      },
      {
        onSuccess: () => {
          closeEditModal(true);
          toast.success(t("strategic.milestone_updated", "Milestone updated"));
        },
        onError: (error: Error) =>
          toast.error(
            getErrorMessage(
              error,
              t("strategic.milestone_update_failed", "Failed to update milestone"),
            ),
          ),
      },
    );
  };

  const isLoading = milestonesLoading || statsLoading;
  const isError = milestonesError || statsError;

  const retryMilestones = () => {
    Promise.all([refetchMilestones(), refetchAllMilestones()]).catch((error: unknown) => {
      toast.error(
        getErrorMessage(
          error,
          t("strategic.milestones_load_failed", "Failed to load strategic milestones."),
        ),
      );
    });
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      );
    }

    return (
      <div className="space-y-4 overflow-y-auto pb-4">
        {(milestones ?? []).map((milestone: AdminMilestone) => (
          <div
            key={milestone.id}
            className="p-6 bg-gray-50 rounded-2xl border border-gray-100 flex items-center justify-between hover:border-indigo-200 transition-colors group"
          >
            <div className="flex items-center gap-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center ${milestone.status === "completed" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}
              >
                <Flag className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">{milestone.title}</h3>
                <p className="text-sm text-gray-500">{milestone.description}</p>
                <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                  <Calendar className="w-3.5 h-3.5" />
                  {t("strategic.due", "Due")}:{" "}
                  {milestone.due_date
                    ? new Date(milestone.due_date).toLocaleDateString()
                    : t("common.not_set", "Not set")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${STATUS_STYLE[milestone.status]}`}
              >
                {statusLabel(milestone.status)}
              </span>
              <button
                type="button"
                onClick={() => openEdit(milestone)}
                aria-label={t("common.edit")}
                className="p-1.5 rounded-lg hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(milestone.id)}
                aria-label={t("common.delete")}
                className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {(milestones ?? []).length === 0 && (
          <div className="py-20 text-center text-gray-400 italic">
            {t("strategic.track_progress")}
          </div>
        )}
      </div>
    );
  };

  if (isError) {
    return (
      <ErrorState
        message={t("strategic.milestones_load_failed", "Failed to load strategic milestones.")}
        onRetry={retryMilestones}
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
            icon: Flag,
            label: t("strategic.all_statuses", "All Statuses"),
          },
          ...STATUS_OPTIONS.map((status) => ({
            key: status,
            icon: status === "completed" ? CheckSquare : Flag,
            label: statusLabel(status),
          })),
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key as MilestoneStatusFilter)}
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
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h1 className="text-2xl md:text-3xl font-black text-gray-900">
            {t("strategic.milestones_title")}
          </h1>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("strategic.new_milestone")}
          </button>
        </div>
        {renderContent()}
      </div>

      <CreateMilestoneModal isOpen={showModal} onClose={closeCreateModal} />

      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <button
            type="button"
            aria-label={t("common.close", "Close")}
            onClick={() => closeEditModal()}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <form
            onSubmit={handleEditSubmit}
            className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-gray-900">
                {t("strategic.edit_milestone", "Edit Milestone")}
              </h2>
              <button
                type="button"
                onClick={() => closeEditModal()}
                disabled={isSavingMilestone}
                aria-label={t("common.close", "Close")}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label
                htmlFor="edit-milestone-title"
                className="block text-xs font-semibold text-gray-600 mb-1"
              >
                {t("common.title", "Title")} *
              </label>
              <input
                ref={firstInputRef}
                id="edit-milestone-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="edit-milestone-description"
                className="block text-xs font-semibold text-gray-600 mb-1"
              >
                {t("common.description", "Description")}
              </label>
              <textarea
                id="edit-milestone-description"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="edit-milestone-due-date"
                className="block text-xs font-semibold text-gray-600 mb-1"
              >
                {t("strategic.due_date", "Due Date")}
              </label>
              <input
                id="edit-milestone-due-date"
                type="date"
                value={editDue}
                onChange={(e) => setEditDue(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="edit-milestone-status"
                className="block text-xs font-semibold text-gray-600 mb-1"
              >
                {t("common.status", "Status")}
              </label>
              <select
                id="edit-milestone-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as AdminMilestoneStatus)}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="edit-milestone-objective"
                className="block text-xs font-semibold text-gray-600 mb-1"
              >
                {t("strategic.objective", "Objective")}
              </label>
              <select
                id="edit-milestone-objective"
                value={editObjectiveId}
                onChange={(e) => setEditObjectiveId(e.target.value)}
                disabled={isObjectivesLoading || isObjectivesError}
                className="w-full border rounded-xl px-3 py-2 text-sm disabled:bg-gray-100 disabled:text-gray-400"
              >
                <option value="">
                  {isObjectivesError
                    ? t("strategic.objectives_unavailable", "Objectives unavailable")
                    : t("strategic.no_linked_objective", "No linked objective")}
                </option>
                {(objectives ?? []).map((objective) => (
                  <option key={objective.id} value={objective.id}>
                    {objective.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => closeEditModal()}
                disabled={isSavingMilestone}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={isSavingMilestone}
                className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50"
              >
                {isSavingMilestone ? t("common.saving", "Saving...") : t("common.save")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("strategic.delete_milestone_title", "Delete Milestone")}
        message={t(
          "strategic.delete_milestone_message",
          "Are you sure you want to delete this milestone? This action cannot be undone.",
        )}
        confirmLabel={t("common.delete")}
        loading={deleteMilestone.isPending}
        onConfirm={() => {
          if (deleteTarget)
            deleteMilestone.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("strategic.milestone_deleted", "Milestone deleted"));
              },
              onError: (error: Error) =>
                toast.error(
                  getErrorMessage(
                    error,
                    t("strategic.milestone_delete_failed", "Failed to delete milestone"),
                  ),
                ),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
