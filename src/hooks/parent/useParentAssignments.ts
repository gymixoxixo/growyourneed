import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentChildAssignment {
  id: string;
  title: string;
  description: string | null;
  course_id: string | null;
  course_name: string | null;
  student_id: string | null;
  student_name: string | null;
  due_date: string | null;
  status: string;
  max_score: number | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useParentAssignments() {
  return useQuery<ParentChildAssignment[]>({
    queryKey: ["parent-assignments"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChildAssignment[];
      }>("/parent/assignments");
      return data.data ?? [];
    },
    staleTime: 3 * 60 * 1000,
  });
}

