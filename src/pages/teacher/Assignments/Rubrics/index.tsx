import { CheckSquare, Loader2, Plus, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useCreateRubric,
  useDeleteRubric,
  useRubrics,
} from "../../../../hooks/teacher/useRubrics";

interface CriterionDraft {
  name: string;
  description: string;
  max_points: number;
  levels_json: string;
}

const DEFAULT_CRITERION: CriterionDraft = {
  name: "",
  description: "",
  max_points: 10,
  levels_json: JSON.stringify([
    { pts: 10, label: "Excellent" },
    { pts: 7, label: "Good" },
    { pts: 4, label: "Needs Work" },
    { pts: 0, label: "Missing" },
  ]),
};

export default function Rubrics() {
  const { data: rubrics, isLoading } = useRubrics();
  const create = useCreateRubric();
  const remove = useDeleteRubric();

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [criteria, setCriteria] = useState<CriterionDraft[]>([
    { ...DEFAULT_CRITERION },
  ]);

  const handleSubmit = () => {
    if (!name.trim()) return toast.error("Rubric name is required");
    if (!criteria.every((c) => c.name.trim()))
      return toast.error("All criteria need a name");
    create.mutate(
      {
        name,
        description: description || undefined,
        is_shared: isShared,
        criteria,
      },
      {
        onSuccess: () => {
          toast.success("Rubric created");
          setShowForm(false);
          setName("");
          setDescription("");
          setCriteria([{ ...DEFAULT_CRITERION }]);
        },
        onError: () => toast.error("Failed to create rubric"),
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
              <CheckSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Rubrics</h1>
              <p className="text-xs text-gray-400">
                Grading criteria templates
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Rubric
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-900">Create Rubric</h2>
              <button
                onClick={() => setShowForm(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Name *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Essay Rubric"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Description
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <p className="text-sm font-medium text-gray-700">Criteria</p>
                <button
                  onClick={() =>
                    setCriteria((p) => [...p, { ...DEFAULT_CRITERION }])
                  }
                  className="text-xs text-indigo-600 hover:underline cursor-pointer"
                >
                  + Add criterion
                </button>
              </div>
              {criteria.map((c, i) => (
                <div
                  key={i}
                  className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-gray-50 rounded-xl"
                >
                  <input
                    className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    placeholder="Criterion name"
                    value={c.name}
                    onChange={(e) =>
                      setCriteria((p) =>
                        p.map((x, j) =>
                          j === i ? { ...x, name: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <input
                    type="number"
                    className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    placeholder="Max pts"
                    value={c.max_points}
                    onChange={(e) =>
                      setCriteria((p) =>
                        p.map((x, j) =>
                          j === i
                            ? { ...x, max_points: Number(e.target.value) }
                            : x,
                        ),
                      )
                    }
                  />
                  <button
                    onClick={() =>
                      setCriteria((p) => p.filter((_, j) => j !== i))
                    }
                    className="flex items-center justify-center text-red-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="shared"
                checked={isShared}
                onChange={(e) => setIsShared(e.target.checked)}
              />
              <label
                htmlFor="shared"
                className="text-sm text-gray-600 cursor-pointer"
              >
                Share with all school teachers
              </label>
            </div>

            <button
              onClick={handleSubmit}
              disabled={create.isPending}
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
            >
              {create.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Rubric
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !rubrics?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <CheckSquare className="w-12 h-12 text-gray-200" />
            <p className="text-sm">No rubrics yet. Create your first one!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rubrics.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-gray-900">{r.name}</p>
                    {r.description && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        {r.description}
                      </p>
                    )}
                    {r.is_shared === 1 && (
                      <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-blue-50 text-blue-600">
                        Shared
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() =>
                      remove.mutate(r.id, {
                        onSuccess: () => toast.success("Rubric deleted"),
                        onError: () => toast.error("Cannot delete rubric"),
                      })
                    }
                    className="text-red-300 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
