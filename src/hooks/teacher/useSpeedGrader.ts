import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface SubmissionWithStudent {
  id: string;
  assignment_id: string;
  student_id: string;
  student_name: string;
  student_number: string;
  file_url: string | null;
  text_content: string | null;
  submitted_at: string;
  status: string;
  score: number | null;
  feedback: string | null;
}

interface Annotation {
  id: string;
  submission_id: string;
  teacher_id: string;
  annotation_type: "text" | "voice" | "pointer";
  content: string;
  x_pos: number | null;
  y_pos: number | null;
  rubric_id: string | null;
  score: number | null;
  created_at: string;
}

interface SubmissionDetail {
  submission: SubmissionWithStudent;
  annotations: Annotation[];
}

interface GradePayload {
  submissionId: string;
  score?: number;
  feedback?: string;
  status?: string;
}

interface AnnotationPayload {
  submission_id: string;
  annotation_type: "text" | "voice" | "pointer";
  content: string;
  x_pos?: number;
  y_pos?: number;
  rubric_id?: string;
  score?: number;
}

export function useSpeedGraderSubmissions(assignmentId: string) {
  return useQuery({
    queryKey: ["speed-grader-submissions", assignmentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SubmissionWithStudent[];
      }>(`/teacher/speed-grader/submissions/${assignmentId}`);
      return data.data ?? [];
    },
    enabled: !!assignmentId,
  });
}

export function useSpeedGraderSubmissionDetail(
  assignmentId: string,
  submissionId: string,
) {
  return useQuery({
    queryKey: ["speed-grader-detail", submissionId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SubmissionDetail;
      }>(`/teacher/speed-grader/submissions/${assignmentId}/${submissionId}`);
      return data.data;
    },
    enabled: !!submissionId,
  });
}

export function useGradeSubmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ submissionId, ...payload }: GradePayload) => {
      await apiClient.patch(
        `/teacher/speed-grader/submissions/${submissionId}/grade`,
        payload,
      );
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: ["speed-grader-detail", vars.submissionId],
      });
      qc.invalidateQueries({ queryKey: ["speed-grader-submissions"] });
      qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
    },
  });
}

export function useAddAnnotation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AnnotationPayload) => {
      const { data } = await apiClient.post(
        "/teacher/speed-grader/annotations",
        payload,
      );
      return data.data as { id: string };
    },
    onSuccess: (_data, vars) =>
      qc.invalidateQueries({
        queryKey: ["speed-grader-detail", vars.submission_id],
      }),
  });
}

export function useDeleteAnnotation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/speed-grader/annotations/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["speed-grader-detail"] }),
  });
}
