import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentAssignment,
  StudentAssignmentListResponse,
  StudentSubmissionResponse,
  StudentSubmission,
} from "../../../shared/student-assignments";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentAssignment,
  StudentAssignmentListResponse,
  StudentAssignmentSubmissionCreatePayload,
  StudentAssignmentSubmissionStatus,
  StudentSubmissionResponse,
  StudentSubmission,
} from "../../../shared/student-assignments";

export interface StudentAssignmentSubmissionInput {
  assignmentId: string;
  textContent?: string;
  file?: File;
}

export const STUDENT_ASSIGNMENTS_QUERY_KEY = [
  "student-assignments",
] as const;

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

function applyStudentSubmissionToAssignment(
  assignment: StudentAssignment,
  submission: StudentSubmission,
): StudentAssignment {
  if (assignment.id !== submission.assignment_id) {
    return assignment;
  }

  return {
    ...assignment,
    status: submission.status,
    submission_id: submission.id,
    submission_status: submission.status,
    submitted_at: submission.submitted_at,
    submission_score: submission.score,
    submission_feedback: submission.feedback,
    submission_file_url: submission.file_url,
    submission_text_content: submission.text_content,
  };
}

function updateStudentAssignmentSubmissionCache(
  currentAssignments: StudentAssignment[] | undefined,
  submission: StudentSubmission,
) {
  return currentAssignments?.map((assignment) =>
    applyStudentSubmissionToAssignment(assignment, submission),
  );
}

export function useStudentAssignments() {
  useSchoolLiveUpdates(
    STUDENT_ASSIGNMENT_LIVE_EVENTS,
    STUDENT_ASSIGNMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentAssignment[]>({
    queryKey: STUDENT_ASSIGNMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentAssignmentListResponse>(
          "/student/assignments",
        );
      return data.data;
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useSubmitStudentAssignment() {
  const queryClient = useQueryClient();

  return useMutation<
    StudentSubmission,
    Error,
    StudentAssignmentSubmissionInput
  >({
    mutationFn: async ({ assignmentId, textContent, file }) => {
      const formData = new FormData();
      const trimmedText = textContent?.trim();
      if (trimmedText) {
        formData.append("text_content", trimmedText);
      }
      if (file) {
        formData.append("file", file);
      }

      const { data } = await apiClient.post<StudentSubmissionResponse>(
        `/student/assignments/${assignmentId}/submissions`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data.data;
    },
    onSuccess: (submission) => {
      queryClient.setQueryData<StudentAssignment[]>(
        STUDENT_ASSIGNMENTS_QUERY_KEY,
        (currentAssignments) =>
          updateStudentAssignmentSubmissionCache(
            currentAssignments,
            submission,
          ),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_ASSIGNMENTS_QUERY_KEY,
      });
    },
  });
}
