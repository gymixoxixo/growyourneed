import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import toast from "react-hot-toast";
import { useSocket } from "../admin-school/useNotifications";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type { IndividualNotification } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualNotificationCaches } from "./cache";
import type {
  NotificationActionResponse,
  NotificationListResponse,
  NotificationReadAllResponse,
} from "../../../shared/notifications";

const getNotificationErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

export function useIndividualNotifications() {
  return useQuery<IndividualNotification[]>({
    queryKey: individualQueryKeys.notifications(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<NotificationListResponse>("/notifications");
      return data.data;
    },
  });
}

export function useMarkIndividualNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<NotificationActionResponse>(
        `/notifications/${id}/read`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateIndividualNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notification read"),
      );
    },
  });
}

export function useMarkAllIndividualNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation<true, ApiError>({
    mutationFn: async () => {
      const { data } = await apiClient.patch<NotificationReadAllResponse>(
        "/notifications/read-all",
      );
      return data.data.updated;
    },
    onSuccess: () => {
      invalidateIndividualNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notifications read"),
      );
    },
  });
}

export function useDeleteIndividualNotification() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<NotificationActionResponse>(
        `/notifications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateIndividualNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to delete notification"),
      );
    },
  });
}

export function useRealtimeIndividualNotifications() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const handleNotification = useCallback(() => {
    invalidateIndividualNotificationCaches(queryClient);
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
