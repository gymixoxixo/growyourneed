import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Transportation, CreateTransportationPayload, UpdateTransportationPayload, InventoryItem, CreateInventoryPayload, UpdateInventoryPayload, Building, CreateBuildingPayload, UpdateBuildingPayload, Facility, CreateFacilityPayload, UpdateFacilityPayload, Announcement, CreateAnnouncementPayload, UpdateAnnouncementPayload } from '../../types';

// Transportation
export function useTransportation() {
  return useQuery<Transportation[]>({
    queryKey: ['transportation'],
    queryFn: async () => {
      const { data } = await apiClient.get('/transportation');
      return data.data;
    },
  });
}

export function useCreateTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CreateTransportationPayload) => {
      const { data } = await apiClient.post('/transportation', item);
      return data.data as Transportation;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['transportation'] }),
  });
}

export function useUpdateTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateTransportationPayload) => {
      const { data } = await apiClient.put(`/transportation/${id}`, item);
      return data.data as Transportation;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['transportation'] }),
  });
}

export function useDeleteTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/transportation/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['transportation'] }),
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
export function useAnnouncements() {
  return useQuery<Announcement[]>({
    queryKey: ['announcements'],
    queryFn: async () => {
      const { data } = await apiClient.get('/announcements');
      return data.data;
    },
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CreateAnnouncementPayload) => {
      const { data } = await apiClient.post('/announcements', item);
      return data.data as Announcement;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['announcements'] }),
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateAnnouncementPayload) => {
      const { data } = await apiClient.put(`/announcements/${id}`, item);
      return data.data as Announcement;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['announcements'] }),
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/announcements/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['announcements'] }),
  });
}
