import { BookOpen, Layers, Loader2, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useCreateVariant,
  useDeleteVariant,
  useDifferentiatedVariants,
} from "../../../../hooks/teacher/useDifferentiated";

const TARGET_GROUPS = [
  { key: "advanced", label: "Advanced", color: "bg-purple-50 text-purple-700" },
  { key: "standard", label: "Standard", color: "bg-blue-50 text-blue-700" },
  { key: "support", label: "Support", color: "bg-amber-50 text-amber-700" },
  { key: "esl", label: "ESL", color: "bg-green-50 text-green-700" },
] as const;

type TargetGroup = (typeof TARGET_GROUPS)[number]["key"];

export default function Differentiated() {
  const [assignmentId, setAssignmentId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");
  const [targetGroup, setTargetGroup] = useState<TargetGroup>("standard");
  const [extraTime, setExtraTime] = useState(0);

  const { data: variants, isLoading } = useDifferentiatedVariants(assignmentId);
  const create = useCreateVariant();
  const remove = useDeleteVariant();

  const handleCreate = () => {
    if (!assignmentId) return toast.error("Enter an assignment ID first");
    if (!label.trim() || !content.trim())
      return toast.error("Label and content are required");
    create.mutate(
      {
        assignment_id: assignmentId,
        variant_label: label,
        content,
        target_group: targetGroup,
        extra_time_minutes: extraTime,
      },
      {
        onSuccess: () => {
          toast.success("Variant created");
          setShowForm(false);
          setLabel("");
          setContent("");
        },
        onError: () => toast.error("Failed to create variant"),
      },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Differentiated Assignments
              </h1>
              <p className="text-xs text-gray-400">
                Custom variants by student level
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Variant
          </button>
        </div>

        <input
          className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
          placeholder="Enter Assignment ID to view variants…"
          value={assignmentId}
          onChange={(e) => setAssignmentId(e.target.value)}
        />

        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">New Variant</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Variant Label *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Advanced Version A"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Target Group
                </label>
                <select
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={targetGroup}
                  onChange={(e) =>
                    setTargetGroup(e.target.value as TargetGroup)
                  }
                >
                  {TARGET_GROUPS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Content *
              </label>
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 resize-none"
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Describe the variant assignment…"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Extra Time (minutes)
              </label>
              <input
                type="number"
                className="w-32 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                value={extraTime}
                onChange={(e) => setExtraTime(Number(e.target.value))}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleCreate}
                disabled={create.isPending}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
              >
                {create.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                Create
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="px-5 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {isLoading && assignmentId ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !variants?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <BookOpen className="w-12 h-12 text-gray-200" />
            <p className="text-sm">
              {assignmentId
                ? "No variants for this assignment"
                : "Enter an assignment ID above"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {variants.map((v) => {
              const meta = TARGET_GROUPS.find((g) => g.key === v.target_group);
              return (
                <div
                  key={v.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">
                        {v.variant_label}
                      </p>
                      {meta && (
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                      )}
                      {v.extra_time_minutes > 0 && (
                        <span className="ms-1 inline-block px-2 py-0.5 text-[10px] font-medium rounded-full bg-gray-100 text-gray-500">
                          +{v.extra_time_minutes}m
                        </span>
                      )}
                      <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">
                        {v.content}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        remove.mutate(v.id, {
                          onSuccess: () => toast.success("Variant deleted"),
                          onError: () => toast.error("Failed to delete"),
                        })
                      }
                      className="text-red-300 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
