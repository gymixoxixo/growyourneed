import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface SchoolEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  start_date: string;
  start_time: string | null;
  end_date: string;
  end_time: string | null;
  location: string | null;
  organizer_id: string | null;
  target_audience: string;
  is_holiday: number;
  color: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateEventPayload {
  title: string;
  description?: string;
  event_type?: string;
  start_date: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  location?: string;
  organizer_id?: string;
  target_audience?: string;
  is_holiday?: boolean;
  color?: string;
}

export function useEvents(filters?: { event_type?: string; month?: number; year?: number; is_holiday?: string }) {
  return useQuery({
    queryKey: ['events', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.event_type) params.set('event_type', filters.event_type);
      if (filters?.month) params.set('month', String(filters.month));
      if (filters?.year) params.set('year', String(filters.year));
      if (filters?.is_holiday) params.set('is_holiday', filters.is_holiday);
      const q = params.toString();
      const { data } = await apiClient.get(`/events${q ? `?${q}` : ''}`);
      return data.data as SchoolEvent[];
    },
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateEventPayload) => {
      const { data } = await apiClient.post('/events', payload);
      return data.data as SchoolEvent;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateEventPayload>) => {
      const { data } = await apiClient.put(`/events/${id}`, payload);
      return data.data as SchoolEvent;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/events/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  });
}
