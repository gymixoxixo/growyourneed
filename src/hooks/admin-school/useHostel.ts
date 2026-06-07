import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminHostelAllocation,
  AdminHostelAllocationCreatePayload,
  AdminHostelAllocationFilters,
  AdminHostelAllocationListResponse,
  AdminHostelAllocationResponse,
  AdminHostelRoom,
  AdminHostelRoomCreatePayload,
  AdminHostelRoomDeleteResponse,
  AdminHostelRoomFilters,
  AdminHostelRoomListResponse,
  AdminHostelRoomResponse,
  AdminHostelRoomUpdatePayload,
  AdminHostelStats,
  AdminHostelStatsResponse,
} from "../../../shared/admin-hostel";
import apiClient from "../../lib/api-client";

const HOSTEL_ROOMS_QUERY_KEY = ["hostel-rooms"] as const;
const HOSTEL_ALLOCATIONS_QUERY_KEY = ["hostel-allocations"] as const;
const HOSTEL_STATS_QUERY_KEY = ["hostel-stats"] as const;

export type HostelRoom = AdminHostelRoom;
export type HostelAllocation = AdminHostelAllocation;
export type CreateHostelRoomPayload = AdminHostelRoomCreatePayload;
export type UpdateHostelRoomPayload = AdminHostelRoomUpdatePayload;
export type CreateHostelAllocationPayload = AdminHostelAllocationCreatePayload;

function roomFilterKey(filters?: AdminHostelRoomFilters) {
  return {
    building_name: filters?.building_name ?? "",
    status: filters?.status ?? "",
    gender: filters?.gender ?? "",
    search: filters?.search ?? "",
  };
}

function allocationFilterKey(filters?: AdminHostelAllocationFilters) {
  return {
    room_id: filters?.room_id ?? "",
    student_id: filters?.student_id ?? "",
    status: filters?.status ?? "",
  };
}

function cleanRoomParams(filters?: AdminHostelRoomFilters) {
  return {
    building_name: filters?.building_name || undefined,
    status: filters?.status || undefined,
    gender: filters?.gender || undefined,
    search: filters?.search || undefined,
  };
}

function cleanAllocationParams(filters?: AdminHostelAllocationFilters) {
  return {
    room_id: filters?.room_id || undefined,
    student_id: filters?.student_id || undefined,
    status: filters?.status || undefined,
  };
}

function invalidateHostelRooms(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: HOSTEL_ROOMS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: HOSTEL_STATS_QUERY_KEY });
}

function invalidateHostelAllocations(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  queryClient.invalidateQueries({ queryKey: HOSTEL_ALLOCATIONS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: HOSTEL_ROOMS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: HOSTEL_STATS_QUERY_KEY });
}

export function useHostelRooms(filters?: AdminHostelRoomFilters) {
  return useQuery<AdminHostelRoom[]>({
    queryKey: [...HOSTEL_ROOMS_QUERY_KEY, roomFilterKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminHostelRoomListResponse>(
        "/hostel/rooms",
        { params: cleanRoomParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateHostelRoom() {
  const queryClient = useQueryClient();
  return useMutation<AdminHostelRoom, Error, AdminHostelRoomCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminHostelRoomResponse>(
        "/hostel/rooms",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateHostelRooms(queryClient),
  });
}

export function useUpdateHostelRoom() {
  const queryClient = useQueryClient();
  return useMutation<AdminHostelRoom, Error, AdminHostelRoomUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminHostelRoomResponse>(
        `/hostel/rooms/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateHostelRooms(queryClient);
      queryClient.invalidateQueries({ queryKey: HOSTEL_ALLOCATIONS_QUERY_KEY });
    },
  });
}

export function useDeleteHostelRoom() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminHostelRoomDeleteResponse>(
        `/hostel/rooms/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateHostelRooms(queryClient);
      queryClient.invalidateQueries({ queryKey: HOSTEL_ALLOCATIONS_QUERY_KEY });
    },
  });
}

export function useHostelAllocations(filters?: AdminHostelAllocationFilters) {
  return useQuery<AdminHostelAllocation[]>({
    queryKey: [...HOSTEL_ALLOCATIONS_QUERY_KEY, allocationFilterKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminHostelAllocationListResponse>(
        "/hostel/allocations",
        { params: cleanAllocationParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateHostelAllocation() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminHostelAllocation,
    Error,
    AdminHostelAllocationCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminHostelAllocationResponse>(
        "/hostel/allocations",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateHostelAllocations(queryClient),
  });
}

export function useVacateHostelAllocation() {
  const queryClient = useQueryClient();
  return useMutation<AdminHostelAllocation, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.put<AdminHostelAllocationResponse>(
        `/hostel/allocations/${id}/vacate`,
      );
      return data.data;
    },
    onSuccess: () => invalidateHostelAllocations(queryClient),
  });
}

export function useHostelStats() {
  return useQuery<AdminHostelStats>({
    queryKey: HOSTEL_STATS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminHostelStatsResponse>("/hostel/stats");
      return data.data;
    },
  });
}
