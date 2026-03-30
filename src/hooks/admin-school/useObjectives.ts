import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Objective, CreateObjectivePayload, UpdateObjectivePayload } from '../../types';

export function useObjectives() {
  return useQuery<Objective[]>({
    queryKey: ['objectives'],
    queryFn: async () => {
      const { data } = await apiClient.get('/objectives');
      return data.data;
    },
  });
}

export function useCreateObjective() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (objective: CreateObjectivePayload) => {
      const { data } = await apiClient.post('/objectives', objective);
      return data.data as Objective;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['objectives'] }),
  });
}

export function useUpdateObjective() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...objective }: UpdateObjectivePayload) => {
      const { data } = await apiClient.put(`/objectives/${id}`, objective);
      return data.data as Objective;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['objectives'] }),
  });
}

export function useDeleteObjective() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/objectives/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['objectives'] }),
  });
}
