import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { WellnessRecord, CreateWellnessPayload, UpdateWellnessPayload } from '../../types';

export function useWellnessRecords(filters?: { student_id?: string; category?: string; severity?: string; resolved?: string }) {
  return useQuery<WellnessRecord[]>({
    queryKey: ['wellness', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.append('student_id', filters.student_id);
      if (filters?.category) params.append('category', filters.category);
      if (filters?.severity) params.append('severity', filters.severity);
      if (filters?.resolved) params.append('resolved', filters.resolved);
      const query = params.toString();
      const { data } = await apiClient.get(`/wellness${query ? `?${query}` : ''}`);
      return data.data;
    },
  });
}

export function useWellnessRecord(id: string) {
  return useQuery<WellnessRecord>({
    queryKey: ['wellness', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/wellness/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateWellnessRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (record: CreateWellnessPayload) => {
      const { data } = await apiClient.post('/wellness', record);
      return data.data as WellnessRecord;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wellness'] }),
  });
}

export function useUpdateWellnessRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...record }: UpdateWellnessPayload) => {
      const { data } = await apiClient.put(`/wellness/${id}`, record);
      return data.data as WellnessRecord;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wellness'] }),
  });
}

export function useResolveWellnessRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch(`/wellness/${id}/resolve`);
      return data.data as WellnessRecord;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wellness'] }),
  });
}

export function useDeleteWellnessRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/wellness/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wellness'] }),
  });
}
