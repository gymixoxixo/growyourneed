import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import apiClient from '../../lib/api-client';
import type { Backup, IntegrationStatus } from '../../types';

export function useSystemSettings() {
  return useQuery({
    queryKey: ['system-settings'],
    queryFn: async () => {
      const { data } = await apiClient.get('/system');
      const obj: Record<string, string> = {};
      (data.data || []).forEach((s: { key: string; value: string }) => { obj[s.key] = s.value; });
      return obj;
    },
  });
}

export function useUpdateSystemSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: { key: string; value: string }[]) => {
      await apiClient.post('/system', { settings });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      toast.success('System settings saved');
    },
  });
}

// ── Backup hooks ──────────────────────────────

export function useBackups() {
  return useQuery<Backup[]>({
    queryKey: ['backups'],
    queryFn: async () => {
      const { data } = await apiClient.get('/data/backups');
      return data.data;
    },
  });
}

export function useCreateBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post('/data/backups');
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
    },
  });
}

export function useDeleteBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/data/backups/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
      toast.success('Backup deleted');
    },
    onError: () => toast.error('Failed to delete backup'),
  });
}

// ── Integration status hook ───────────────────

export function useIntegrations() {
  return useQuery<IntegrationStatus[]>({
    queryKey: ['integrations'],
    queryFn: async () => {
      const { data } = await apiClient.get('/data/integrations');
      return data.data;
    },
  });
}
