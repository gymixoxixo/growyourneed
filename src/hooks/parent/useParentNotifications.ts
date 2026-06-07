import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import toast from "react-hot-toast";
import type {
  NotificationActionResponse,
  NotificationItem,
  NotificationListResponse,
  NotificationReadAllResponse,
} from "../../../shared/notifications";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import { useSocket } from "../admin-school/useNotifications";

export type ParentNotification = NotificationItem;

export const PARENT_NOTIFICATIONS_QUERY_KEY = [
  "parent",
  "notifications",
] as const;

const getNotificationErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

const invalidateParentNotificationCaches = (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  queryClient.invalidateQueries({
    queryKey: PARENT_NOTIFICATIONS_QUERY_KEY,
  });
};

export function useParentNotifications() {
  return useQuery<ParentNotification[]>({
    queryKey: PARENT_NOTIFICATIONS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<NotificationListResponse>("/notifications");
      return data.data;
    },
  });
}

export function useMarkParentNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<NotificationActionResponse>(
        `/notifications/${id}/read`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateParentNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notification read"),
      );
    },
  });
}

export function useMarkAllParentNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation<true, ApiError>({
    mutationFn: async () => {
      const { data } = await apiClient.patch<NotificationReadAllResponse>(
        "/notifications/read-all",
      );
      return data.data.updated;
    },
    onSuccess: () => {
      invalidateParentNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notifications read"),
      );
    },
  });
}

export function useDeleteParentNotification() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<NotificationActionResponse>(
        `/notifications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateParentNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to delete notification"),
      );
    },
  });
}

export function useRealtimeParentNotifications() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const handleNotification = useCallback(() => {
    invalidateParentNotificationCaches(queryClient);
  }, [queryClient]);

  useEffect(() => {
    if (!socket) {
      return undefined;
    }

    socket.on("notification", handleNotification);
    return () => {
      socket.off("notification", handleNotification);
    };
  }, [socket, handleNotification]);
}
