import { Compass, Plus, Trash2, TrendingUp, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useCareerGoals,
  useCreateCareerGoal,
  useDeleteCareerGoal,
  useUpdateCareerGoal,
} from "../../../hooks/student/useStudentCareer";

type CareerStatus = "exploring" | "planning" | "active";

const statusConfig: Record<
  CareerStatus,
  {
    label: string;
    badge: string;
    gradient: string;
    accent: string;
    icon: string;
  }
> = {
  exploring: {
    label: "Exploring",
    badge: "bg-purple-100 text-purple-700",
    gradient: "from-purple-50",
    accent: "bg-purple-500",
    icon: "text-purple-500",
  },
  planning: {
    label: "Planning",
    badge: "bg-amber-100 text-amber-700",
    gradient: "from-amber-50",
    accent: "bg-amber-500",
    icon: "text-amber-500",
  },
  active: {
    label: "Active",
    badge: "bg-emerald-100 text-emerald-700",
    gradient: "from-emerald-50",
    accent: "bg-emerald-500",
    icon: "text-emerald-500",
  },
};

interface CareerGoal {
  id: string;
  career_title: string;
  description?: string;
  steps_json?: string;
  target_year?: number;
  status: CareerStatus;
  created_at: string;
}

// ── New Goal Modal ────────────────────────────────────────────────────────────

function NewGoalModal({ onClose }: { onClose: () => void }) {
  const createGoal = useCreateCareerGoal();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetYear, setTargetYear] = useState("");
  const [status, setStatus] = useState<CareerStatus>("exploring");

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error("Career title is required");
      return;
    }
    try {
      await createGoal.mutateAsync({
        career_title: title.trim(),
        description: description.trim() || undefined,
        target_year: targetYear ? parseInt(targetYear) : undefined,
        status,
      });
      toast.success("Career goal added");
      onClose();
    } catch {
      toast.error("Could not add goal");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-gray-800">New Career Goal</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Career title *"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Why this career? What's your plan?"
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs text-gray-500 mb-1 block">
                Target Year
              </label>
              <input
                type="number"
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                placeholder={String(new Date().getFullYear() + 4)}
                min={new Date().getFullYear()}
                max={2050}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <div className="flex-1">
              <label className="text-xs text-gray-500 mb-1 block">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CareerStatus)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                <option value="exploring">Exploring</option>
                <option value="planning">Planning</option>
                <option value="active">Active</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={createGoal.isPending}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
            >
              {createGoal.isPending ? "Saving…" : "Add Goal"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Explore View ──────────────────────────────────────────────────────────────

function ExploreView() {
  const { data: goals = [], isLoading } = useCareerGoals();
  const deleteGoal = useDeleteCareerGoal();
  const [showModal, setShowModal] = useState(false);

  const handleDelete = async (id: string) => {
    try {
      await deleteGoal.mutateAsync(id);
      toast.success("Goal removed");
    } catch {
      toast.error("Could not remove goal");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">Career Goals</h2>
            <p className="text-xs text-gray-400">
              {goals.length} goals tracked
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Goal
        </button>
      </div>

      {goals.length === 0 && (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-3 bg-linear-to-br from-indigo-50 to-white rounded-2xl border border-gray-100">
          <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
            <Compass className="w-7 h-7 text-indigo-400" />
          </div>
          <p className="text-sm font-medium text-gray-500">
            Start exploring career paths
          </p>
          <p className="text-xs text-gray-400">
            Add your first goal to begin tracking
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(goals as CareerGoal[]).map((g) => {
          let steps: string[] = [];
          try {
            steps = JSON.parse(g.steps_json ?? "[]") as string[];
          } catch {
            /* empty */
          }
          return (
            <div
              key={g.id}
              className={`bg-linear-to-br ${statusConfig[g.status].gradient} to-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200`}
            >
              <div className={`h-1 ${statusConfig[g.status].accent}`} />
              <div className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${statusConfig[g.status].badge}`}
                  >
                    {g.status}
                  </span>
                  <button
                    onClick={() => handleDelete(g.id)}
                    className="text-gray-300 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="font-bold text-gray-800">{g.career_title}</h3>
                {g.target_year && (
                  <p className="text-xs text-sky-600 font-medium mt-0.5">
                    Target: {g.target_year}
                  </p>
                )}
                {g.description && (
                  <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                    {g.description}
                  </p>
                )}
                {steps.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-gray-600 mb-1">
                      Steps:
                    </p>
                    <ul className="flex flex-col gap-0.5">
                      {steps.slice(0, 3).map((s, i) => (
                        <li
                          key={i}
                          className="text-xs text-gray-500 flex items-start gap-1"
                        >
                          <span className="text-sky-400 font-bold shrink-0">
                            {i + 1}.
                          </span>
                          {s}
                        </li>
                      ))}
                      {steps.length > 3 && (
                        <li className="text-xs text-gray-400">
                          +{steps.length - 3} more
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {showModal && <NewGoalModal onClose={() => setShowModal(false)} />}
    </div>
  );
}

// ── Tracker View ──────────────────────────────────────────────────────────────

function TrackerView() {
  const { data: goals = [], isLoading } = useCareerGoals();
  const updateGoal = useUpdateCareerGoal();

  const handleStatusChange = async (id: string, status: CareerStatus) => {
    try {
      await updateGoal.mutateAsync({ id, status });
      toast.success("Status updated");
    } catch {
      toast.error("Could not update");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const columns: { key: CareerStatus; label: string }[] = [
    { key: "exploring", label: "Exploring" },
    { key: "planning", label: "Planning" },
    { key: "active", label: "Active" },
  ];

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center shadow-sm">
          <TrendingUp className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">Career Tracker Board</h2>
          <p className="text-xs text-gray-400">Drag goals between stages</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {columns.map((col) => {
          const colGoals = (goals as CareerGoal[]).filter(
            (g) => g.status === col.key,
          );
          const cfg = statusConfig[col.key];
          return (
            <div
              key={col.key}
              className={`bg-linear-to-b ${cfg.gradient} to-gray-50/50 rounded-2xl p-3 border border-gray-100`}
            >
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold mb-3 ${cfg.badge}`}
              >
                {col.label}
                <span className="bg-white/70 px-1.5 py-0.5 rounded-full text-[10px]">
                  {colGoals.length}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {colGoals.map((g) => (
                  <div
                    key={g.id}
                    className="bg-white rounded-xl p-3 shadow-xs border border-white"
                  >
                    <p className="font-medium text-sm text-gray-800">
                      {g.career_title}
                    </p>
                    {g.target_year && (
                      <p className="text-[11px] text-sky-500 mt-0.5">
                        Target: {g.target_year}
                      </p>
                    )}
                    <div className="flex gap-1 mt-2 flex-wrap">
                      {columns
                        .filter((c) => c.key !== col.key)
                        .map((c) => (
                          <button
                            key={c.key}
                            onClick={() => handleStatusChange(g.id, c.key)}
                            disabled={updateGoal.isPending}
                            className={`text-[10px] px-2 py-0.5 rounded-full border cursor-pointer transition-all ${statusConfig[c.key].badge} opacity-70 hover:opacity-100 hover:shadow-sm`}
                          >
                            → {c.label}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
                {colGoals.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-4">
                    Empty
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentCareer() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "explore";
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {sub === "tracker" ? <TrackerView /> : <ExploreView />}
    </motion.div>
  );
}
