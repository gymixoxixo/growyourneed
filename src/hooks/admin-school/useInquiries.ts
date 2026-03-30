import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Inquiry, CreateInquiryPayload, UpdateInquiryPayload } from '../../types';

export function useInquiries() {
  return useQuery<Inquiry[]>({
    queryKey: ['inquiries'],
    queryFn: async () => {
      const { data } = await apiClient.get('/inquiries');
      return data.data;
    },
  });
}

export function useCreateInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inquiry: CreateInquiryPayload) => {
      const { data } = await apiClient.post('/inquiries', inquiry);
      return data.data as Inquiry;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inquiries'] }),
  });
}

export function useUpdateInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...inquiry }: UpdateInquiryPayload) => {
      const { data } = await apiClient.put(`/inquiries/${id}`, inquiry);
      return data.data as Inquiry;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inquiries'] }),
  });
}

export function useUpdateInquiryStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data } = await apiClient.patch(`/inquiries/${id}/status`, { status });
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inquiries'] }),
  });
}

export function useDeleteInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/inquiries/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inquiries'] }),
  });
}
