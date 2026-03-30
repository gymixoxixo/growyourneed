import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface FeeStructure {
  id: string;
  name: string;
  grade: string;
  amount: number;
  frequency: string;
  category: string;
  academic_year: string;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateFeeStructurePayload {
  name: string;
  grade?: string;
  amount: number;
  frequency?: string;
  category?: string;
  academic_year?: string;
  status?: string;
}

export function useFeeStructures(filters?: { grade?: string; category?: string; academic_year?: string; status?: string }) {
  return useQuery({
    queryKey: ['fee-structures', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.grade) params.set('grade', filters.grade);
      if (filters?.category) params.set('category', filters.category);
      if (filters?.academic_year) params.set('academic_year', filters.academic_year);
      if (filters?.status) params.set('status', filters.status);
      const q = params.toString();
      const { data } = await apiClient.get(`/fee-structures${q ? `?${q}` : ''}`);
      return data.data as FeeStructure[];
    },
  });
}

export function useCreateFeeStructure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateFeeStructurePayload) => {
      const { data } = await apiClient.post('/fee-structures', payload);
      return data.data as FeeStructure;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fee-structures'] }),
  });
}

export function useUpdateFeeStructure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateFeeStructurePayload & { status: string }>) => {
      const { data } = await apiClient.put(`/fee-structures/${id}`, payload);
      return data.data as FeeStructure;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fee-structures'] }),
  });
}

export function useDeleteFeeStructure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/fee-structures/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fee-structures'] }),
  });
}
