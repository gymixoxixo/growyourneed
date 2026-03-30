import { BarChart2, Flag, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useCreateStudentGoal,
  useDeleteStudentGoal,
  useStudentGoals,
  useUpdateStudentGoal,
} from "../../../hooks/student/useStudentGoals";

type GoalStatus = "active" | "completed" | "paused";

const statusConfig: Record<GoalStatus, { label: string; color: string }> = {
  active: { label: "Active", color: "bg-sky-100 text-sky-700" },
  completed: { label: "Completed", color: "bg-green-100 text-green-700" },
  paused: { label: "Paused", color: "bg-gray-100 text-gray-600" },
};

interface StudentGoalItem {
  id: string;
  title: string;
  description?: string;
  target_date?: string;
  progress: number;
  status: GoalStatus;
  created_at: string;
}

// ── New Goal Modal ────────────────────────────────────────────────────────────

function NewGoalModal({ onClose }: { onClose: () => void }) {
  const createGoal = useCreateStudentGoal();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    try {
      await createGoal.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        target_date: targetDate || undefined,
      });
      toast.success("Goal created");
      onClose();
    } catch {
      toast.error("Could not create goal");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-gray-800">New Goal</h3>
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
            placeholder="What's your goal? *"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your goal…"
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
          <div>
            <label className="text-xs text-gray-500 mb-1 block">
              Target Date
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              min={new Date().toISOString().split("T")[0]}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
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
              {createGoal.isPending ? "Saving…" : "Create"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Goal Card ─────────────────────────────────────────────────────────────────

function GoalCard({
  goal,
  onDelete,
}: {
  goal: StudentGoalItem;
  onDelete: (id: string) => void;
}) {
  const updateGoal = useUpdateStudentGoal();
  const [editing, setEditing] = useState(false);
  const [progress, setProgress] = useState(goal.progress);

  const handleProgressSave = async () => {
    try {
      await updateGoal.mutateAsync({ id: goal.id, progress });
      toast.success("Progress updated");
      setEditing(false);
    } catch {
      toast.error("Could not update");
    }
  };

  const handleStatusChange = async (status: GoalStatus) => {
    try {
      await updateGoal.mutateAsync({ id: goal.id, status });
      toast.success("Status updated");
    } catch {
      toast.error("Could not update");
    }
  };

  const cfg = statusConfig[goal.status] ?? statusConfig.active;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-gray-800">{goal.title}</h3>
          {goal.description && (
            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
              {goal.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-3">
          <span
            className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${cfg.color}`}
          >
            {cfg.label}
          </span>
          <button
            onClick={() => onDelete(goal.id)}
            className="text-gray-300 hover:text-red-500 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">Progress</span>
          <button
            onClick={() => setEditing((v) => !v)}
            className="text-xs text-sky-500 hover:text-sky-700 cursor-pointer"
          >
            {editing ? "Cancel" : "Edit"}
          </button>
        </div>
        {editing ? (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="flex-1 h-2 accent-sky-500"
            />
            <span className="text-xs font-bold text-sky-600 w-8">
              {progress}%
            </span>
            <button
              onClick={handleProgressSave}
              disabled={updateGoal.isPending}
              className="px-2 py-0.5 text-xs rounded-lg bg-sky-500 text-white hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
            >
              Save
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all duration-300"
                style={{ width: `${goal.progress}%` }}
              />
            </div>
            <span className="text-xs font-bold text-sky-600 w-8">
              {goal.progress}%
            </span>
          </div>
        )}
      </div>

      {/* Status actions */}
      <div className="flex items-center gap-2 flex-wrap">
        {(["active", "completed", "paused"] as GoalStatus[])
          .filter((s) => s !== goal.status)
          .map((s) => (
            <button
              key={s}
              onClick={() => handleStatusChange(s)}
              disabled={updateGoal.isPending}
              className={`text-[10px] px-2.5 py-0.5 rounded-full border cursor-pointer transition-opacity hover:opacity-100 opacity-60 ${statusConfig[s].color}`}
            >
              Mark {statusConfig[s].label}
            </button>
          ))}
        {goal.target_date && (
          <span className="text-[11px] text-gray-400 ms-auto">
            Due {new Date(goal.target_date).toLocaleDateString()}
          </span>
        )}
      </div>
    </div>
  );
}

// ── My Goals View ─────────────────────────────────────────────────────────────

function MyGoalsView() {
  const { data: goals = [], isLoading } = useStudentGoals();
  const deleteGoal = useDeleteStudentGoal();
  const [showModal, setShowModal] = useState(false);

  const handleDelete = async (id: string) => {
    try {
      await deleteGoal.mutateAsync(id);
      toast.success("Goal deleted");
    } catch {
      toast.error("Could not delete goal");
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
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Flag className="w-5 h-5 text-sky-500" />
          <h2 className="font-semibold text-gray-800">My Goals</h2>
          <span className="text-xs text-gray-400">({goals.length})</span>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Goal
        </button>
      </div>

      {goals.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <Flag className="w-10 h-10 text-sky-200" />
          <p className="text-sm">Set a goal and start achieving!</p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {(goals as StudentGoalItem[]).map((g) => (
          <GoalCard key={g.id} goal={g} onDelete={handleDelete} />
        ))}
      </div>
      {showModal && <NewGoalModal onClose={() => setShowModal(false)} />}
    </div>
  );
}

// ── Progress View ─────────────────────────────────────────────────────────────

function ProgressView() {
  const { data: goals = [], isLoading } = useStudentGoals();

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const byStatus = (s: GoalStatus) =>
    (goals as StudentGoalItem[]).filter((g) => g.status === s);
  const avgProgress =
    goals.length > 0
      ? Math.round(
          (goals as StudentGoalItem[]).reduce((acc, g) => acc + g.progress, 0) /
            goals.length,
        )
      : 0;

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-5">
        <BarChart2 className="w-5 h-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">Goals Progress Overview</h2>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          {
            label: "Total",
            value: goals.length,
            color: "text-gray-800",
            bg: "bg-white",
          },
          {
            label: "Active",
            value: byStatus("active").length,
            color: "text-sky-700",
            bg: "bg-sky-50",
          },
          {
            label: "Done",
            value: byStatus("completed").length,
            color: "text-green-700",
            bg: "bg-green-50",
          },
          {
            label: "Avg Progress",
            value: `${avgProgress}%`,
            color: "text-purple-700",
            bg: "bg-purple-50",
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`${item.bg} rounded-2xl border border-gray-100 p-4 text-center`}
          >
            <p className={`text-xl font-bold ${item.color}`}>{item.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Progress list */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-50">
          <p className="text-sm font-semibold text-gray-700">All Goals</p>
        </div>
        {goals.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-10">
            No goals yet
          </p>
        )}
        <ul className="divide-y divide-gray-50">
          {(goals as StudentGoalItem[]).map((g) => {
            const cfg = statusConfig[g.status] ?? statusConfig.active;
            return (
              <li key={g.id} className="px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {g.title}
                      </p>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${cfg.color}`}
                      >
                        {cfg.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-500 rounded-full"
                          style={{ width: `${g.progress}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-sky-600 w-8">
                        {g.progress}%
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentGoals() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "my-goals";
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="h-full">
      {sub === "progress" ? <ProgressView /> : <MyGoalsView />}
    </motion.div>
  );
}
