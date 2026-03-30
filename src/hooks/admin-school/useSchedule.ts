import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { ScheduleEntry, CreateSchedulePayload, UpdateSchedulePayload } from '../../types';

export function useSchedule() {
  return useQuery<ScheduleEntry[]>({
    queryKey: ['schedule'],
    queryFn: async () => {
      const { data } = await apiClient.get('/schedule');
      return data.data;
    },
  });
}

export function useCreateScheduleEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: CreateSchedulePayload) => {
      const { data } = await apiClient.post('/schedule', entry);
      return data.data as ScheduleEntry;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['schedule'] }),
  });
}

export function useUpdateScheduleEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...entry }: UpdateSchedulePayload) => {
      const { data } = await apiClient.put(`/schedule/${id}`, entry);
      return data.data as ScheduleEntry;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['schedule'] }),
  });
}

export function useDeleteScheduleEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/schedule/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['schedule'] }),
  });
}
