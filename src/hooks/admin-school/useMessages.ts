import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  LegacyMessageCreateRequest,
  LegacyMessageDeleteResponse,
  LegacyMessageItem,
  LegacyMessageListResponse,
  LegacyMessageResponse,
  LegacyMessageUpdateRequest,
} from "../../types/platform";
import { getSocket } from "./useNotifications";

export type Message = LegacyMessageItem;
export type CreateMessagePayload = LegacyMessageCreateRequest;
export type UpdateMessagePayload = LegacyMessageUpdateRequest;

export function useMessages() {
  return useQuery<LegacyMessageItem[]>({
    queryKey: ["messages"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<LegacyMessageListResponse>("/messages");
      return data.data;
    },
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation<LegacyMessageItem, ApiError, LegacyMessageCreateRequest>({
    mutationFn: async (message) => {
      const { data } = await apiClient.post<LegacyMessageResponse>(
        "/messages",
        message,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
    },
  });
}

export function useUpdateMessage() {
  const queryClient = useQueryClient();
  return useMutation<
    LegacyMessageItem,
    ApiError,
    LegacyMessageUpdateRequest
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<LegacyMessageResponse>(
        `/messages/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation<string, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<LegacyMessageDeleteResponse>(
        `/messages/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
    },
  });
}

/** Listen for real-time new-message events and auto-refresh the query cache */
export function useRealtimeMessages() {
  const queryClient = useQueryClient();
  const socket = getSocket();

  const handler = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["messages"] });
  }, [queryClient]);

  useEffect(() => {
    if (!socket) return;
    socket.on("message:new", handler);
    return () => {
      socket.off("message:new", handler);
    };
  }, [socket, handler]);
}
