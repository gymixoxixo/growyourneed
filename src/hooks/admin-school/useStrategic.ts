import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Milestone, CreateMilestonePayload, UpdateMilestonePayload } from '../../types';

export function useMilestones() {
  return useQuery<Milestone[]>({
    queryKey: ['milestones'],
    queryFn: async () => {
      const { data } = await apiClient.get('/milestones');
      return data.data;
    },
  });
}

export function useCreateMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (milestone: CreateMilestonePayload) => {
      const { data } = await apiClient.post('/milestones', milestone);
      return data.data as Milestone;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['milestones'] }),
  });
}

export function useUpdateMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...milestone }: UpdateMilestonePayload) => {
      const { data } = await apiClient.put(`/milestones/${id}`, milestone);
      return data.data as Milestone;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['milestones'] }),
  });
}

export function useDeleteMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/milestones/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['milestones'] }),
  });
}

export function useProgress() {
  return useQuery({
    queryKey: ['progress'],
    queryFn: async () => {
      const { data } = await apiClient.get('/progress');
      return data.data;
    },
  });
}
