import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { LeaveRequest, CreateLeavePayload, UpdateLeavePayload, User } from '../../types';

export function useLeaveRequests() {
  return useQuery<LeaveRequest[]>({
    queryKey: ['leave-requests'],
    queryFn: async () => {
      const { data } = await apiClient.get('/leave');
      return data.data;
    },
  });
}

export function useRequestLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (leave: CreateLeavePayload) => {
      const { data } = await apiClient.post('/leave', leave);
      return data.data as LeaveRequest;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
  });
}

export function useUpdateLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...leave }: UpdateLeavePayload) => {
      const { data } = await apiClient.put(`/leave/${id}`, leave);
      return data.data as LeaveRequest;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
  });
}

export function useUpdateLeaveStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data } = await apiClient.patch(`/leave/${id}/status`, { status });
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
  });
}

export function useDeleteLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/leave/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
  });
}

export function useStaffDirectory() {
  return useQuery<User[]>({
    queryKey: ['staff'],
    queryFn: async () => {
      const { data } = await apiClient.get('/users');
      return data.data;
    },
  });
}
