import {
  Calendar,
  Crosshair,
  Edit2,
  Flag,
  Loader2,
  Plus,
  Target,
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
  useCreateObjective,
  useDeleteObjective,
  useObjectives,
  useUpdateObjective,
} from "../../../../hooks/admin-school/useObjectives";
import type { Objective, ObjectiveStatus } from "../../../../types";

type ObjTab = "strategic" | "operational" | "department";
const STATUS_OPTIONS: ObjectiveStatus[] = [
  "active",
  "in_progress",
  "completed",
  "cancelled",
  "on-hold",
];
const STATUS_STYLE: Record<string, string> = {
  active: "bg-indigo-50 text-indigo-600",
  in_progress: "bg-blue-50 text-blue-600",
  completed: "bg-emerald-50 text-emerald-600",
  cancelled: "bg-gray-100 text-gray-500",
  "on-hold": "bg-amber-50 text-amber-600",
};

export default function Objectives() {
  const { t } = useTranslation();
  const { data: objectives, isLoading, isError } = useObjectives();
  const createObjective = useCreateObjective();
  const updateObjective = useUpdateObjective();
  const deleteObjective = useDeleteObjective();

  const [activeTab, setActiveTab] = useState<ObjTab>("strategic");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Objective | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formStatus, setFormStatus] = useState<ObjectiveStatus>("active");
  const [formProgress, setFormProgress] = useState(0);

  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const openCreate = () => {
    setEditTarget(null);
    setFormTitle("");
    setFormDesc("");
    setFormDate("");
    setFormStatus("active");
    setFormProgress(0);
    setShowModal(true);
  };
  const openEdit = (obj: Objective) => {
    setEditTarget(obj);
    setFormTitle(obj.title);
    setFormDesc(obj.description || "");
    setFormDate(obj.target_date || "");
    setFormStatus((obj.status as ObjectiveStatus) || "active");
    setFormProgress(obj.progress || 0);
    setShowModal(true);
  };

  useEffect(() => {
    if (showModal) setTimeout(() => firstInputRef.current?.focus(), 100);
  }, [showModal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error("Title is required");
      return;
    }
    const payload = {
      title: formTitle,
      description: formDesc || undefined,
      target_date: formDate || undefined,
      status: formStatus,
      progress: formProgress,
    };
    if (editTarget) {
      updateObjective.mutate(
        { id: editTarget.id, ...payload },
        {
          onSuccess: () => {
            setShowModal(false);
            toast.success("Objective updated");
          },
          onError: () => toast.error("Failed to update"),
        },
      );
    } else {
      createObjective.mutate(payload, {
        onSuccess: () => {
          setShowModal(false);
          toast.success("Objective created");
        },
        onError: () => toast.error("Failed to create"),
      });
    }
  };

  const isPending = createObjective.isPending || updateObjective.isPending;

  const objStats = useMemo(() => {
    const all = objectives ?? [];
    return {
      total: all.length,
      active: all.filter(
        (o) => o.status === "active" || o.status === "in_progress",
      ).length,
      completed: all.filter((o) => o.status === "completed").length,
      avgProgress: all.length
        ? Math.round(
            all.reduce((s, o) => s + (o.progress ?? 0), 0) / all.length,
          )
        : 0,
    };
  }, [objectives]);

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Total Objectives
              </p>
              <p className="text-2xl font-semibold mt-1">{objStats.total}</p>
            </div>
            <Target className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-blue-500 to-blue-700 p-5 text-white shadow-lg shadow-blue-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Active
              </p>
              <p className="text-2xl font-semibold mt-1">{objStats.active}</p>
            </div>
            <Crosshair className="w-8 h-8 text-white/40" />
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
                {objStats.completed}
              </p>
            </div>
            <Flag className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-purple-500 to-violet-700 p-5 text-white shadow-lg shadow-purple-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Avg Progress
              </p>
              <p className="text-2xl font-semibold mt-1">
                {objStats.avgProgress}%
              </p>
            </div>
            <Target className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: "strategic", icon: Target, label: "Strategic" },
          { key: "operational", icon: Crosshair, label: "Operational" },
          { key: "department", icon: Flag, label: "Department" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as ObjTab)}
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
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Objective
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {objectives?.map((obj: Objective) => (
              <div
                key={obj.id}
                className="p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:shadow-md transition-shadow group"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-lg font-bold text-gray-900 flex-1">
                    {obj.title}
                  </h3>
                  <div className="flex items-center gap-1 shrink-0 ms-2">
                    <span
                      className={`px-2 py-1 text-[10px] font-bold uppercase rounded-md ${STATUS_STYLE[obj.status || "active"] || "bg-gray-50 text-gray-600"}`}
                    >
                      {(obj.status || "active").replace("_", " ")}
                    </span>
                    <button
                      onClick={() => openEdit(obj)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(obj.id)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                  {obj.description}
                </p>

                {/* Progress bar */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Progress</span>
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
                    : "Not set"}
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
        <div
          ref={overlayRef}
          onClick={(e) =>
            e.target === overlayRef.current && setShowModal(false)
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget ? "Edit Objective" : "New Objective"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Title
                </label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Objective title"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Description
                </label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={3}
                  placeholder="Describe this objective..."
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as ObjectiveStatus)
                    }
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s
                          .replace("_", " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase())}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Progress: {formProgress}%
                </label>
                <input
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
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="w-4 h-4 animate-spin" />}{" "}
                  {editTarget ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Objective"
        message="Are you sure you want to delete this objective? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deleteObjective.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Objective deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
