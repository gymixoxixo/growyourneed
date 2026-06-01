import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Transportation, CreateTransportationPayload, UpdateTransportationPayload, UpdateTransportationLocationPayload, TransportationAssignment, CreateTransportationAssignmentPayload, UpdateTransportationAssignmentPayload, InventoryItem, CreateInventoryPayload, UpdateInventoryPayload, Building, CreateBuildingPayload, UpdateBuildingPayload, Facility, CreateFacilityPayload, UpdateFacilityPayload, Announcement, CreateAnnouncementPayload, UpdateAnnouncementPayload } from '../../types';
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from '../transport-live';
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from '../school-live';

// Transportation
const TRANSPORTATION_QUERY_KEY = ['transportation'] as const;
const TRANSPORTATION_ASSIGNMENTS_QUERY_KEY = ['transportation-assignments'] as const;
const ADMIN_TRANSPORT_LIVE_QUERY_KEYS = [
  TRANSPORTATION_QUERY_KEY,
  TRANSPORTATION_ASSIGNMENTS_QUERY_KEY,
] as const;

export function useTransportation() {
  useTransportLiveUpdates(ADMIN_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<Transportation[]>({
    queryKey: TRANSPORTATION_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get('/transportation');
      return data.data;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CreateTransportationPayload) => {
      const { data } = await apiClient.post('/transportation', item);
      return data.data as Transportation;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY }),
  });
}

export function useUpdateTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateTransportationPayload) => {
      const { data } = await apiClient.put(`/transportation/${id}`, item);
      return data.data as Transportation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
    },
  });
}

export function useDeleteTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/transportation/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
    },
  });
}

export function useUpdateTransportationLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateTransportationLocationPayload) => {
      const { data } = await apiClient.put(`/transportation/${id}/location`, payload);
      return data.data as Transportation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
    },
  });
}

export function useTransportationAssignments(filters?: {
  student_id?: string;
  transport_id?: string;
}) {
  useTransportLiveUpdates(ADMIN_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<TransportationAssignment[]>({
    queryKey: [...TRANSPORTATION_ASSIGNMENTS_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set('student_id', filters.student_id);
      if (filters?.transport_id) params.set('transport_id', filters.transport_id);
      const query = params.toString();
      const { data } = await apiClient.get(
        `/transportation/assignments${query ? `?${query}` : ''}`,
      );
      return data.data as TransportationAssignment[];
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateTransportationAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTransportationAssignmentPayload) => {
      const { data } = await apiClient.post('/transportation/assignments', payload);
      return data.data as TransportationAssignment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
    },
  });
}

export function useUpdateTransportationAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      assignment_id,
      ...payload
    }: UpdateTransportationAssignmentPayload) => {
      const { data } = await apiClient.put(
        `/transportation/assignments/${assignment_id}`,
        payload,
      );
      return data.data as TransportationAssignment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
    },
  });
}

export function useDeleteTransportationAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (assignmentId: string) => {
      await apiClient.delete(`/transportation/assignments/${assignmentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
    },
  });
}

// Inventory
export function useInventory() {
  return useQuery<InventoryItem[]>({
    queryKey: ['inventory'],
    queryFn: async () => {
      const { data } = await apiClient.get('/inventory');
      return data.data;
    },
  });
}

export function useCreateInventory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CreateInventoryPayload) => {
      const { data } = await apiClient.post('/inventory', item);
      return data.data as InventoryItem;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

export function useUpdateInventory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateInventoryPayload) => {
      const { data } = await apiClient.put(`/inventory/${id}`, item);
      return data.data as InventoryItem;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

export function useDeleteInventory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/inventory/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

// Facilities
// ── Buildings ────────────────────────────────────────
export { type Building } from '../../types';

export function useBuildings() {
  return useQuery<Building[]>({
    queryKey: ['buildings'],
    queryFn: async () => {
      const { data } = await apiClient.get('/buildings');
      return data.data;
    },
  });
}

export function useCreateBuilding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBuildingPayload) => {
      const { data } = await apiClient.post('/buildings', payload);
      return data.data as Building;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['buildings'] }),
  });
}

export function useUpdateBuilding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateBuildingPayload) => {
      const { data } = await apiClient.put(`/buildings/${id}`, payload);
      return data.data as Building;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['buildings'] }),
  });
}

export function useDeleteBuilding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/buildings/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['buildings'] }),
  });
}

// ── Facilities ───────────────────────────────────────
export function useFacilities() {
  return useQuery<Facility[]>({
    queryKey: ['facilities'],
    queryFn: async () => {
      const { data } = await apiClient.get('/facilities');
      return data.data;
    },
  });
}

export function useCreateFacility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CreateFacilityPayload) => {
      const { data } = await apiClient.post('/facilities', item);
      return data.data as Facility;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['facilities'] }),
  });
}

export function useUpdateFacility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateFacilityPayload) => {
      const { data } = await apiClient.put(`/facilities/${id}`, item);
      return data.data as Facility;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['facilities'] }),
  });
}

export function useDeleteFacility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/facilities/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['facilities'] }),
  });
}

// Announcements
const ANNOUNCEMENTS_QUERY_KEY = ['announcements'] as const;
const ANNOUNCEMENT_LIVE_EVENTS = ['announcement.updated'] as const;
const ADMIN_ANNOUNCEMENT_LIVE_QUERY_KEYS = [ANNOUNCEMENTS_QUERY_KEY] as const;

export function useAnnouncements() {
  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    ADMIN_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<Announcement[]>({
    queryKey: ANNOUNCEMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get('/announcements');
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CreateAnnouncementPayload) => {
      const { data } = await apiClient.post('/announcements', item);
      return data.data as Announcement;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateAnnouncementPayload) => {
      const { data } = await apiClient.put(`/announcements/${id}`, item);
      return data.data as Announcement;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/announcements/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  });
}
