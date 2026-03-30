import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface DisciplineRecord {
  id: string;
  student_id: string;
  incident_type: string;
  category: string;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string;
  date: string;
  parent_notified: number;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface DisciplineStats {
  total: number;
  open: number;
  this_month: number;
  by_category: { category: string; count: number }[];
}

export interface CreateDisciplinePayload {
  student_id: string;
  incident_type?: string;
  category?: string;
  title: string;
  description?: string;
  action_taken?: string;
  reported_by?: string;
  date?: string;
  parent_notified?: boolean;
}

export function useDisciplineRecords(filters?: { student_id?: string; category?: string; status?: string }) {
  return useQuery({
    queryKey: ['discipline', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set('student_id', filters.student_id);
      if (filters?.category) params.set('category', filters.category);
      if (filters?.status) params.set('status', filters.status);
      const q = params.toString();
      const { data } = await apiClient.get(`/discipline${q ? `?${q}` : ''}`);
      return data.data as DisciplineRecord[];
    },
  });
}

export function useCreateDiscipline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateDisciplinePayload) => {
      const { data } = await apiClient.post('/discipline', payload);
      return data.data as DisciplineRecord;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discipline'] });
      qc.invalidateQueries({ queryKey: ['discipline-stats'] });
    },
  });
}

export function useUpdateDiscipline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateDisciplinePayload & { status: string }>) => {
      const { data } = await apiClient.put(`/discipline/${id}`, payload);
      return data.data as DisciplineRecord;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discipline'] });
      qc.invalidateQueries({ queryKey: ['discipline-stats'] });
    },
  });
}

export function useDeleteDiscipline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/discipline/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discipline'] });
      qc.invalidateQueries({ queryKey: ['discipline-stats'] });
    },
  });
}

export function useDisciplineStats() {
  return useQuery({
    queryKey: ['discipline-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/discipline/stats/summary');
      return data.data as DisciplineStats;
    },
  });
}
