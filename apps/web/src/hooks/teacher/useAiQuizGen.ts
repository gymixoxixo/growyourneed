import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface QuizQuestion {
  id: string;
  teacher_id: string;
  school_id: string;
  title: string;
  subject: string;
  grade_level: string;
  question: string;
  options_json: string;
  correct_answer: string;
  explanation: string | null;
  difficulty: "easy" | "medium" | "hard";
  created_at: string;
}

interface GenerateQuizPayload {
  subject: string;
  grade_level: string;
  topic: string;
  num_questions?: number;
  difficulty?: "easy" | "medium" | "hard";
}

export function useAiQuizzes() {
  return useQuery({
    queryKey: ["ai-quiz-gen"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: QuizQuestion[];
      }>("/teacher/ai-quiz-gen");
      return data.data ?? [];
    },
  });
}

export function useGenerateQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GenerateQuizPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: QuizQuestion[];
      }>("/teacher/ai-quiz-gen/generate", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-quiz-gen"] }),
  });
}

export function useDeleteQuizQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/ai-quiz-gen/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-quiz-gen"] }),
  });
}
