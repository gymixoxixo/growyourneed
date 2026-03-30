import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface StandardMastery {
  course_id: string;
  course_name: string | null;
  avg_score: number | null;
  mastery_level:
    | "mastered"
    | "proficient"
    | "developing"
    | "needs-improvement"
    | "not-started";
  grade_count: number;
}

export function useStudentStandards() {
  return useQuery<StandardMastery[]>({
    queryKey: ["student-standards"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StandardMastery[];
      }>("/student/standards");
      return data.data ?? [];
    },
  });
}
