import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface StudentIdCard {
  id: string;
  student_id: string;
  student_name: string;
  class_name: string;
  photo_url: string;
  card_number: string;
  barcode_data: string;
  qr_data: string;
  issue_date: string;
  expiry_date: string;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateIdCardPayload {
  student_id: string;
  student_name: string;
  class_name?: string;
  photo_url?: string;
  issue_date?: string;
  expiry_date?: string;
}

export function useIdCards(filters?: { status?: string; class_name?: string }) {
  return useQuery({
    queryKey: ['id-cards', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.class_name) params.set('class_name', filters.class_name);
      const q = params.toString();
      const { data } = await apiClient.get(`/id-cards${q ? `?${q}` : ''}`);
      return data.data as StudentIdCard[];
    },
  });
}

export function useCreateIdCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateIdCardPayload) => {
      const { data } = await apiClient.post('/id-cards', payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['id-cards'] }),
  });
}

export function useUpdateIdCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateIdCardPayload & { status: string }>) => {
      const { data } = await apiClient.put(`/id-cards/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['id-cards'] }),
  });
}

export function useDeleteIdCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/id-cards/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['id-cards'] }),
  });
}

export function useBatchGenerateIdCards() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (students: Array<{ student_id: string; student_name: string; class_name?: string; photo_url?: string }>) => {
      const { data } = await apiClient.post('/id-cards/batch', { students });
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['id-cards'] }),
  });
}
