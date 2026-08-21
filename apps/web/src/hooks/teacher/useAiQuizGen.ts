import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

type QuizDifficulty = "easy" | "medium" | "hard";

interface AiQuizBank {
  id: string;
  teacher_id: string;
  school_id: string;
  course_id: string | null;
  title: string;
  topic: string | null;
  questions_json: string;
  question_count: number;
  difficulty: QuizDifficulty;
  created_at: string;
}

interface StoredQuizQuestion {
  question?: unknown;
  options?: unknown;
  correct_answer?: unknown;
  explanation?: unknown;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  teacher_id: string;
  school_id: string;
  title: string;
  subject: string;
  grade_level: string;
  question: string;
  options_json: string;
  correct_answer: string;
  explanation: string | null;
  difficulty: QuizDifficulty;
  created_at: string;
}

interface GenerateQuizPayload {
  subject: string;
  grade_level: string;
  topic: string;
  num_questions?: number;
  difficulty?: QuizDifficulty;
}

function parseStoredQuestions(quiz: AiQuizBank): StoredQuizQuestion[] {
  const parsed: unknown = JSON.parse(quiz.questions_json);
  if (!Array.isArray(parsed)) {
    throw new Error(`Quiz ${quiz.id} does not contain a valid question array`);
  }
  return parsed as StoredQuizQuestion[];
}

function normalizeQuizQuestion(quiz: AiQuizBank, question: StoredQuizQuestion, index: number) {
  const text = typeof question.question === "string" ? question.question : `Question ${index + 1}`;
  const options = Array.isArray(question.options)
    ? question.options.filter((option): option is string => typeof option === "string")
    : [];
  const correctAnswer =
    typeof question.correct_answer === "string" ? question.correct_answer : (options[0] ?? "");
  const explanation = typeof question.explanation === "string" ? question.explanation : null;

  return {
    correct_answer: correctAnswer,
    created_at: quiz.created_at,
    difficulty: quiz.difficulty,
    explanation,
    grade_level: "",
    id: `${quiz.id}:${index}`,
    options_json: JSON.stringify(options),
    question: text,
    quiz_id: quiz.id,
    school_id: quiz.school_id,
    subject: quiz.topic ?? quiz.title,
    teacher_id: quiz.teacher_id,
    title: quiz.title,
  };
}

function normalizeQuizBank(quiz: AiQuizBank): QuizQuestion[] {
  return parseStoredQuestions(quiz).map((question, index) =>
    normalizeQuizQuestion(quiz, question, index),
  );
}

function getQuizId(id: string) {
  return id.split(":")[0];
}

export function useAiQuizzes() {
  return useQuery({
    queryKey: ["ai-quiz-gen"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AiQuizBank[];
      }>("/teacher/ai-quiz-gen");
      return (data.data ?? []).flatMap(normalizeQuizBank);
    },
  });
}

export function useGenerateQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GenerateQuizPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: AiQuizBank;
      }>("/teacher/ai-quiz-gen/generate", payload);
      return normalizeQuizBank(data.data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-quiz-gen"] }),
  });
}

export function useDeleteQuizQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/ai-quiz-gen/${getQuizId(id)}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-quiz-gen"] }),
  });
}
