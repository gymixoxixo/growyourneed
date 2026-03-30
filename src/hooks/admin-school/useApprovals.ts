import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import toast from 'react-hot-toast';
import type { Approval, ApiError } from '../../types';

export function useApprovals() {
  return useQuery<Approval[]>({
    queryKey: ['approvals'],
    queryFn: async () => {
      const { data } = await apiClient.get('/approvals');
      return data.data;
    },
  });
}

export function useApproveItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ entity_type, entity_id }: { entity_type: string; entity_id: string }) => {
      const { data } = await apiClient.post('/approvals', { entity_type, entity_id, action: 'approve' });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      toast.success('Item approved');
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || 'Approval failed');
    },
  });
}

export function useRejectItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ entity_type, entity_id }: { entity_type: string; entity_id: string }) => {
      const { data } = await apiClient.post('/approvals', { entity_type, entity_id, action: 'reject' });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      toast.success('Item rejected');
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || 'Rejection failed');
    },
  });
}
