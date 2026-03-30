import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface ReportCard {
  id: string;
  student_id: string;
  term: string;
  academic_year: string;
  gpa: number | null;
  total_marks: number | null;
  percentage: number | null;
  rank: number | null;
  attendance_percentage: number | null;
  remarks: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateReportCardPayload {
  student_id: string;
  term: string;
  academic_year: string;
  gpa?: number;
  total_marks?: number;
  percentage?: number;
  rank?: number;
  attendance_percentage?: number;
  remarks?: string;
}

export function useReportCards(filters?: { student_id?: string; term?: string; academic_year?: string; status?: string }) {
  return useQuery({
    queryKey: ['report-cards', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set('student_id', filters.student_id);
      if (filters?.term) params.set('term', filters.term);
      if (filters?.academic_year) params.set('academic_year', filters.academic_year);
      if (filters?.status) params.set('status', filters.status);
      const q = params.toString();
      const { data } = await apiClient.get(`/report-cards${q ? `?${q}` : ''}`);
      return data.data as ReportCard[];
    },
  });
}

export function useCreateReportCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateReportCardPayload) => {
      const { data } = await apiClient.post('/report-cards', payload);
      return data.data as ReportCard;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['report-cards'] }),
  });
}

export function useUpdateReportCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateReportCardPayload & { status: string }>) => {
      const { data } = await apiClient.put(`/report-cards/${id}`, payload);
      return data.data as ReportCard;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['report-cards'] }),
  });
}

export function useDeleteReportCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/report-cards/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['report-cards'] }),
  });
}

export function useGenerateReportCards() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { term: string; academic_year: string; student_ids?: string[] }) => {
      const { data } = await apiClient.post('/report-cards/generate', payload);
      return data.data as { generated_count: number; ids: string[] };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['report-cards'] }),
  });
}
