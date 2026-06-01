import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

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
  submission_id: string | null;
  submission_status: "submitted" | "graded" | "returned" | "late" | null;
  submitted_at: string | null;
  submission_score: number | null;
  submission_feedback: string | null;
  submission_file_url: string | null;
  submission_text_content: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const PARENT_ASSIGNMENTS_QUERY_KEY = ["parent-assignments"] as const;
const PARENT_ASSIGNMENT_LIVE_EVENTS = [
  "assignment:created",
  "assignment:updated",
  "assignment:deleted",
  "submission:created",
  "submission:graded",
] as const;
const PARENT_ASSIGNMENT_LIVE_QUERY_KEYS = [
  PARENT_ASSIGNMENTS_QUERY_KEY,
] as const;

export function getParentAssignmentTaskStatus(
  assignment: ParentChildAssignment,
): "pending" | "submitted" | "graded" | "returned" | "late" {
  return assignment.submission_status ?? "pending";
}

export function isParentAssignmentCompleted(
  assignment: ParentChildAssignment,
): boolean {
  return assignment.submission_status !== null;
}

export function useParentAssignments() {
  useSchoolLiveUpdates(
    PARENT_ASSIGNMENT_LIVE_EVENTS,
    PARENT_ASSIGNMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentChildAssignment[]>({
    queryKey: PARENT_ASSIGNMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChildAssignment[];
      }>("/parent/assignments");
      return data.data ?? [];
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
