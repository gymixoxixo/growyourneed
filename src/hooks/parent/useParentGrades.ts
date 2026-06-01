import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

const PARENT_GRADES_QUERY_KEY = ["parent-grades"] as const;
const GRADES_LIVE_EVENTS = [
  "grade:created",
  "grade:updated",
  "grade:deleted",
  "grade:published",
  "grade:finalized",
  "grade:reopened",
] as const;
const PARENT_GRADES_LIVE_QUERY_KEYS = [PARENT_GRADES_QUERY_KEY] as const;

export interface ParentChildGrade {
  id: string;
  student_id: string;
  student_name: string | null;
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

export function useParentGrades() {
  useSchoolLiveUpdates(GRADES_LIVE_EVENTS, PARENT_GRADES_LIVE_QUERY_KEYS);

  return useQuery<ParentChildGrade[]>({
    queryKey: PARENT_GRADES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChildGrade[];
      }>("/parent/grades");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

