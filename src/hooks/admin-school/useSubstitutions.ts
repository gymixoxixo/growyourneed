import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface Substitution {
  id: string;
  original_teacher_id: string;
  substitute_teacher_id: string;
  course_id: string | null;
  date: string;
  start_time: string;
  end_time: string;
  reason: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateSubstitutionPayload {
  original_teacher_id: string;
  substitute_teacher_id: string;
  course_id?: string;
  date: string;
  start_time: string;
  end_time: string;
  reason?: string;
}

export function useSubstitutions(filters?: { date?: string; status?: string; original_teacher_id?: string }) {
  return useQuery({
    queryKey: ['substitutions', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.date) params.set('date', filters.date);
      if (filters?.status) params.set('status', filters.status);
      if (filters?.original_teacher_id) params.set('original_teacher_id', filters.original_teacher_id);
      const q = params.toString();
      const { data } = await apiClient.get(`/substitutions${q ? `?${q}` : ''}`);
      return data.data as Substitution[];
    },
  });
}

export function useCreateSubstitution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSubstitutionPayload) => {
      const { data } = await apiClient.post('/substitutions', payload);
      return data.data as Substitution;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['substitutions'] }),
  });
}

export function useUpdateSubstitution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateSubstitutionPayload & { status: string }>) => {
      const { data } = await apiClient.put(`/substitutions/${id}`, payload);
      return data.data as Substitution;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['substitutions'] }),
  });
}

export function useDeleteSubstitution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/substitutions/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['substitutions'] }),
  });
}
