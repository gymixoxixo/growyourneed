import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface Asset {
  id: string;
  name: string;
  asset_tag: string;
  category: string;
  brand: string;
  model: string;
  serial_number: string;
  purchase_date: string;
  purchase_cost: number;
  warranty_expiry: string;
  condition: string;
  assigned_to: string | null;
  assigned_to_name: string | null;
  location: string;
  status: string;
  notes: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateAssetPayload {
  name: string;
  asset_tag?: string;
  category?: string;
  brand?: string;
  model?: string;
  serial_number?: string;
  purchase_date?: string;
  purchase_cost?: number;
  warranty_expiry?: string;
  condition?: string;
  location?: string;
  status?: string;
  notes?: string;
}

export function useAssets(filters?: { category?: string; status?: string; condition?: string }) {
  return useQuery({
    queryKey: ['assets', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.category) params.set('category', filters.category);
      if (filters?.status) params.set('status', filters.status);
      if (filters?.condition) params.set('condition', filters.condition);
      const q = params.toString();
      const { data } = await apiClient.get(`/assets${q ? `?${q}` : ''}`);
      return data.data as Asset[];
    },
  });
}

export function useCreateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAssetPayload) => {
      const { data } = await apiClient.post('/assets', payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assets'] }),
  });
}

export function useUpdateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateAssetPayload>) => {
      const { data } = await apiClient.put(`/assets/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assets'] }),
  });
}

export function useDeleteAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/assets/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assets'] }),
  });
}

export function useAssignAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, assigned_to, assigned_to_name }: { id: string; assigned_to: string; assigned_to_name: string }) => {
      const { data } = await apiClient.post(`/assets/${id}/assign`, { assigned_to, assigned_to_name });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assets'] });
      qc.invalidateQueries({ queryKey: ['asset-stats'] });
    },
  });
}

export function useUnassignAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`/assets/${id}/unassign`);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assets'] });
      qc.invalidateQueries({ queryKey: ['asset-stats'] });
    },
  });
}

export function useAssetStats() {
  return useQuery({
    queryKey: ['asset-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/assets/stats/summary');
      return data.data as {
        total_assets: number;
        assigned_assets: number;
        total_value: number;
        by_category: Array<{ category: string; count: number }>;
      };
    },
  });
}
