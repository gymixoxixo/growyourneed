import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { KPI, CreateKPIPayload, UpdateKPIPayload } from '../../types';

export function useKPIs() {
  return useQuery<KPI[]>({
    queryKey: ['kpis'],
    queryFn: async () => {
      const { data } = await apiClient.get('/kpis');
      return data.data;
    },
  });
}

export function useCreateKPI() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (kpi: CreateKPIPayload) => {
      const { data } = await apiClient.post('/kpis', kpi);
      return data.data as KPI;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kpis'] }),
  });
}

export function useUpdateKPI() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...kpi }: UpdateKPIPayload) => {
      const { data } = await apiClient.put(`/kpis/${id}`, kpi);
      return data.data as KPI;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kpis'] }),
  });
}

export function useDeleteKPI() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/kpis/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kpis'] }),
  });
}
