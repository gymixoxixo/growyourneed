import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type {
  AdminAnnouncement,
  AdminAnnouncementCreatePayload,
  AdminAnnouncementDeleteResponse,
  AdminAnnouncementFilters,
  AdminAnnouncementListResponse,
  AdminAnnouncementResponse,
  AdminAnnouncementUpdatePayload,
  AdminAnnouncementAudience,
  AdminAnnouncementPriority,
  AdminAnnouncementStatus,
} from '../../../shared/admin-announcements';
import type {
  AdminBuilding,
  AdminBuildingCreatePayload,
  AdminBuildingDeleteResponse,
  AdminBuildingFilters,
  AdminBuildingListResponse,
  AdminBuildingResponse,
  AdminBuildingUpdatePayload,
  AdminFacility,
  AdminFacilityCreatePayload,
  AdminFacilityDeleteResponse,
  AdminFacilityFilters,
  AdminFacilityListResponse,
  AdminFacilityResponse,
  AdminFacilityUpdatePayload,
  AdminInventoryCreatePayload,
  AdminInventoryDeleteResponse,
  AdminInventoryFilters,
  AdminInventoryItem,
  AdminInventoryItemResponse,
  AdminInventoryListResponse,
  AdminInventoryUpdatePayload,
} from '../../../shared/admin-physical-ops';
import type {
  AdminTransportationAssignment,
  AdminTransportationAssignmentCreatePayload,
  AdminTransportationAssignmentDeleteResponse,
  AdminTransportationAssignmentFilters,
  AdminTransportationAssignmentListResponse,
  AdminTransportationAssignmentResponse,
  AdminTransportationAssignmentStatus,
  AdminTransportationAssignmentUpdatePayload,
  AdminTransportationLocationPayload,
  AdminTransportationRoute,
  AdminTransportationRouteCreatePayload,
  AdminTransportationRouteDeleteResponse,
  AdminTransportationRouteFilters,
  AdminTransportationRouteListResponse,
  AdminTransportationRouteResponse,
  AdminTransportationRouteUpdatePayload,
  AdminTransportationStatus,
} from '../../../shared/admin-transportation';
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from '../transport-live';
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from '../school-live';

export type Announcement = AdminAnnouncement;
export type AnnouncementAudience = AdminAnnouncementAudience;
export type AnnouncementFilters = AdminAnnouncementFilters;
export type AnnouncementPriority = AdminAnnouncementPriority;
export type AnnouncementStatus = AdminAnnouncementStatus;
export type CreateAnnouncementPayload = AdminAnnouncementCreatePayload;
export type UpdateAnnouncementPayload = AdminAnnouncementUpdatePayload;

// Transportation
const TRANSPORTATION_QUERY_KEY = ['transportation'] as const;
const TRANSPORTATION_ASSIGNMENTS_QUERY_KEY = ['transportation-assignments'] as const;
const ADMIN_TRANSPORT_LIVE_QUERY_KEYS = [
  TRANSPORTATION_QUERY_KEY,
  TRANSPORTATION_ASSIGNMENTS_QUERY_KEY,
] as const;

export type Transportation = AdminTransportationRoute;
export type TransportationFilters = AdminTransportationRouteFilters;
export type TransportationStatus = AdminTransportationStatus;
export type CreateTransportationPayload =
  AdminTransportationRouteCreatePayload;
export type UpdateTransportationPayload =
  AdminTransportationRouteUpdatePayload;
export type UpdateTransportationLocationPayload =
  AdminTransportationLocationPayload;
export type TransportationAssignment = AdminTransportationAssignment;
export type TransportationAssignmentStatus =
  AdminTransportationAssignmentStatus;
export type CreateTransportationAssignmentPayload =
  AdminTransportationAssignmentCreatePayload;
export type UpdateTransportationAssignmentPayload =
  AdminTransportationAssignmentUpdatePayload;

function transportationQueryKey(filters?: AdminTransportationRouteFilters) {
  return [
    ...TRANSPORTATION_QUERY_KEY,
    {
      status: filters?.status ?? '',
    },
  ] as const;
}

