import { Brain, Clock, Loader2, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useAiLessonPlans,
  useDeleteAiLessonPlan,
  useGenerateAiLessonPlan,
  useSaveAiLessonPlan,
} from "../../../../hooks/teacher/useAiLessonPlans";

interface GeneratedPlan {
  title: string;
  subject: string;
  grade_level: string;
  objectives: string;
  content: string;
  materials: string | null;
  duration_minutes: number | null;
}

export default function AiPlans() {
  const { data: plans, isLoading } = useAiLessonPlans();
  const generate = useGenerateAiLessonPlan();
  const save = useSaveAiLessonPlan();
  const remove = useDeleteAiLessonPlan();

  const [showGen, setShowGen] = useState(false);
  const [subject, setSubject] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [objectives, setObjectives] = useState("");
  const [duration, setDuration] = useState(45);
  const [generated, setGenerated] = useState<GeneratedPlan | null>(null);

  const handleGenerate = () => {
    if (!subject || !gradeLevel || !objectives)
      return toast.error("Fill all fields");
    generate.mutate(
      {
        subject,
        grade_level: gradeLevel,
        objectives,
        duration_minutes: duration,
      },
      {
        onSuccess: (data) => setGenerated(data),
        onError: () => toast.error("AI generation failed"),
      },
    );
  };

  const handleSave = () => {
    if (!generated) return;
    save.mutate(
      {
        title: generated.title,
        subject: generated.subject,
        grade_level: generated.grade_level,
        objectives: generated.objectives,
        content: generated.content,
        materials: generated.materials ?? undefined,
        duration_minutes: generated.duration_minutes ?? undefined,
      },
      {
        onSuccess: () => {
          toast.success("Plan saved");
          setGenerated(null);
          setShowGen(false);
        },
        onError: () => toast.error("Failed to save"),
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
            <div className="w-10 h-10 rounded-xl bg-purple-500 flex items-center justify-center shadow-sm">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                AI Lesson Plans
              </h1>
              <p className="text-xs text-gray-400">Generate plans with AI</p>
            </div>
          </div>
          <button
            onClick={() => setShowGen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-semibold rounded-xl hover:bg-purple-700 cursor-pointer"
          >
            <Brain className="w-4 h-4" /> Generate Plan
          </button>
        </div>

        {showGen && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-900">Generate with AI</h2>
              <button
                onClick={() => {
                  setShowGen(false);
                  setGenerated(null);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {!generated ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Subject *
                    </label>
                    <input
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-purple-400"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Mathematics"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Grade Level *
                    </label>
                    <input
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-purple-400"
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      placeholder="e.g. Grade 7"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Learning Objectives *
                  </label>
                  <textarea
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-purple-400 resize-none"
                    rows={3}
                    value={objectives}
                    onChange={(e) => setObjectives(e.target.value)}
                    placeholder="Students will be able to…"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    className="w-32 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-purple-400"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                  />
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={generate.isPending}
                  className="px-5 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
                >
                  {generate.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Brain className="w-4 h-4" />
                  )}
                  {generate.isPending ? "Generating…" : "Generate"}
                </button>
              </>
            ) : (
              <>
                <div className="bg-purple-50 rounded-xl p-4 space-y-2">
                  <h3 className="font-bold text-gray-900">{generated.title}</h3>
                  <p className="text-xs text-gray-500">
                    {generated.subject} · {generated.grade_level}{" "}
                    {generated.duration_minutes
                      ? `· ${generated.duration_minutes} min`
                      : ""}
                  </p>
                  <div>
                    <p className="text-xs font-medium text-gray-700 mb-1">
                      Objectives
                    </p>
                    <p className="text-xs text-gray-600">
                      {generated.objectives}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-700 mb-1">
                      Lesson Content
                    </p>
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap font-sans">
                      {generated.content}
                    </pre>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={save.isPending}
                    className="px-5 py-2 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
                  >
                    {save.isPending && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    Save Plan
                  </button>
                  <button
                    onClick={() => setGenerated(null)}
                    className="px-5 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
                  >
                    Regenerate
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
          </div>
        ) : !plans?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <Brain className="w-12 h-12 text-gray-200" />
            <p className="text-sm">
              No AI lesson plans yet. Generate your first one!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plans.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-gray-900">{p.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {p.subject} · {p.grade_level}
                    </p>
                    {p.duration_minutes && (
                      <span className="inline-flex items-center gap-1 mt-1 text-[10px] text-gray-400">
                        <Clock className="w-3 h-3" /> {p.duration_minutes} min
                      </span>
                    )}
                    <p className="text-xs text-gray-600 mt-1.5 line-clamp-2">
                      {p.objectives}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      remove.mutate(p.id, {
                        onSuccess: () => toast.success("Deleted"),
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
