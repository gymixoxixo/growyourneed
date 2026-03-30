import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Assignment, CreateAssignmentPayload, UpdateAssignmentPayload } from '../../types';

export function useAssignments() {
  return useQuery<Assignment[]>({
    queryKey: ['assignments'],
    queryFn: async () => {
      const { data } = await apiClient.get('/assignments');
      return data.data;
    },
  });
}

export function useCreateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (assignment: CreateAssignmentPayload) => {
      const { data } = await apiClient.post('/assignments', assignment);
      return data.data as Assignment;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['assignments'] }),
  });
}

export function useUpdateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...assignment }: UpdateAssignmentPayload) => {
      const { data } = await apiClient.put(`/assignments/${id}`, assignment);
      return data.data as Assignment;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['assignments'] }),
  });
}

export function useDeleteAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/assignments/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['assignments'] }),
  });
}