function transportationAssignmentsQueryKey(
  filters?: AdminTransportationAssignmentFilters,
) {
  return [
    ...TRANSPORTATION_ASSIGNMENTS_QUERY_KEY,
    {
      student_id: filters?.student_id ?? '',
      transport_id: filters?.transport_id ?? '',
    },
  ] as const;
}

export function useTransportation(filters?: AdminTransportationRouteFilters) {
  useTransportLiveUpdates(ADMIN_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<AdminTransportationRoute[]>({
    queryKey: transportationQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminTransportationRouteListResponse>(
        '/transportation',
        {
          params: {
            status: enumParam(filters?.status),
          },
        },
      );
      return data.data;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: AdminTransportationRouteCreatePayload) => {
      const { data } = await apiClient.post<AdminTransportationRouteResponse>(
        '/transportation',
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY }),
  });
}

export function useUpdateTransportation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: AdminTransportationRouteUpdatePayload) => {
      const { data } = await apiClient.put<AdminTransportationRouteResponse>(
        `/transportation/${id}`,
        item,
      );
      return data.data;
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
      const { data } = await apiClient.delete<AdminTransportationRouteDeleteResponse>(
        `/transportation/${id}`,
      );
      return data.data.id;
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
    mutationFn: async ({ id, ...payload }: AdminTransportationLocationPayload) => {
      const { data } = await apiClient.put<AdminTransportationRouteResponse>(
        `/transportation/${id}/location`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
    },
  });
}

export function useTransportationAssignments(
  filters?: AdminTransportationAssignmentFilters,
) {
  useTransportLiveUpdates(ADMIN_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<AdminTransportationAssignment[]>({
    queryKey: transportationAssignmentsQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminTransportationAssignmentListResponse>(
        '/transportation/assignments',
        {
          params: {
            student_id: filters?.student_id,
            transport_id: filters?.transport_id,
          },
        },
      );
      return data.data;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateTransportationAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AdminTransportationAssignmentCreatePayload) => {
      const { data } =
        await apiClient.post<AdminTransportationAssignmentResponse>(
          '/transportation/assignments',
          payload,
        );
      return data.data;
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
    }: AdminTransportationAssignmentUpdatePayload) => {
      const { data } = await apiClient.put<AdminTransportationAssignmentResponse>(
        `/transportation/assignments/${assignment_id}`,
        payload,
      );
      return data.data;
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
      const { data } =
        await apiClient.delete<AdminTransportationAssignmentDeleteResponse>(
          `/transportation/assignments/${assignmentId}`,
        );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_ASSIGNMENTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TRANSPORTATION_QUERY_KEY });
    },
  });
}

// Inventory
const INVENTORY_QUERY_KEY = ['inventory'] as const;
const BUILDINGS_QUERY_KEY = ['buildings'] as const;
const FACILITIES_QUERY_KEY = ['facilities'] as const;

export type InventoryItem = AdminInventoryItem;
export type CreateInventoryPayload = AdminInventoryCreatePayload;
export type UpdateInventoryPayload = AdminInventoryUpdatePayload;
export type Building = AdminBuilding;
export type CreateBuildingPayload = AdminBuildingCreatePayload;
export type UpdateBuildingPayload = AdminBuildingUpdatePayload;
export type Facility = AdminFacility;
export type CreateFacilityPayload = AdminFacilityCreatePayload;
export type UpdateFacilityPayload = AdminFacilityUpdatePayload;

function inventoryQueryKey(filters?: AdminInventoryFilters) {
  return [
    ...INVENTORY_QUERY_KEY,
    {
      category: filters?.category ?? '',
      status: filters?.status ?? '',
      search: filters?.search ?? '',
    },
  ] as const;
}

function buildingsQueryKey(filters?: AdminBuildingFilters) {
  return [
    ...BUILDINGS_QUERY_KEY,
    {
      building_type: filters?.building_type ?? '',
      status: filters?.status ?? '',
    },
  ] as const;
}

