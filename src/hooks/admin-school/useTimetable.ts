import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface TimetableSlot {
  id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateTimetableSlotPayload {
  course_id?: string;
  teacher_id?: string;
  room?: string;
  day_of_week: string;
  period: number;
  start_time: string;
  end_time: string;
}

export function useTimetable(filters?: { day_of_week?: string | number; teacher_id?: string; room?: string }) {
  return useQuery({
    queryKey: ['timetable', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.day_of_week !== undefined) params.set('day_of_week', String(filters.day_of_week));
      if (filters?.teacher_id) params.set('teacher_id', filters.teacher_id);
      if (filters?.room) params.set('room', filters.room);
      const q = params.toString();
      const { data } = await apiClient.get(`/timetable${q ? `?${q}` : ''}`);
      return data.data as TimetableSlot[];
    },
  });
}

export function useTimetableGrid() {
  return useQuery({
    queryKey: ['timetable-grid'],
    queryFn: async () => {
      const { data } = await apiClient.get('/timetable/grid/view');
      return data.data as Record<string, TimetableSlot[]>;
    },
  });
}

export function useCreateTimetableSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTimetableSlotPayload) => {
      const { data } = await apiClient.post('/timetable', payload);
      return data.data as TimetableSlot;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-grid'] });
    },
  });
}

export function useUpdateTimetableSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateTimetableSlotPayload>) => {
      const { data } = await apiClient.put(`/timetable/${id}`, payload);
      return data.data as TimetableSlot;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-grid'] });
    },
  });
}

export function useDeleteTimetableSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/timetable/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-grid'] });
    },
  });
}
