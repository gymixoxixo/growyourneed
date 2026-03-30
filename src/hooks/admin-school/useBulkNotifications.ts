import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface BulkNotification {
  id: string;
  title: string;
  message: string;
  channel: string;
  target_audience: string;
  recipient_count: number;
  delivered_count: number;
  failed_count: number;
  status: string;
  scheduled_at: string | null;
  sent_at: string | null;
  created_by: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateBulkNotificationPayload {
  title: string;
  message: string;
  channel?: string;
  target_audience?: string;
  scheduled_at?: string;
}

export function useBulkNotifications(filters?: { status?: string; channel?: string }) {
  return useQuery({
    queryKey: ['bulk-notifications', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.channel) params.set('channel', filters.channel);
      const q = params.toString();
      const { data } = await apiClient.get(`/bulk-notifications${q ? `?${q}` : ''}`);
      return data.data as BulkNotification[];
    },
  });
}

export function useCreateBulkNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBulkNotificationPayload) => {
      const { data } = await apiClient.post('/bulk-notifications', payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bulk-notifications'] }),
  });
}

export function useUpdateBulkNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateBulkNotificationPayload>) => {
      const { data } = await apiClient.put(`/bulk-notifications/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bulk-notifications'] }),
  });
}

export function useDeleteBulkNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/bulk-notifications/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bulk-notifications'] }),
  });
}

export function useSendBulkNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`/bulk-notifications/${id}/send`);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bulk-notifications'] }),
  });
}
