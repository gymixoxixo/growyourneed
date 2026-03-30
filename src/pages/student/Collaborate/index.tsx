import { CheckSquare, Plus, Users, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useCollabGroups,
  useCreateCollabGroup,
  useCreateCollabTask,
  useGroupTasks,
  useUpdateTaskStatus,
} from "../../../hooks/student/useStudentCollaboration";

type TaskStatus = "todo" | "in-progress" | "done";

const taskStatusConfig: Record<
  TaskStatus,
  { label: string; color: string; bg: string }
> = {
  todo: { label: "To Do", color: "text-gray-600", bg: "bg-gray-100" },
  "in-progress": {
    label: "In Progress",
    color: "text-amber-700",
    bg: "bg-amber-100",
  },
  done: { label: "Done", color: "text-green-700", bg: "bg-green-100" },
};

interface CollabGroup {
  id: string;
  name: string;
  description?: string;
  created_at: string;
}

interface CollabTask {
  id: string;
  title: string;
  description?: string;
  assigned_to?: string;
  due_date?: string;
  status: TaskStatus;
}

// ── New Group Modal ───────────────────────────────────────────────────────────

function NewGroupModal({ onClose }: { onClose: () => void }) {
  const createGroup = useCreateCollabGroup();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    try {
      await createGroup.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      toast.success("Group created");
      onClose();
    } catch {
      toast.error("Could not create group");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-800">
            New Collaboration Group
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name *"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this group for?"
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
          <div className="flex gap-2 justify-end pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={createGroup.isPending}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
            >
              {createGroup.isPending ? "Creating…" : "Create Group"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Task Board ────────────────────────────────────────────────────────────────

function TaskBoard({ groupId }: { groupId: string }) {
  const { data: tasks = [], isLoading } = useGroupTasks(groupId);
  const createTask = useCreateCollabTask();
  const updateStatus = useUpdateTaskStatus();
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const handleAddTask = async () => {
    if (!newTitle.trim()) return;
    try {
      await createTask.mutateAsync({ groupId, title: newTitle.trim() });
      setNewTitle("");
      setShowNew(false);
      toast.success("Task added");
    } catch {
      toast.error("Could not add task");
    }
  };

  const handleMove = async (taskId: string, status: TaskStatus) => {
    try {
      await updateStatus.mutateAsync({ taskId, status });
    } catch {
      toast.error("Could not update task");
    }
  };

  const columns: { key: TaskStatus }[] = [
    { key: "todo" },
    { key: "in-progress" },
    { key: "done" },
  ];

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="w-6 h-6 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3 mt-4">
        <p className="text-sm font-semibold text-gray-700">Task Board</p>
        <button
          onClick={() => setShowNew(true)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-600 text-xs font-medium hover:bg-sky-100 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Add Task
        </button>
      </div>

      {showNew && (
        <div className="flex gap-2 mb-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddTask()}
            placeholder="Task title…"
            className="flex-1 border border-gray-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <button
            onClick={handleAddTask}
            disabled={!newTitle.trim() || createTask.isPending}
            className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-sm hover:bg-sky-600 disabled:opacity-50 cursor-pointer"
          >
            Add
          </button>
          <button
            onClick={() => setShowNew(false)}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {columns.map((col) => {
          const colTasks = (tasks as CollabTask[]).filter(
            (t) => t.status === col.key,
          );
          const cfg = taskStatusConfig[col.key];
          return (
            <div key={col.key} className="bg-gray-50 rounded-xl p-3">
              <div
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold mb-2 ${cfg.bg} ${cfg.color}`}
              >
                {cfg.label}
                <span className="bg-white/60 px-1 rounded-full">
                  {colTasks.length}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {colTasks.map((t) => (
                  <div
                    key={t.id}
                    className="bg-white rounded-lg p-2 shadow-xs border border-white"
                  >
                    <p className="text-xs font-medium text-gray-800">
                      {t.title}
                    </p>
                    {t.due_date && (
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        Due {new Date(t.due_date).toLocaleDateString()}
                      </p>
                    )}
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      {(["todo", "in-progress", "done"] as TaskStatus[])
                        .filter((s) => s !== col.key)
                        .map((s) => (
                          <button
                            key={s}
                            onClick={() => handleMove(t.id, s)}
                            disabled={updateStatus.isPending}
                            className={`text-[9px] px-1.5 py-0.5 rounded-full border cursor-pointer transition-opacity opacity-50 hover:opacity-100 ${taskStatusConfig[s].bg} ${taskStatusConfig[s].color}`}
                          >
                            → {taskStatusConfig[s].label}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
                {colTasks.length === 0 && (
                  <p className="text-[11px] text-gray-400 text-center py-3">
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

// ── Groups View ───────────────────────────────────────────────────────────────

function GroupsView() {
  const { data: groups = [], isLoading } = useCollabGroups();
  const [showModal, setShowModal] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
          <Users className="w-5 h-5 text-sky-500" />
          <h2 className="font-semibold text-gray-800">My Groups</h2>
          <span className="text-xs text-gray-400">({groups.length})</span>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Group
        </button>
      </div>

      {groups.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <Users className="w-10 h-10 text-sky-200" />
          <p className="text-sm">
            No groups yet — create one to start collaborating!
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {(groups as CollabGroup[]).map((g) => (
          <div
            key={g.id}
            className="bg-white rounded-2xl border border-gray-100 p-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-sm text-gray-800">
                  {g.name}
                </h3>
                {g.description && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    {g.description}
                  </p>
                )}
                <p className="text-[11px] text-gray-400 mt-1">
                  Created {new Date(g.created_at).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => setExpandedId(expandedId === g.id ? null : g.id)}
                className="px-3 py-1 rounded-lg text-xs text-sky-600 bg-sky-50 hover:bg-sky-100 transition-colors cursor-pointer shrink-0"
              >
                {expandedId === g.id ? "Close" : "View Tasks"}
              </button>
            </div>
            {expandedId === g.id && <TaskBoard groupId={g.id} />}
          </div>
        ))}
      </div>
      {showModal && <NewGroupModal onClose={() => setShowModal(false)} />}
    </div>
  );
}

// ── Tasks View ────────────────────────────────────────────────────────────────

function TasksView() {
  const { data: groups = [], isLoading } = useCollabGroups();
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const activeGroup = (groups as CollabGroup[]).find(
    (g) => g.id === activeGroupId,
  );

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <CheckSquare className="w-5 h-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">Task Board</h2>
      </div>

      {groups.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <CheckSquare className="w-10 h-10 text-sky-200" />
          <p className="text-sm">Join or create a group to see tasks</p>
        </div>
      )}

      {groups.length > 0 && (
        <>
          <div className="flex gap-2 flex-wrap mb-4">
            {(groups as CollabGroup[]).map((g) => (
              <button
                key={g.id}
                onClick={() => setActiveGroupId(g.id)}
                className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  activeGroupId === g.id
                    ? "bg-sky-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
          {activeGroupId && activeGroup ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="font-semibold text-sm text-gray-800 mb-1">
                {activeGroup.name}
              </p>
              <TaskBoard groupId={activeGroupId} />
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">
              Select a group to view its tasks
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentCollaborate() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "groups";
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="h-full">
      {sub === "tasks" ? <TasksView /> : <GroupsView />}
    </motion.div>
  );
}
