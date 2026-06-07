import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentPracticeQuiz,
  StudentQuizAttempt,
  StudentQuizAttemptListResponse,
  StudentQuizAttemptResponse,
  StudentQuizAttemptResult,
  StudentQuizListResponse,
} from "../../../shared/student-quizzes";
import apiClient from "../../lib/api-client";

export type {
  StudentPracticeQuiz,
  StudentQuizAttempt,
  StudentQuizAttemptCreatePayload,
  StudentQuizAttemptListResponse,
  StudentQuizAttemptResponse,
  StudentQuizAttemptResult,
  StudentQuizDifficulty,
  StudentQuizFeedbackItem,
  StudentQuizListResponse,
  StudentQuizQuestion,
} from "../../../shared/student-quizzes";

export interface StudentQuizFilters {
  courseId?: string;
}

export interface SubmitAttemptPayload {
  quizId: string;
  answers: number[];
}

export const STUDENT_QUIZZES_QUERY_KEY = ["student-quizzes"] as const;
export const STUDENT_QUIZ_RESULTS_QUERY_KEY = [
  "student-quiz-results",
] as const;

function compareStudentQuizAttempts(
  left: StudentQuizAttempt,
  right: StudentQuizAttempt,
) {
  const leftTime = Date.parse(left.completed_at);
  const rightTime = Date.parse(right.completed_at);
  if (!Number.isNaN(leftTime) && !Number.isNaN(rightTime)) {
    const timeDelta = rightTime - leftTime;
    if (timeDelta !== 0) return timeDelta;
  }

  const dateDelta = right.completed_at.localeCompare(left.completed_at);
  if (dateDelta !== 0) return dateDelta;
  return right.id.localeCompare(left.id);
}

function toStudentQuizAttempt(
  attemptResult: StudentQuizAttemptResult,
): StudentQuizAttempt {
  return {
    id: attemptResult.id,
    quiz_id: attemptResult.quiz_id,
    quiz_title: attemptResult.quiz_title,
    student_id: attemptResult.student_id,
    answers_json: attemptResult.answers_json,
    score: attemptResult.score,
    total_questions: attemptResult.total_questions,
    completed_at: attemptResult.completed_at,
    school_id: attemptResult.school_id,
  };
}

function upsertStudentQuizAttempt(
  currentAttempts: StudentQuizAttempt[] | undefined,
  attemptResult: StudentQuizAttemptResult,
) {
  const attempt = toStudentQuizAttempt(attemptResult);
  const existingAttempts = currentAttempts ?? [];
  return [
    attempt,
    ...existingAttempts.filter((item) => item.id !== attempt.id),
  ].sort(compareStudentQuizAttempts);
}

export function useQuizzes(filters: StudentQuizFilters = {}) {
  return useQuery<StudentPracticeQuiz[]>({
    queryKey: [
      ...STUDENT_QUIZZES_QUERY_KEY,
      filters.courseId ?? null,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentQuizListResponse>(
        "/student/quizzes",
        {
          params: {
            course_id: filters.courseId,
          },
        },
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useQuizResults() {
  return useQuery<StudentQuizAttempt[]>({
    queryKey: STUDENT_QUIZ_RESULTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentQuizAttemptListResponse>(
          "/student/quizzes/results",
        );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSubmitQuizAttempt() {
  const queryClient = useQueryClient();

  return useMutation<
    StudentQuizAttemptResponse["data"],
    Error,
    SubmitAttemptPayload
  >({
    mutationFn: async ({ quizId, answers }) => {
      const { data } = await apiClient.post<StudentQuizAttemptResponse>(
        `/student/quizzes/${quizId}/attempt`,
        { answers },
      );
      return data.data;
    },
    onSuccess: (attemptResult) => {
      queryClient.setQueryData<StudentQuizAttempt[]>(
        STUDENT_QUIZ_RESULTS_QUERY_KEY,
        (currentAttempts) =>
          upsertStudentQuizAttempt(currentAttempts, attemptResult),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_QUIZ_RESULTS_QUERY_KEY,
      });
    },
  });
}
