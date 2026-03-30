import { useQuery } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export function useActivityLogs() {
  return useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => {
      const { data } = await apiClient.get('/all-logs');
      return data.data;
    },
  });
}

export function useRecentLogs() {
  return useQuery({
    queryKey: ['recent-logs'],
    queryFn: async () => {
      const { data } = await apiClient.get('/recent');
      return data.data;
    },
  });
}

export function useExportLogs() {
  return useQuery({
    queryKey: ['export-history'],
    queryFn: async () => {
      const { data } = await apiClient.get('/exports/history');
      return data.data;
    },
  });
}
