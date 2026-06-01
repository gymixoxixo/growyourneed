import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentGrade {
  id: string;
  student_id: string;
  course_id: string;
  course_name: string | null;
  grade_category_id?: string | null;
  category_name?: string | null;
  grade: string;
  score: number | null;
  weight?: number | null;
  semester: string | null;
  comments: string | null;
  publish_status?: "published" | "finalized";
  published_at?: string | null;
  finalized_at?: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useStudentGrades() {
  return useQuery<StudentGrade[]>({
    queryKey: ["student-grades"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/grades");
      return (data.data ?? []) as StudentGrade[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
