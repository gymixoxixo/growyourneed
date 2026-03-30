import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface QuizQuestion {
  question: string;
  options: string[];
  explanation?: string | null;
}

interface PracticeQuiz {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  questions: QuizQuestion[];
  question_count: number;
  difficulty: "easy" | "medium" | "hard";
  school_id: string;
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

interface QuizFeedbackItem {
  question: string;
  your_answer: number | null;
  correct_index: number;
  correct: boolean;
  explanation: string | null;
}

interface QuizAttemptResult {
  id: string;
  score: number;
  total_questions: number;
  percentage: number;
  feedback: QuizFeedbackItem[];
}

interface SubmitAttemptPayload {
  quizId: string;
  answers: number[];
}

export function useQuizzes(courseId?: string) {
  return useQuery<PracticeQuiz[]>({
    queryKey: ["student-quizzes", courseId],
    queryFn: async () => {
      const params = courseId ? `?course_id=${courseId}` : "";
      const { data } = await apiClient.get<{
        status: string;
        data: PracticeQuiz[];
      }>(`/student/quizzes${params}`);
      return data.data ?? [];
    },
  });
}

export function useQuizResults() {
  return useQuery<QuizAttempt[]>({
    queryKey: ["student-quiz-results"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: QuizAttempt[];
      }>("/student/quizzes/results");
      return data.data ?? [];
    },
  });
}

export function useSubmitQuizAttempt() {
  const queryClient = useQueryClient();
  return useMutation<QuizAttemptResult, Error, SubmitAttemptPayload>({
    mutationFn: async ({ quizId, answers }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: QuizAttemptResult;
      }>(`/student/quizzes/${quizId}/attempt`, { answers });
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-quiz-results"] }),
  });
}
