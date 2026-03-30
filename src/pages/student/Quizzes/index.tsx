import { BarChart2, CheckCircle, CheckSquare, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useQuizResults,
  useQuizzes,
  useSubmitQuizAttempt,
} from "../../../hooks/student/useStudentQuizzes";

interface QuizQuestion {
  question: string;
  options: string[];
  explanation?: string | null;
}

interface Quiz {
  id: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  questions: QuizQuestion[];
  question_count: number;
  created_at: string;
}

interface QuizAttempt {
  id: string;
  quiz_id: string;
  quiz_title: string | null;
  student_id: string;
  answers_json: string;
  score: number;
  total_questions: number;
  completed_at: string;
  school_id: string;
}

interface SubmitResult {
  score: number;
  total_questions: number;
  percentage: number;
  feedback: {
    question: string;
    your_answer: number | null;
    correct_index: number;
    correct: boolean;
    explanation: string | null;
  }[];
}

const difficultyColors: Record<string, string> = {
  easy: "bg-green-100 text-green-700",
  medium: "bg-amber-100 text-amber-700",
  hard: "bg-red-100 text-red-700",
};

// ── Quiz Taking UI ────────────────────────────────────────────────────────────

function QuizModal({ quiz, onClose }: { quiz: Quiz; onClose: () => void }) {
  const submitAttempt = useSubmitQuizAttempt();
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const questions: QuizQuestion[] = quiz.questions ?? [];

  if (answers.length !== questions.length && questions.length > 0) {
    setAnswers(new Array(questions.length).fill(null));
  }

  const handleSubmit = async () => {
    if (answers.some((a) => a === null)) {
      toast.error("Please answer all questions");
      return;
    }
    try {
      const res = await submitAttempt.mutateAsync({
        quizId: quiz.id,
        answers: answers as number[],
      });
      setResult(res);
    } catch {
      toast.error("Could not submit quiz");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-semibold text-gray-800">{quiz.title}</h3>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${difficultyColors[quiz.difficulty] ?? ""}`}
            >
              {quiz.difficulty}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {result ? (
            <div className="flex flex-col items-center gap-4 py-4">
              <div
                className={`w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold ${result.percentage >= 75 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
              >
                {result.percentage}%
              </div>
              <p className="font-semibold text-gray-800">
                {result.score} / {result.total_questions} correct
              </p>
              <div className="w-full flex flex-col gap-3 mt-2">
                {result.feedback.map((f, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-3 text-sm ${f.correct ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}
                  >
                    <p className="font-medium text-gray-800 mb-1">
                      Q{i + 1}: {f.question}
                    </p>
                    <p className="text-xs">
                      {f.correct
                        ? "✓ Correct"
                        : `✗ Your answer: option ${f.your_answer !== null ? f.your_answer + 1 : "—"}`}
                    </p>
                    {!f.correct && (
                      <p className="text-xs text-green-700 mt-0.5">
                        Correct: option {f.correct_index + 1}
                      </p>
                    )}
                    {f.explanation && (
                      <p className="text-xs text-gray-500 mt-1 italic">
                        {f.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <button
                onClick={onClose}
                className="mt-2 px-5 py-2.5 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {questions.map((q, qi) => (
                <div key={qi}>
                  <p className="font-medium text-sm text-gray-800 mb-2">
                    {qi + 1}. {q.question}
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        onClick={() =>
                          setAnswers((prev) => {
                            const copy = [...prev];
                            copy[qi] = oi;
                            return copy;
                          })
                        }
                        className={`text-start px-4 py-2.5 rounded-xl border text-sm transition-colors cursor-pointer ${
                          answers[qi] === oi
                            ? "bg-sky-100 border-sky-400 text-sky-800 font-medium"
                            : "border-gray-200 hover:border-sky-200 hover:bg-sky-50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={handleSubmit}
                disabled={
                  submitAttempt.isPending || answers.some((a) => a === null)
                }
                className="mt-2 py-2.5 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {submitAttempt.isPending ? "Submitting…" : "Submit Answers"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Available Quizzes View ────────────────────────────────────────────────────

function AvailableView() {
  const { data: quizzes = [], isLoading } = useQuizzes();
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <CheckSquare className="w-5 h-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">Practice Quizzes</h2>
        <span className="text-xs text-gray-400">
          ({quizzes.length} available)
        </span>
      </div>

      {quizzes.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <CheckSquare className="w-10 h-10 text-sky-200" />
          <p className="text-sm">No quizzes available yet</p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {quizzes.map((q) => {
          const qCount = q.question_count ?? q.questions?.length ?? 0;
          return (
            <div
              key={q.id}
              className="bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${difficultyColors[q.difficulty] ?? ""}`}
                >
                  {q.difficulty}
                </span>
                <CheckCircle className="w-4 h-4 text-gray-200" />
              </div>
              <h3 className="font-semibold text-sm text-gray-800">{q.title}</h3>
              <p className="text-xs text-gray-500 mt-1">
                {qCount} question{qCount !== 1 ? "s" : ""}
              </p>
              <button
                onClick={() => setActiveQuiz(q)}
                className="mt-4 w-full py-2 rounded-xl bg-sky-50 text-sky-600 text-sm font-medium hover:bg-sky-100 transition-colors cursor-pointer"
              >
                Start Quiz
              </button>
            </div>
          );
        })}
      </div>

      {activeQuiz && (
        <QuizModal quiz={activeQuiz} onClose={() => setActiveQuiz(null)} />
      )}
    </div>
  );
}

// ── Results View ──────────────────────────────────────────────────────────────

function ResultsView() {
  const { data: results = [], isLoading } = useQuizResults();

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <BarChart2 className="w-5 h-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">My Quiz Results</h2>
      </div>

      {results.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <BarChart2 className="w-10 h-10 text-sky-200" />
          <p className="text-sm">No quiz attempts yet</p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-xs">
              <th className="text-start px-4 py-3 font-medium">Quiz</th>
              <th className="text-center px-4 py-3 font-medium">Score</th>
              <th className="text-center px-4 py-3 font-medium">%</th>
              <th className="text-start px-4 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {(results as QuizAttempt[]).map((r) => {
              const pct = Math.round((r.score / r.total_questions) * 100);
              return (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-800">{r.quiz_id}</td>
                  <td className="px-4 py-3 text-center text-gray-700">
                    {r.score}/{r.total_questions}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`font-semibold ${pct >= 75 ? "text-green-600" : pct >= 50 ? "text-amber-600" : "text-red-600"}`}
                    >
                      {pct}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {new Date(r.completed_at).toLocaleDateString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentQuizzes() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "available";
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="h-full">
      {sub === "results" ? <ResultsView /> : <AvailableView />}
    </motion.div>
  );
}
