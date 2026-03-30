import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface HostelRoom {
  id: string;
  building_name: string;
  room_number: string;
  floor: number;
  room_type: string;
  capacity: number;
  occupied: number;
  gender: string;
  amenities: string;
  monthly_fee: number;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface HostelAllocation {
  id: string;
  room_id: string;
  student_id: string;
  bed_number: string;
  check_in: string;
  check_out: string | null;
  meal_plan: string;
  status: string;
  school_id: string;
  created_at: string;
  // joined fields
  building_name?: string;
  room_number?: string;
  student_name?: string;
}

export interface CreateHostelRoomPayload {
  building_name: string;
  room_number: string;
  floor?: number;
  room_type?: string;
  capacity?: number;
  gender?: string;
  amenities?: string;
  monthly_fee?: number;
  status?: string;
}

export interface CreateHostelAllocationPayload {
  room_id: string;
  student_id: string;
  bed_number?: string;
  check_in: string;
  meal_plan?: string;
}

export function useHostelRooms(filters?: { building_name?: string; status?: string; gender?: string }) {
  return useQuery({
    queryKey: ['hostel-rooms', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.building_name) params.set('building_name', filters.building_name);
      if (filters?.status) params.set('status', filters.status);
      if (filters?.gender) params.set('gender', filters.gender);
      const q = params.toString();
      const { data } = await apiClient.get(`/hostel/rooms${q ? `?${q}` : ''}`);
      return data.data as HostelRoom[];
    },
  });
}

export function useCreateHostelRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHostelRoomPayload) => {
      const { data } = await apiClient.post('/hostel/rooms', payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hostel-rooms'] }),
  });
}

export function useUpdateHostelRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateHostelRoomPayload>) => {
      const { data } = await apiClient.put(`/hostel/rooms/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hostel-rooms'] }),
  });
}

export function useDeleteHostelRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/hostel/rooms/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hostel-rooms'] }),
  });
}

export function useHostelAllocations() {
  return useQuery({
    queryKey: ['hostel-allocations'],
    queryFn: async () => {
      const { data } = await apiClient.get('/hostel/allocations');
      return data.data as HostelAllocation[];
    },
  });
}

export function useCreateHostelAllocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHostelAllocationPayload) => {
      const { data } = await apiClient.post('/hostel/allocations', payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hostel-allocations'] });
      qc.invalidateQueries({ queryKey: ['hostel-rooms'] });
      qc.invalidateQueries({ queryKey: ['hostel-stats'] });
    },
  });
}

export function useVacateHostelAllocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(`/hostel/allocations/${id}/vacate`);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hostel-allocations'] });
      qc.invalidateQueries({ queryKey: ['hostel-rooms'] });
      qc.invalidateQueries({ queryKey: ['hostel-stats'] });
    },
  });
}

export function useHostelStats() {
  return useQuery({
    queryKey: ['hostel-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/hostel/stats');
      return data.data as {
        total_rooms: number;
        total_beds: number;
        occupied_beds: number;
        active_allocations: number;
      };
    },
  });
}
