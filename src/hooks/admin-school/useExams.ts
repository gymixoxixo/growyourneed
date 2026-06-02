import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export type ExamResultPublishStatus = 'draft' | 'published' | 'withheld';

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
  attendance_status: 'registered' | 'checked_in' | 'absent' | 'excused';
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

export function useExams(filters?: { course_id?: string; status?: string; exam_type?: string }) {
  return useQuery({
    queryKey: ['exams', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.course_id) params.set('course_id', filters.course_id);
      if (filters?.status) params.set('status', filters.status);
      if (filters?.exam_type) params.set('exam_type', filters.exam_type);
      const q = params.toString();
      const { data } = await apiClient.get(`/exams${q ? `?${q}` : ''}`);
      return data.data as Exam[];
    },
  });
}

export function useExam(id: string) {
  return useQuery({
    queryKey: ['exams', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/exams/${id}`);
      return data.data as Exam;
    },
    enabled: !!id,
  });
}

export function useCreateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateExamPayload) => {
      const { data } = await apiClient.post('/exams', payload);
      return data.data as Exam;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exams'] }),
  });
}

export function useUpdateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateExamPayload & { status: string }>) => {
      const { data } = await apiClient.put(`/exams/${id}`, payload);
      return data.data as Exam;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exams'] }),
  });
}

export function useDeleteExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/exams/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exams'] }),
  });
}

export function useExamResults(examId: string) {
  return useQuery({
    queryKey: ['exam-results', examId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/exams/${examId}/results`);
      return data.data as ExamResult[];
    },
    enabled: !!examId,
  });
}

export function useExamAttendees(examId: string) {
  return useQuery({
    queryKey: ['exam-attendees', examId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/exams/${examId}/attendees`);
      return data.data as ExamAttendee[];
    },
    enabled: !!examId,
  });
}

export function useCreateExamResult(examId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateExamResultPayload) => {
      const { data } = await apiClient.post(`/exams/${examId}/results`, payload);
      return data.data as ExamResult;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exam-results', examId] }),
  });
}

export function useUpdateExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateExamResultPayload>) => {
      const { data } = await apiClient.put(`/exams/results/${id}`, payload);
      return data.data as ExamResult;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exam-results'] }),
  });
}

export function usePublishExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; examId: string }) => {
      const { data } = await apiClient.patch(`/exams/results/${id}/publish`);
      return data.data as ExamResult;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['exam-results', variables.examId] });
    },
  });
}

export function useWithholdExamResult() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; examId: string }) => {
      const { data } = await apiClient.patch(`/exams/results/${id}/withhold`);
      return data.data as ExamResult;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['exam-results', variables.examId] });
    },
  });
}
