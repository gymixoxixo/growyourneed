import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentChildGrade {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  grade: string;
  score: number | null;
  semester: string | null;
  comments: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useParentGrades() {
  return useQuery<ParentChildGrade[]>({
    queryKey: ["parent-grades"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChildGrade[];
      }>("/parent/grades");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

