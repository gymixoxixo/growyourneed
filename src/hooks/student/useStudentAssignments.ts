import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type StudentAssignmentSubmissionStatus =
  | "submitted"
  | "graded"
  | "returned"
  | "late";

export interface StudentAssignment {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: "pending" | StudentAssignmentSubmissionStatus;
  assignment_status: "active" | "closed" | "draft";
  submission_id: string | null;
  submission_status: StudentAssignmentSubmissionStatus | null;
  submitted_at: string | null;
  submission_score: number | null;
  submission_feedback: string | null;
  submission_file_url: string | null;
  submission_text_content: string | null;
  school_id: string;
  created_at: string;
}

export interface StudentSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  text_content: string | null;
  submitted_at: string;
  status: StudentAssignmentSubmissionStatus;
  score: number | null;
  feedback: string | null;
  school_id: string;
}

export interface StudentAssignmentSubmissionInput {
  assignmentId: string;
  textContent?: string;
  file?: File;
}

const STUDENT_ASSIGNMENTS_QUERY_KEY = ["student-assignments"] as const;
const STUDENT_ASSIGNMENT_LIVE_EVENTS = [
  "assignment:created",
  "assignment:updated",
  "assignment:deleted",
  "submission:created",
  "submission:graded",
] as const;
const STUDENT_ASSIGNMENT_LIVE_QUERY_KEYS = [
  STUDENT_ASSIGNMENTS_QUERY_KEY,
] as const;

export function isStudentAssignmentCompleted(
  assignment: StudentAssignment,
): boolean {
  return assignment.submission_status !== null;
}

export function useStudentAssignments() {
  useSchoolLiveUpdates(
    STUDENT_ASSIGNMENT_LIVE_EVENTS,
    STUDENT_ASSIGNMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentAssignment[]>({
    queryKey: STUDENT_ASSIGNMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StudentAssignment[];
      }>("/student/assignments");
      return data.data ?? [];
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useSubmitStudentAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      textContent,
      file,
    }: StudentAssignmentSubmissionInput) => {
      const formData = new FormData();
      const trimmedText = textContent?.trim();
      if (trimmedText) {
        formData.append("text_content", trimmedText);
      }
      if (file) {
        formData.append("file", file);
      }

      const { data } = await apiClient.post<{
        status: string;
        data: StudentSubmission;
      }>(`/student/assignments/${assignmentId}/submissions`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: STUDENT_ASSIGNMENTS_QUERY_KEY,
      });
    },
  });
}
