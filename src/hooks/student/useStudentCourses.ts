import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentCourse {
  id: string;
  name: string;
  code: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  description: string | null;
  credits: number;
  status: string;
  school_id: string;
  enrollment_status: string;
  created_at: string;
}

export function useStudentCourses() {
  return useQuery<StudentCourse[]>({
    queryKey: ["student-courses"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/courses");
      return (data.data ?? []) as StudentCourse[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
