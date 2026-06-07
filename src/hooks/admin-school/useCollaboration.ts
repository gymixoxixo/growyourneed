import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminCollaborationCreatePayload,
  AdminCollaborationDeleteResponse,
  AdminCollaborationDeleteResult,
  AdminCollaborationFilters,
  AdminCollaborationListResponse,
  AdminCollaborationResponse,
  AdminCollaborationRoom,
  AdminCollaborationUpdatePayload,
} from "../../../shared/admin-collaboration";
import apiClient from "../../lib/api-client";

export type CollaborationRoom = AdminCollaborationRoom;
export type CreateCollaborationPayload = AdminCollaborationCreatePayload;
export type UpdateCollaborationPayload = AdminCollaborationUpdatePayload & {
  id: string;
};

export const ADMIN_COLLABORATION_QUERY_KEY = [
  "admin-collaboration",
] as const;

function collaborationFiltersKey(filters?: AdminCollaborationFilters) {
  return {
    status: filters?.status ?? null,
  };
}

export function useCollaborationRooms(filters?: AdminCollaborationFilters) {
  return useQuery<AdminCollaborationRoom[], Error>({
    queryKey: [
      ...ADMIN_COLLABORATION_QUERY_KEY,
      collaborationFiltersKey(filters),
    ],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminCollaborationListResponse>("/collaboration", {
          params: {
            status: filters?.status,
          },
        });
      return data.data;
    },
  });
}

export function useCollaborationRoom(id: string) {
  return useQuery<AdminCollaborationRoom, Error>({
    queryKey: [...ADMIN_COLLABORATION_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCollaborationResponse>(
        `/collaboration/${id}`,
      );
      return data.data;
    },
    enabled: id.length > 0,
  });
}

export function useCreateCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminCollaborationRoom,
    Error,
    AdminCollaborationCreatePayload
  >({
    mutationFn: async (room: CreateCollaborationPayload) => {
      const { data } = await apiClient.post<AdminCollaborationResponse>(
        "/collaboration",
        room,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_COLLABORATION_QUERY_KEY,
      });
    },
  });
}

export function useUpdateCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation<AdminCollaborationRoom, Error, UpdateCollaborationPayload>({
    mutationFn: async ({ id, ...room }: UpdateCollaborationPayload) => {
      const { data } = await apiClient.put<AdminCollaborationResponse>(
        `/collaboration/${id}`,
        room,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_COLLABORATION_QUERY_KEY,
      });
    },
  });
}

export function useJoinCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation<AdminCollaborationRoom, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<AdminCollaborationResponse>(
        `/collaboration/${id}/join`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_COLLABORATION_QUERY_KEY,
      });
    },
  });
}

export function useLeaveCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation<AdminCollaborationRoom, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<AdminCollaborationResponse>(
        `/collaboration/${id}/leave`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_COLLABORATION_QUERY_KEY,
      });
    },
  });
}

export function useDeleteCollaborationRoom() {
  const queryClient = useQueryClient();
  return useMutation<AdminCollaborationDeleteResult, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminCollaborationDeleteResponse>(
        `/collaboration/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_COLLABORATION_QUERY_KEY,
      });
    },
  });
}
