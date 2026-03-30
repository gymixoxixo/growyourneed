import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { CollaborationRoom, CreateCollaborationPayload, UpdateCollaborationPayload } from '../../types';

export function useCollaborationRooms(filters?: { status?: string }) {
  return useQuery<CollaborationRoom[]>({
    queryKey: ['collaboration', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.append('status', filters.status);
      const query = params.toString();
      const { data } = await apiClient.get(`/collaboration${query ? `?${query}` : ''}`);
      return data.data;
    },
  });
}

export function useCollaborationRoom(id: string) {
  return useQuery<CollaborationRoom>({
    queryKey: ['collaboration', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/collaboration/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (room: CreateCollaborationPayload) => {
      const { data } = await apiClient.post('/collaboration', room);
      return data.data as CollaborationRoom;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['collaboration'] }),
  });
}

export function useUpdateCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...room }: UpdateCollaborationPayload) => {
      const { data } = await apiClient.put(`/collaboration/${id}`, room);
      return data.data as CollaborationRoom;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['collaboration'] }),
  });
}

export function useJoinCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch(`/collaboration/${id}/join`);
      return data.data as CollaborationRoom;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['collaboration'] }),
  });
}

export function useLeaveCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch(`/collaboration/${id}/leave`);
      return data.data as CollaborationRoom;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['collaboration'] }),
  });
}

export function useDeleteCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/collaboration/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['collaboration'] }),
  });
}