function facilitiesQueryKey(filters?: AdminFacilityFilters) {
  return [
    ...FACILITIES_QUERY_KEY,
    {
      type: filters?.type ?? '',
      status: filters?.status ?? '',
    },
  ] as const;
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function enumParam<T extends string>(value?: T) {
  return value;
}

export function useInventory(filters?: AdminInventoryFilters) {
  return useQuery<AdminInventoryItem[]>({
    queryKey: inventoryQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminInventoryListResponse>(
        '/inventory',
        {
          params: {
            category: textParam(filters?.category),
            status: enumParam(filters?.status),
            search: textParam(filters?.search),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateInventory() {
  const queryClient = useQueryClient();
  return useMutation<AdminInventoryItem, Error, AdminInventoryCreatePayload>({
    mutationFn: async (item) => {
      const { data } = await apiClient.post<AdminInventoryItemResponse>(
        '/inventory',
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
  });
}

export function useUpdateInventory() {
  const queryClient = useQueryClient();
  return useMutation<AdminInventoryItem, Error, AdminInventoryUpdatePayload>({
    mutationFn: async ({ id, ...item }) => {
      const { data } = await apiClient.put<AdminInventoryItemResponse>(
        `/inventory/${id}`,
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
  });
}

export function useDeleteInventory() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminInventoryDeleteResponse>(
        `/inventory/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
  });
}

// Facilities
// Buildings
export function useBuildings(filters?: AdminBuildingFilters) {
  return useQuery<AdminBuilding[]>({
    queryKey: buildingsQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminBuildingListResponse>(
        '/buildings',
        {
          params: {
            building_type: enumParam(filters?.building_type),
            status: enumParam(filters?.status),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateBuilding() {
  const queryClient = useQueryClient();
  return useMutation<AdminBuilding, Error, AdminBuildingCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminBuildingResponse>(
        '/buildings',
        payload,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BUILDINGS_QUERY_KEY }),
  });
}

export function useUpdateBuilding() {
  const queryClient = useQueryClient();
  return useMutation<AdminBuilding, Error, AdminBuildingUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminBuildingResponse>(
        `/buildings/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BUILDINGS_QUERY_KEY }),
  });
}

export function useDeleteBuilding() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminBuildingDeleteResponse>(
        `/buildings/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BUILDINGS_QUERY_KEY }),
  });
}

// Facility spaces
export function useFacilities(filters?: AdminFacilityFilters) {
  return useQuery<AdminFacility[]>({
    queryKey: facilitiesQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminFacilityListResponse>(
        '/facilities',
        {
          params: {
            type: textParam(filters?.type),
            status: enumParam(filters?.status),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateFacility() {
  const queryClient = useQueryClient();
  return useMutation<AdminFacility, Error, AdminFacilityCreatePayload>({
    mutationFn: async (item) => {
      const { data } = await apiClient.post<AdminFacilityResponse>(
        '/facilities',
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FACILITIES_QUERY_KEY }),
  });
}

export function useUpdateFacility() {
  const queryClient = useQueryClient();
  return useMutation<AdminFacility, Error, AdminFacilityUpdatePayload>({
    mutationFn: async ({ id, ...item }) => {
      const { data } = await apiClient.put<AdminFacilityResponse>(
        `/facilities/${id}`,
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FACILITIES_QUERY_KEY }),
  });
}

export function useDeleteFacility() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminFacilityDeleteResponse>(
        `/facilities/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FACILITIES_QUERY_KEY }),
  });
}

// Announcements
const ANNOUNCEMENTS_QUERY_KEY = ['announcements'] as const;
const ANNOUNCEMENT_LIVE_EVENTS = ['announcement.updated'] as const;
const ADMIN_ANNOUNCEMENT_LIVE_QUERY_KEYS = [ANNOUNCEMENTS_QUERY_KEY] as const;

function announcementFiltersKey(filters?: AdminAnnouncementFilters) {
  return {
    target_audience: filters?.target_audience ?? null,
    priority: filters?.priority ?? null,
  };
}

export function useAnnouncements(filters?: AdminAnnouncementFilters) {
  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    ADMIN_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<Announcement[]>({
    queryKey: [...ANNOUNCEMENTS_QUERY_KEY, announcementFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAnnouncementListResponse>(
        '/announcements',
        { params: filters },
      );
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
      const { data } = await apiClient.post<AdminAnnouncementResponse>(
        '/announcements',
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: UpdateAnnouncementPayload) => {
      const { data } = await apiClient.put<AdminAnnouncementResponse>(
        `/announcements/${id}`,
        item,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminAnnouncementDeleteResponse>(
        `/announcements/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY }),
  });
}
