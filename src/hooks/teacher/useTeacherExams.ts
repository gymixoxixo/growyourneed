import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export type ExamResultPublishStatus = "draft" | "published" | "withheld";

export interface Exam {
  id: string;
  title: string;
  course_id: string | null;
  exam_type: string;
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  max_marks: number;
  passing_marks: number;
  status: string;
  instructions: string | null;
  invigilator_id: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ExamResult {
  id: string;
  exam_id: string;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: string;
  publish_status: ExamResultPublishStatus;
  published_at: string | null;
  school_id: string;
  student_name: string | null;
  exam_title: string | null;
  course_id: string | null;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExamAttendee {
  id: string;
  exam_id: string;
  student_id: string;
  student_name: string | null;
  attendance_status: "registered" | "checked_in" | "absent" | "excused";
  seat_number: string | null;
  room: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateExamPayload {
  title: string;
  course_id?: string;
  exam_type?: string;
  date: string;
  start_time: string;
  end_time: string;
  room?: string;
  max_marks?: number;
  passing_marks?: number;
  instructions?: string;
  invigilator_id?: string;
}

export interface CreateExamResultPayload {
  student_id: string;
  marks_obtained: number;
  grade?: string;
  remarks?: string;
  status?: string;
  publish_status?: ExamResultPublishStatus;
}

export interface ExamFilters {
  course_id?: string;
  status?: string;
  exam_type?: string;
}

export function useTeacherExams(filters?: ExamFilters) {
  return useQuery<Exam[]>({
    queryKey: ["teacher-exams", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.course_id) params.set("course_id", filters.course_id);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.exam_type) params.set("exam_type", filters.exam_type);
      const q = params.toString();
      const { data } = await apiClient.get(`/teacher/exams${q ? `?${q}` : ""}`);
      return data.data as Exam[];
    },
  });
}

export function useTeacherExam(id: string) {
  return useQuery<Exam>({
    queryKey: ["teacher-exams", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/exams/${id}`);
      return data.data as Exam;
    },
    enabled: !!id,
  });
}

export function useTeacherExamResults(examId: string) {
  return useQuery<ExamResult[]>({
    queryKey: ["teacher-exam-results", examId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/exams/${examId}/results`);
      return data.data as ExamResult[];
    },
    enabled: !!examId,
  });
}

export function useTeacherExamAttendees(examId: string) {
  return useQuery<ExamAttendee[]>({
    queryKey: ["teacher-exam-attendees", examId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/exams/${examId}/attendees`);
      return data.data as ExamAttendee[];
    },
    enabled: !!examId,
  });
}

export function useCreateTeacherExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateExamPayload) => {
      const { data } = await apiClient.post("/teacher/exams", payload);
      return data.data as Exam;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-exams"] }),
  });
}

export function useUpdateTeacherExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: { id: string } & Partial<CreateExamPayload & { status: string }>) => {
      const { data } = await apiClient.put(`/teacher/exams/${id}`, payload);
      return data.data as Exam;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-exams"] }),
  });
}

export function useDeleteTeacherExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/exams/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-exams"] }),
  });
}

export function useSubmitExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      examId,
      ...payload
    }: CreateExamResultPayload & { examId: string }) => {
      const { data } = await apiClient.post(
        `/teacher/exams/${examId}/results`,
        payload,
      );
      return data.data as ExamResult;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: ["teacher-exam-results", variables.examId],
      });
    },
  });
}

export function useUpdateExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      examId,
      ...payload
    }: { id: string; examId: string } & Partial<CreateExamResultPayload>) => {
      const { data } = await apiClient.put(
        `/teacher/exams/${examId}/results/${id}`,
        payload,
      );
      return data.data as ExamResult;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: ["teacher-exam-results", variables.examId],
      });
    },
  });
}

export function usePublishTeacherExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, examId }: { id: string; examId: string }) => {
      const { data } = await apiClient.patch(
        `/teacher/exams/${examId}/results/${id}/publish`,
      );
      return data.data as ExamResult;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: ["teacher-exam-results", variables.examId],
      });
    },
  });
}

export function useWithholdTeacherExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, examId }: { id: string; examId: string }) => {
      const { data } = await apiClient.patch(
        `/teacher/exams/${examId}/results/${id}/withhold`,
      );
      return data.data as ExamResult;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: ["teacher-exam-results", variables.examId],
      });
    },
  });
}

/** Bulk submit results for an entire class in one operation. */
export function useBulkSubmitExamResults() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      examId,
      results,
    }: {
      examId: string;
      results: CreateExamResultPayload[];
    }) => {
      const submitted = await Promise.all(
        results.map((r) =>
          apiClient
            .post(`/teacher/exams/${examId}/results`, r)
            .then((res) => res.data.data as ExamResult),
        ),
      );
      return submitted;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: ["teacher-exam-results", variables.examId],
      });
    },
  });
}
