import { Plus, Save } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useCreateTeacherAssignment } from "../../../../hooks/teacher/useTeacherAssignments";
import { useTeacherClasses } from "../../../../hooks/teacher/useTeacherClasses";
import type { ClassRecord } from "../../../../types";

interface AssignmentForm {
  title: string;
  description: string;
  class_id: string;
  due_date: string;
  max_score: string;
}

const empty: AssignmentForm = {
  title: "",
  description: "",
  class_id: "",
  due_date: "",
  max_score: "100",
};

export default function CreateNew() {
  const { data: classes } = useTeacherClasses();
  const createAssignment = useCreateTeacherAssignment();
  const [form, setForm] = useState<AssignmentForm>(empty);

  const set = (key: keyof AssignmentForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    if (!form.title || !form.class_id) {
      toast.error("Title and class are required");
      return;
    }
    try {
      await createAssignment.mutateAsync({
        title: form.title,
        description: form.description,
        course_id: form.class_id,
        due_date: form.due_date,
        max_score: Number(form.max_score),
        status: "active",
      });
      toast.success("Assignment created");
      setForm(empty);
    } catch {
      toast.error("Failed to create assignment");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-sm">
              <Plus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Create Assignment
              </h1>
              <p className="text-xs text-gray-400">
                Add a new task for students
              </p>
            </div>
          </div>
          <button
            onClick={handleSubmit}
            disabled={createAssignment.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {createAssignment.isPending ? "Creating…" : "Create"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={4}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Class *
              </label>
              <select
                value={form.class_id}
                onChange={(e) => set("class_id", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select…</option>
                {(classes as ClassRecord[] | undefined)?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.course_name ?? "Class"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Due Date
              </label>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => set("due_date", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Max Score
              </label>
              <input
                type="number"
                min="0"
                value={form.max_score}
                onChange={(e) => set("max_score", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
