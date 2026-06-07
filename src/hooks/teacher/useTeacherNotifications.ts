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

export type TeacherNotification = NotificationItem;

export const TEACHER_NOTIFICATIONS_QUERY_KEY = [
  "teacher",
  "notifications",
] as const;

const getNotificationErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

const invalidateTeacherNotificationCaches = (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  queryClient.invalidateQueries({
    queryKey: TEACHER_NOTIFICATIONS_QUERY_KEY,
  });
};

export function useTeacherNotifications() {
  return useQuery<TeacherNotification[]>({
    queryKey: TEACHER_NOTIFICATIONS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<NotificationListResponse>("/notifications");
      return data.data;
    },
  });
}

export function useMarkTeacherNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<NotificationActionResponse>(
        `/notifications/${id}/read`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateTeacherNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notification read"),
      );
    },
  });
}

export function useMarkAllTeacherNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation<true, ApiError>({
    mutationFn: async () => {
      const { data } = await apiClient.patch<NotificationReadAllResponse>(
        "/notifications/read-all",
      );
      return data.data.updated;
    },
    onSuccess: () => {
      invalidateTeacherNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notifications read"),
      );
    },
  });
}

export function useDeleteTeacherNotification() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<NotificationActionResponse>(
        `/notifications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateTeacherNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to delete notification"),
      );
    },
  });
}

export function useRealtimeTeacherNotifications() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const handleNotification = useCallback(() => {
    invalidateTeacherNotificationCaches(queryClient);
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
