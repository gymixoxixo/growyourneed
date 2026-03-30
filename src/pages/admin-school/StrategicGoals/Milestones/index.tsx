import {
  Calendar,
  CheckSquare,
  Edit2,
  Flag,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useDeleteMilestone,
  useMilestones,
  useUpdateMilestone,
} from "../../../../hooks/admin-school/useStrategic";
import type { Milestone } from "../../../../types";
import CreateMilestoneModal from "./CreateMilestoneModal";

const STATUS_OPTIONS = [
  "pending",
  "in-progress",
  "completed",
  "cancelled",
] as const;

export default function Milestones() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Upcoming");
  const [showModal, setShowModal] = useState(false);
  const { data: milestones, isLoading, isError } = useMilestones();
  const updateMilestone = useUpdateMilestone();
  const deleteMilestone = useDeleteMilestone();
  const [editTarget, setEditTarget] = useState<Milestone | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const mileStats = useMemo(() => {
    const all = milestones ?? [];
    return {
      total: all.length,
      completed: all.filter((m) => m.status === "completed").length,
      pending: all.filter((m) => m.status === "pending").length,
      inProgress: all.filter((m) => m.status === "in-progress").length,
    };
  }, [milestones]);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDue, setEditDue] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const openEdit = (m: Milestone) => {
    setEditTarget(m);
    setEditTitle(m.title);
    setEditDesc(m.description || "");
    setEditDue(m.due_date || "");
    setEditStatus(m.status);
  };
  useEffect(() => {
    if (editTarget) setTimeout(() => firstInputRef.current?.focus(), 100);
  }, [editTarget]);

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editTitle.trim()) return;
    updateMilestone.mutate(
      {
        id: editTarget.id,
        title: editTitle,
        description: editDesc || undefined,
        due_date: editDue || undefined,
        status: editStatus as Milestone["status"],
      },
      {
        onSuccess: () => {
          setEditTarget(null);
          toast.success("Milestone updated");
        },
        onError: () => toast.error("Failed to update"),
      },
    );
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      );
    }

    const filteredMilestones = milestones?.filter((m: Milestone) => {
      if (activeTab === "Achieved") return m.status === "completed";
      return m.status !== "completed";
    });

    return (
      <div className="space-y-4 overflow-y-auto pb-4">
        {filteredMilestones?.map((milestone: Milestone) => (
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
                  Due: {new Date(milestone.due_date || "").toLocaleDateString()}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${milestone.status === "completed" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}
              >
                {milestone.status}
              </span>
              <button
                onClick={() => openEdit(milestone)}
                className="p-1.5 rounded-lg hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setDeleteTarget(milestone.id)}
                className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {(!filteredMilestones || filteredMilestones.length === 0) && (
          <div className="py-20 text-center text-gray-400 italic">
            {t("strategic.track_progress")}
          </div>
        )}
      </div>
    );
  };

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
                Total Milestones
              </p>
              <p className="text-2xl font-semibold mt-1">{mileStats.total}</p>
            </div>
            <Flag className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Completed
              </p>
              <p className="text-2xl font-semibold mt-1">
                {mileStats.completed}
              </p>
            </div>
            <CheckSquare className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-purple-500 to-violet-700 p-5 text-white shadow-lg shadow-purple-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                In Progress
              </p>
              <p className="text-2xl font-semibold mt-1">
                {mileStats.inProgress}
              </p>
            </div>
            <Flag className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: "Upcoming", icon: Flag, label: t("strategic.upcoming") },
          {
            key: "Achieved",
            icon: CheckSquare,
            label: t("strategic.achieved"),
          },
        ].map((tab) => (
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
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h1 className="text-2xl md:text-3xl font-black text-gray-900">
            {t("strategic.milestones_title")}
          </h1>
          <button
            onClick={() => setShowModal(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("strategic.new_milestone")}
          </button>
        </div>
        {renderContent()}
      </div>

      <CreateMilestoneModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />

      {editTarget && (
        <div
          ref={overlayRef}
          onClick={(e) =>
            e.target === overlayRef.current && setEditTarget(null)
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form
            onSubmit={handleEditSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-gray-900">
                Edit Milestone
              </h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Title *
              </label>
              <input
                ref={firstInputRef}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Description
              </label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={editDue}
                onChange={(e) => setEditDue(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMilestone.isPending}
                className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50"
              >
                {updateMilestone.isPending ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Milestone"
        message="Are you sure you want to delete this milestone? This action cannot be undone."
        onConfirm={() => {
          if (deleteTarget)
            deleteMilestone.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Milestone deleted");
              },
              onError: () => toast.error("Failed to delete"),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
