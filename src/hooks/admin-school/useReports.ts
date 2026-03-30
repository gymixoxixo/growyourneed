import { useQuery } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { FinancialReportData, AcademicReportData, AuditLog } from '../../types';

export function useFinancialReport() {
  return useQuery<FinancialReportData>({
    queryKey: ['reports', 'financial'],
    queryFn: async () => {
      const { data } = await apiClient.get('/reports/financial');
      return data.data;
    },
  });
}

export function useAcademicReport() {
  return useQuery<AcademicReportData>({
    queryKey: ['reports', 'academic'],
    queryFn: async () => {
      const { data } = await apiClient.get('/reports/academic');
      return data.data;
    },
  });
}

export function useAuditLogs(page = 1, limit = 50) {
  return useQuery<{ total: number; data: AuditLog[] }>({
    queryKey: ['reports', 'audit-logs', page, limit],
    queryFn: async () => {
      const { data } = await apiClient.get(`/reports?page=${page}&limit=${limit}`);
      return { total: data.total, data: data.data };
    },
  });
}
