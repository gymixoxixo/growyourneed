import type { ComponentType, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart2,
  CheckCircle,
  CheckSquare,
  Clock,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentPracticeQuiz,
  StudentQuizAttempt,
  StudentQuizAttemptResult,
  StudentQuizDifficulty,
  StudentQuizQuestion,
} from "../../../hooks/student/useStudentQuizzes";
import {
  useQuizResults,
  useQuizzes,
  useSubmitQuizAttempt,
} from "../../../hooks/student/useStudentQuizzes";

const DIFFICULTY_STYLES: Record<StudentQuizDifficulty, string> = {
  easy: "bg-emerald-50 text-emerald-700 border-emerald-100",
  medium: "bg-amber-50 text-amber-700 border-amber-100",
  hard: "bg-red-50 text-red-700 border-red-100",
};

function PageShell({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-6xl space-y-5">{children}</div>
    </motion.div>
  );
}

function Header({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 shadow-sm">
        {icon}
      </div>
      <div>
        <h1 className="text-lg font-black text-gray-900">{title}</h1>
        <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>
      </div>
    </div>
  );
}

function ErrorState({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-black text-slate-950">
        {t("student.quizzes.error_title", "Quizzes unavailable")}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
        {t(
          "student.quizzes.error_description",
          "Your quiz data could not be loaded right now.",
        )}
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={isFetching}
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white py-20 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-300">
        {icon}
      </div>
      <p className="text-sm font-semibold text-gray-600">{title}</p>
      <p className="mt-1 text-xs text-gray-400">{description}</p>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="h-44 animate-pulse rounded-2xl border border-gray-100 bg-white"
        />
      ))}
    </div>
  );
}

