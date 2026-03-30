import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { ClassRecord, CreateClassPayload, UpdateClassPayload } from '../../types';

export function useClasses() {
  return useQuery<ClassRecord[]>({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data } = await apiClient.get('/classes');
      return data.data;
    },
  });
}

export function useCreateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cls: CreateClassPayload) => {
      const { data } = await apiClient.post('/classes', cls);
      return data.data as ClassRecord;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['classes'] }),
  });
}

export function useUpdateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...cls }: UpdateClassPayload) => {
      const { data } = await apiClient.put(`/classes/${id}`, cls);
      return data.data as ClassRecord;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['classes'] }),
  });
}

export function useDeleteClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/classes/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['classes'] }),
  });
}
