import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentAssignment {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: string;
  school_id: string;
  created_at: string;
}

export function useStudentAssignments() {
  return useQuery<StudentAssignment[]>({
    queryKey: ["student-assignments"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/assignments");
      return (data.data ?? []) as StudentAssignment[];
    },
    staleTime: 3 * 60 * 1000,
  });
}