function difficultyLabel(
  difficulty: StudentQuizDifficulty,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<StudentQuizDifficulty, string> = {
    easy: t("student.quizzes.difficulty.easy", "Easy"),
    medium: t("student.quizzes.difficulty.medium", "Medium"),
    hard: t("student.quizzes.difficulty.hard", "Hard"),
  };
  return labels[difficulty];
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function percentageForAttempt(attempt: StudentQuizAttempt) {
  if (attempt.total_questions <= 0) return 0;
  return Math.round((attempt.score / attempt.total_questions) * 100);
}

function toNumericAnswers(answers: Array<number | null>): number[] | null {
  const result: number[] = [];
  for (const answer of answers) {
    if (answer === null) return null;
    result.push(answer);
  }
  return result;
}

function QuizModal({
  quiz,
  onClose,
}: {
  quiz: StudentPracticeQuiz;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const submitAttempt = useSubmitQuizAttempt();
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [result, setResult] = useState<StudentQuizAttemptResult | null>(null);
  const questions: StudentQuizQuestion[] = quiz.questions;
  const allAnswered =
    answers.length === questions.length && answers.every((answer) => answer !== null);

  useEffect(() => {
    setAnswers(Array.from({ length: questions.length }, () => null));
    setResult(null);
  }, [quiz.id, questions.length]);

  async function handleSubmit() {
    const numericAnswers = toNumericAnswers(answers);
    if (!numericAnswers) {
      toast.error(
        t("student.quizzes.answer_all", "Please answer all questions"),
      );
      return;
    }

    try {
      const submitted = await submitAttempt.mutateAsync({
        quizId: quiz.id,
        answers: numericAnswers,
      });
      setResult(submitted);
    } catch {
      toast.error(
        t("student.quizzes.submit_error", "Could not submit quiz"),
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-quiz-modal-title"
    >
      <div className="my-4 w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="student-quiz-modal-title"
              className="truncate text-base font-bold text-gray-900"
            >
              {quiz.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${DIFFICULTY_STYLES[quiz.difficulty]}`}
              >
                {difficultyLabel(quiz.difficulty, t)}
              </span>
              {quiz.course_name ? (
                <span className="text-xs font-medium text-sky-600">
                  {quiz.course_name}
                </span>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-50 hover:text-gray-600"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-6">
          {result ? (
            <div className="flex flex-col items-center gap-4 py-4">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-full text-2xl font-black ${
                  result.percentage >= 75
                    ? "bg-emerald-50 text-emerald-700"
                    : result.percentage >= 50
                      ? "bg-amber-50 text-amber-700"
                      : "bg-red-50 text-red-700"
                }`}
              >
                {result.percentage}%
              </div>
              <p className="font-semibold text-gray-800">
                {t(
                  "student.quizzes.correct_count",
                  "{{score}} / {{total}} correct",
                  {
                    score: result.score,
                    total: result.total_questions,
                  },
                )}
              </p>
              <div className="mt-2 flex w-full flex-col gap-3">
                {result.feedback.map((feedback, index) => (
                  <div
                    key={`${feedback.question}-${index}`}
                    className={`rounded-xl border p-3 text-sm ${
                      feedback.correct
                        ? "border-emerald-200 bg-emerald-50"
                        : "border-red-200 bg-red-50"
                    }`}
                  >
                    <p className="mb-1 font-medium text-gray-800">
                      {t("student.quizzes.question_number", "Q{{number}}", {
                        number: index + 1,
                      })}
                      {": "}
                      {feedback.question}
                    </p>
                    <p className="text-xs text-gray-700">
                      {feedback.correct
                        ? t("student.quizzes.correct", "Correct")
                        : t(
                            "student.quizzes.your_answer",
                            "Your answer: option {{option}}",
                            {
                              option:
                                feedback.your_answer !== null
                                  ? feedback.your_answer + 1
                                  : t("common.none", "None"),
                            },
                          )}
                    </p>
                    {!feedback.correct ? (
                      <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                        {t(
                          "student.quizzes.correct_option",
                          "Correct: option {{option}}",
                          { option: feedback.correct_index + 1 },
                        )}
                      </p>
                    ) : null}
                    {feedback.explanation ? (
                      <p className="mt-1 text-xs text-gray-500">
                        {feedback.explanation}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-sky-600"
              >
                {t("common.done", "Done")}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {questions.map((question, questionIndex) => (
                <section key={`${quiz.id}-${questionIndex}`}>
                  <h3 className="mb-2 text-sm font-bold text-gray-800">
                    {t(
                      "student.quizzes.question_heading",
                      "{{number}}. {{question}}",
                      {
                        number: questionIndex + 1,
                        question: question.question,
                      },
                    )}
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {question.options.map((option, optionIndex) => (
                      <button
                        key={`${questionIndex}-${optionIndex}`}
                        type="button"
                        onClick={() =>
                          setAnswers((current) => {
                            const next = [...current];
                            next[questionIndex] = optionIndex;
                            return next;
                          })
                        }
                        className={`rounded-xl border px-4 py-2.5 text-start text-sm transition-colors ${
                          answers[questionIndex] === optionIndex
                            ? "border-sky-400 bg-sky-100 font-semibold text-sky-800"
                            : "border-gray-200 hover:border-sky-200 hover:bg-sky-50"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              <button
                type="button"
                onClick={() => {
                  void handleSubmit();
                }}
                disabled={submitAttempt.isPending || !allAnswered}
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-white transition hover:bg-sky-600 disabled:opacity-60"
              >
                {submitAttempt.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {submitAttempt.isPending
                  ? t("student.quizzes.submitting", "Submitting...")
                  : t("student.quizzes.submit_answers", "Submit Answers")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | string;
  icon: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50">
        {icon}
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function AvailableView() {
  const { t } = useTranslation();
  const {
    data: quizzes = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuizzes();
  const [activeQuiz, setActiveQuiz] = useState<StudentPracticeQuiz | null>(null);

  const stats = useMemo(
    () => ({
      total: quizzes.length,
      easy: quizzes.filter((quiz) => quiz.difficulty === "easy").length,
      hard: quizzes.filter((quiz) => quiz.difficulty === "hard").length,
    }),
    [quizzes],
  );

  return (
    <PageShell>
      <Header
        icon={<CheckSquare className="h-5 w-5 text-white" />}
        title={t("student.quizzes.available_title", "Practice Quizzes")}
        subtitle={t(
          "student.quizzes.available_subtitle",
          "{{count}} available from your active courses",
          { count: quizzes.length },
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label={t("student.quizzes.total", "Available")}
          value={stats.total}
          icon={<CheckCircle className="h-4 w-4 text-sky-500" />}
        />
        <StatCard
          label={t("student.quizzes.easy", "Easy")}
          value={stats.easy}
          icon={<CheckSquare className="h-4 w-4 text-emerald-500" />}
        />
        <StatCard
          label={t("student.quizzes.hard", "Hard")}
          value={stats.hard}
          icon={<AlertTriangle className="h-4 w-4 text-red-500" />}
        />
      </div>

      {isLoading ? (
        <SkeletonGrid />
      ) : isError ? (
        <ErrorState
          isFetching={isFetching}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title={t("student.quizzes.empty_available_title", "No quizzes available")}
          description={t(
            "student.quizzes.empty_available_description",
            "Practice quizzes will appear here when your teachers publish them for active courses.",
          )}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => (
            <article
              key={quiz.id}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:shadow-md"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${DIFFICULTY_STYLES[quiz.difficulty]}`}
                >
                  {difficultyLabel(quiz.difficulty, t)}
                </span>
                <CheckCircle className="h-4 w-4 shrink-0 text-gray-200" />
              </div>
              <h2 className="line-clamp-2 text-sm font-bold text-gray-900">
                {quiz.title}
              </h2>
              <p className="mt-1 truncate text-xs font-medium text-sky-600">
                {quiz.course_name ?? t("student.quizzes.course", "Course")}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                <span>
                  {t("student.quizzes.question_count", "{{count}} question(s)", {
                    count: quiz.question_count,
                  })}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDate(quiz.created_at) ??
                    t("student.quizzes.no_date", "No date")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuiz(quiz)}
                className="mt-4 w-full rounded-xl bg-sky-50 py-2 text-sm font-bold text-sky-700 transition hover:bg-sky-100"
              >
                {t("student.quizzes.start_quiz", "Start Quiz")}
              </button>
            </article>
          ))}
        </div>
      )}

      {activeQuiz ? (
        <QuizModal quiz={activeQuiz} onClose={() => setActiveQuiz(null)} />
      ) : null}
    </PageShell>
  );
}

function ResultsView() {
  const { t } = useTranslation();
  const {
    data: results = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuizResults();

  const stats = useMemo(() => {
    const best = results.reduce(
      (currentBest, attempt) =>
        Math.max(currentBest, percentageForAttempt(attempt)),
      0,
    );
    const average = results.length
      ? Math.round(
          results.reduce(
            (sum, attempt) => sum + percentageForAttempt(attempt),
            0,
          ) / results.length,
        )
      : 0;

    return {
      total: results.length,
      best,
      average,
    };
  }, [results]);

  return (
    <PageShell>
      <Header
        icon={<BarChart2 className="h-5 w-5 text-white" />}
        title={t("student.quizzes.results_title", "My Quiz Results")}
        subtitle={t(
          "student.quizzes.results_subtitle",
          "{{count}} submitted attempt(s)",
          { count: results.length },
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label={t("student.quizzes.attempts", "Attempts")}
          value={stats.total}
          icon={<CheckSquare className="h-4 w-4 text-sky-500" />}
        />
        <StatCard
          label={t("student.quizzes.best", "Best")}
          value={`${stats.best}%`}
          icon={<CheckCircle className="h-4 w-4 text-emerald-500" />}
        />
        <StatCard
          label={t("student.quizzes.average", "Average")}
          value={`${stats.average}%`}
          icon={<BarChart2 className="h-4 w-4 text-indigo-500" />}
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-2xl border border-gray-100 bg-white"
            />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          isFetching={isFetching}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<BarChart2 className="h-6 w-6" />}
          title={t("student.quizzes.empty_results_title", "No quiz attempts yet")}
          description={t(
            "student.quizzes.empty_results_description",
            "Completed practice quizzes will appear here after you submit answers.",
          )}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500">
                <th className="px-4 py-3 text-start font-semibold">
                  {t("student.quizzes.table.quiz", "Quiz")}
                </th>
                <th className="px-4 py-3 text-center font-semibold">
                  {t("student.quizzes.table.score", "Score")}
                </th>
                <th className="px-4 py-3 text-center font-semibold">
                  {t("student.quizzes.table.percent", "%")}
                </th>
                <th className="px-4 py-3 text-start font-semibold">
                  {t("student.quizzes.table.date", "Date")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {results.map((result) => {
                const pct = percentageForAttempt(result);
                return (
                  <tr key={result.id} className="transition hover:bg-gray-50">
                    <td className="max-w-[16rem] truncate px-4 py-3 font-medium text-gray-800">
                      {result.quiz_title ??
                        t("student.quizzes.unknown_quiz", "Quiz")}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-700">
                      {result.score}/{result.total_questions}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`font-bold ${
                          pct >= 75
                            ? "text-emerald-600"
                            : pct >= 50
                              ? "text-amber-600"
                              : "text-red-600"
                        }`}
                      >
                        {pct}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {formatDate(result.completed_at) ??
                        t("student.quizzes.no_date", "No date")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  );
}

export const studentQuizzesViewKeys = ["available", "results"] as const;

type StudentQuizzesViewKey = (typeof studentQuizzesViewKeys)[number];

const studentQuizzesViewKeySet: ReadonlySet<string> = new Set(
  studentQuizzesViewKeys,
);

function isStudentQuizzesViewKey(
  value: string,
): value is StudentQuizzesViewKey {
  return studentQuizzesViewKeySet.has(value);
}

const componentMap: Record<StudentQuizzesViewKey, ComponentType> = {
  available: AvailableView,
  results: ResultsView,
};

export default function StudentQuizzes() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentQuizzesViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentQuizzesViewKey(slug)) {
      navigate("/s/quizzes/available", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
