import { BookOpen, Loader2, Plus, Share2, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useBlueprints,
  useCreateBlueprint,
  useDeleteBlueprint,
} from "../../../../hooks/teacher/useBlueprints";

interface UnitDraft {
  title: string;
  weeks: number;
  topics: string;
}

export default function Blueprints() {
  const { data: blueprints, isLoading } = useBlueprints();
  const create = useCreateBlueprint();
  const remove = useDeleteBlueprint();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [academicYear, setAcademicYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [isShared, setIsShared] = useState(false);
  const [units, setUnits] = useState<UnitDraft[]>([
    { title: "", weeks: 2, topics: "" },
  ]);

  const handleSubmit = () => {
    if (!title || !subject || !gradeLevel)
      return toast.error("Fill required fields");
    create.mutate(
      {
        title,
        subject,
        grade_level: gradeLevel,
        academic_year: academicYear,
        units_json: JSON.stringify(units),
        is_shared: isShared,
      },
      {
        onSuccess: () => {
          toast.success("Blueprint created");
          setShowForm(false);
          setTitle("");
          setSubject("");
          setGradeLevel("");
          setUnits([{ title: "", weeks: 2, topics: "" }]);
        },
        onError: () => toast.error("Failed to create blueprint"),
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
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Curriculum Blueprints
              </h1>
              <p className="text-xs text-gray-400">
                Design your curriculum structure
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Blueprint
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-900">Create Blueprint</h2>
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
                  Title *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Algebra Year Plan"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Subject *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Grade Level *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  placeholder="e.g. Grade 9"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Academic Year
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <p className="text-sm font-medium text-gray-700">Units</p>
                <button
                  onClick={() =>
                    setUnits((p) => [...p, { title: "", weeks: 2, topics: "" }])
                  }
                  className="text-xs text-indigo-600 hover:underline cursor-pointer"
                >
                  + Add unit
                </button>
              </div>
              {units.map((u, i) => (
                <div
                  key={i}
                  className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-gray-50 rounded-xl"
                >
                  <input
                    className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    placeholder="Unit title"
                    value={u.title}
                    onChange={(e) =>
                      setUnits((p) =>
                        p.map((x, j) =>
                          j === i ? { ...x, title: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <input
                    type="number"
                    className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    placeholder="Weeks"
                    value={u.weeks}
                    onChange={(e) =>
                      setUnits((p) =>
                        p.map((x, j) =>
                          j === i ? { ...x, weeks: Number(e.target.value) } : x,
                        ),
                      )
                    }
                  />
                  <button
                    onClick={() => setUnits((p) => p.filter((_, j) => j !== i))}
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
                id="bp-shared"
                checked={isShared}
                onChange={(e) => setIsShared(e.target.checked)}
              />
              <label
                htmlFor="bp-shared"
                className="text-sm text-gray-600 cursor-pointer"
              >
                Share with school teachers
              </label>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleSubmit}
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

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !blueprints?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <BookOpen className="w-12 h-12 text-gray-200" />
            <p className="text-sm">
              No blueprints yet. Create your curriculum plan!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {blueprints.map((bp) => {
              let units: UnitDraft[] = [];
              try {
                units = JSON.parse(bp.units_json);
              } catch {
                /* invalid json */
              }
              return (
                <div
                  key={bp.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-gray-900">{bp.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {bp.subject} · {bp.grade_level} · {bp.academic_year}
                      </p>
                      {bp.is_shared === 1 && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-blue-50 text-blue-600">
                          <Share2 className="w-2.5 h-2.5" /> Shared
                        </span>
                      )}
                      <p className="text-xs text-gray-400 mt-1">
                        {units.length} unit{units.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        remove.mutate(bp.id, {
                          onSuccess: () => toast.success("Deleted"),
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
