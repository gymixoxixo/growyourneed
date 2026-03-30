import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Payroll, CreatePayrollPayload, UpdatePayrollPayload, Recruitment, CreateRecruitmentPayload, UpdateRecruitmentPayload } from '../../types';

export function usePayroll() {
  return useQuery<Payroll[]>({
    queryKey: ['payroll'],
    queryFn: async () => {
      const { data } = await apiClient.get('/payroll');
      return data.data;
    },
  });
}

export function useCreatePayroll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payroll: CreatePayrollPayload) => {
      const { data } = await apiClient.post('/payroll', payroll);
      return data.data as Payroll;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payroll'] }),
  });
}

export function useUpdatePayroll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payroll }: UpdatePayrollPayload) => {
      const { data } = await apiClient.put(`/payroll/${id}`, payroll);
      return data.data as Payroll;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payroll'] }),
  });
}

export function useDeletePayroll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/payroll/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payroll'] }),
  });
}

export function useHRRecruitment() {
  return useQuery<Recruitment[]>({
    queryKey: ['recruitment'],
    queryFn: async () => {
      const { data } = await apiClient.get('/recruitment');
      return data.data;
    },
  });
}

export function useCreateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (job: CreateRecruitmentPayload) => {
      const { data } = await apiClient.post('/recruitment', job);
      return data.data as Recruitment;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recruitment'] }),
  });
}

export function useUpdateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...job }: UpdateRecruitmentPayload) => {
      const { data } = await apiClient.put(`/recruitment/${id}`, job);
      return data.data as Recruitment;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recruitment'] }),
  });
}

export function useDeleteJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/recruitment/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recruitment'] }),
  });
}
