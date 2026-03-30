import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface Visitor {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  purpose: string;
  visiting_whom: string | null;
  id_type: string | null;
  id_number: string | null;
  check_in: string;
  check_out: string | null;
  badge_number: string | null;
  vehicle_number: string | null;
  status: string;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface VisitorStats {
  total_today: number;
  currently_in: number;
  checked_out: number;
}

export interface CreateVisitorPayload {
  name: string;
  phone?: string;
  email?: string;
  purpose?: string;
  visiting_whom?: string;
  id_type?: string;
  id_number?: string;
  badge_number?: string;
  vehicle_number?: string;
  notes?: string;
}

export function useVisitors(filters?: { status?: string; date?: string; purpose?: string }) {
  return useQuery({
    queryKey: ['visitors', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.date) params.set('date', filters.date);
      if (filters?.purpose) params.set('purpose', filters.purpose);
      const q = params.toString();
      const { data } = await apiClient.get(`/visitors${q ? `?${q}` : ''}`);
      return data.data as Visitor[];
    },
  });
}

export function useCheckInVisitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateVisitorPayload) => {
      const { data } = await apiClient.post('/visitors', payload);
      return data.data as Visitor;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['visitors'] });
      qc.invalidateQueries({ queryKey: ['visitor-stats'] });
    },
  });
}

export function useCheckOutVisitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(`/visitors/${id}/checkout`);
      return data.data as Visitor;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['visitors'] });
      qc.invalidateQueries({ queryKey: ['visitor-stats'] });
    },
  });
}

export function useUpdateVisitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateVisitorPayload>) => {
      const { data } = await apiClient.put(`/visitors/${id}`, payload);
      return data.data as Visitor;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visitors'] }),
  });
}

export function useDeleteVisitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/visitors/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['visitors'] });
      qc.invalidateQueries({ queryKey: ['visitor-stats'] });
    },
  });
}

export function useVisitorStats() {
  return useQuery({
    queryKey: ['visitor-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/visitors/stats/today');
      return data.data as VisitorStats;
    },
  });
}
