import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { StudyPlan, CreateStudyPlanPayload, UpdateStudyPlanPayload, GenerateStudyPlanPayload } from '../../types';

export function useStudyPlans(filters?: { student_id?: string; status?: string }) {
  return useQuery<StudyPlan[]>({
    queryKey: ['study-plans', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.append('student_id', filters.student_id);
      if (filters?.status) params.append('status', filters.status);
      const query = params.toString();
      const { data } = await apiClient.get(`/study-plans${query ? `?${query}` : ''}`);
      return data.data;
    },
  });
}

export function useStudyPlan(id: string) {
  return useQuery<StudyPlan>({
    queryKey: ['study-plans', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/study-plans/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateStudyPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (plan: CreateStudyPlanPayload) => {
      const { data } = await apiClient.post('/study-plans', plan);
      return data.data as StudyPlan;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study-plans'] }),
  });
}

export function useGenerateStudyPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GenerateStudyPlanPayload) => {
      const { data } = await apiClient.post('/study-plans/generate', payload);
      return data.data as StudyPlan;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study-plans'] }),
  });
}

export function useUpdateStudyPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...plan }: UpdateStudyPlanPayload) => {
      const { data } = await apiClient.put(`/study-plans/${id}`, plan);
      return data.data as StudyPlan;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study-plans'] }),
  });
}

export function useUpdateStudyPlanProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, progress }: { id: string; progress: number }) => {
      const { data } = await apiClient.patch(`/study-plans/${id}/progress`, { progress });
      return data.data as StudyPlan;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study-plans'] }),
  });
}

export function useDeleteStudyPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/study-plans/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study-plans'] }),
  });
}
