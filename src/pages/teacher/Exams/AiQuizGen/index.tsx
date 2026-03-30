import { Brain, CheckCircle2, Loader2, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useAiQuizzes,
  useDeleteQuizQuestion,
  useGenerateQuiz,
} from "../../../../hooks/teacher/useAiQuizGen";

const DIFFICULTY_META = {
  easy: { label: "Easy", bg: "bg-green-50", text: "text-green-600" },
  medium: { label: "Medium", bg: "bg-amber-50", text: "text-amber-600" },
  hard: { label: "Hard", bg: "bg-red-50", text: "text-red-600" },
};

export default function AiQuizGen() {
  const { data: questions, isLoading } = useAiQuizzes();
  const generate = useGenerateQuiz();
  const remove = useDeleteQuizQuestion();

  const [showForm, setShowForm] = useState(false);
  const [subject, setSubject] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [topic, setTopic] = useState("");
  const [numQ, setNumQ] = useState(5);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium",
  );

  const handleGenerate = () => {
    if (!subject || !gradeLevel || !topic)
      return toast.error("Fill all fields");
    generate.mutate(
      {
        subject,
        grade_level: gradeLevel,
        topic,
        num_questions: numQ,
        difficulty,
      },
      {
        onSuccess: (data) => {
          toast.success(`${data.length} questions generated and saved`);
          setShowForm(false);
        },
        onError: () => toast.error("AI generation failed"),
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
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                AI Quiz Generator
              </h1>
              <p className="text-xs text-gray-400">Create quizzes with AI</p>
            </div>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Brain className="w-4 h-4" /> Generate Quiz
          </button>
        </div>

        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-900">
                Generate Quiz Questions
              </h2>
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
                  Subject *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Science"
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
                  placeholder="e.g. Grade 8"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Topic *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Photosynthesis"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Questions
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    value={numQ}
                    onChange={(e) => setNumQ(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Difficulty
                  </label>
                  <select
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(
                        e.target.value as "easy" | "medium" | "hard",
                      )
                    }
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>
            </div>
            <button
              onClick={handleGenerate}
              disabled={generate.isPending}
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
            >
              {generate.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Brain className="w-4 h-4" />
              )}
              {generate.isPending ? "Generating…" : "Generate"}
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !questions?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <Brain className="w-12 h-12 text-gray-200" />
            <p className="text-sm">
              No quiz questions yet. Generate some with AI!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q, idx) => {
              const meta = DIFFICULTY_META[q.difficulty];
              let options: string[] = [];
              try {
                options = JSON.parse(q.options_json);
              } catch {
                /* ignore */
              }
              return (
                <div
                  key={q.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold text-gray-400">
                          Q{idx + 1}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${meta.bg} ${meta.text}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          {q.subject} · {q.grade_level}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-gray-900">
                        {q.question}
                      </p>
                      {options.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {options.map((opt, i) => (
                            <div
                              key={i}
                              className={`flex items-center gap-2 text-xs px-2 py-1 rounded-lg ${opt === q.correct_answer ? "bg-green-50 text-green-700 font-medium" : "text-gray-600"}`}
                            >
                              {opt === q.correct_answer && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0" />
                              )}
                              {opt !== q.correct_answer && (
                                <span className="w-3.5 h-3.5 shrink-0" />
                              )}
                              {opt}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() =>
                        remove.mutate(q.id, {
                          onSuccess: () => toast.success("Deleted"),
                        })
                      }
                      className="text-red-300 hover:text-red-500 cursor-pointer shrink-0"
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
