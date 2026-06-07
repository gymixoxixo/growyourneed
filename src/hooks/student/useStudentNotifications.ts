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

export type StudentNotification = NotificationItem;

export const STUDENT_NOTIFICATIONS_QUERY_KEY = [
  "student",
  "notifications",
] as const;

const getNotificationErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

const invalidateStudentNotificationCaches = (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  queryClient.invalidateQueries({
    queryKey: STUDENT_NOTIFICATIONS_QUERY_KEY,
  });
};

function markStudentNotificationReadInCache(
  notifications: StudentNotification[] | undefined,
  notificationId: string,
) {
  return notifications?.map((notification) =>
    notification.id === notificationId
      ? { ...notification, read: true }
      : notification,
  );
}

function markAllStudentNotificationsReadInCache(
  notifications: StudentNotification[] | undefined,
) {
  return notifications?.map((notification) =>
    notification.read ? notification : { ...notification, read: true },
  );
}

function removeStudentNotificationFromCache(
  notifications: StudentNotification[] | undefined,
  notificationId: string,
) {
  return notifications?.filter(
    (notification) => notification.id !== notificationId,
  );
}

export function useStudentNotifications() {
  return useQuery<StudentNotification[]>({
    queryKey: STUDENT_NOTIFICATIONS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<NotificationListResponse>("/notifications");
      return data.data;
    },
  });
}

export function useMarkStudentNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<NotificationActionResponse>(
        `/notifications/${id}/read`,
      );
      return data.data.id;
    },
    onSuccess: (notificationId) => {
      queryClient.setQueryData<StudentNotification[]>(
        STUDENT_NOTIFICATIONS_QUERY_KEY,
        (notifications) =>
          markStudentNotificationReadInCache(notifications, notificationId),
      );
      invalidateStudentNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notification read"),
      );
    },
  });
}

export function useMarkAllStudentNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation<true, ApiError>({
    mutationFn: async () => {
      const { data } = await apiClient.patch<NotificationReadAllResponse>(
        "/notifications/read-all",
      );
      return data.data.updated;
    },
    onSuccess: () => {
      queryClient.setQueryData<StudentNotification[]>(
        STUDENT_NOTIFICATIONS_QUERY_KEY,
        markAllStudentNotificationsReadInCache,
      );
      invalidateStudentNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to mark notifications read"),
      );
    },
  });
}

export function useDeleteStudentNotification() {
  const queryClient = useQueryClient();

  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<NotificationActionResponse>(
        `/notifications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: (notificationId) => {
      queryClient.setQueryData<StudentNotification[]>(
        STUDENT_NOTIFICATIONS_QUERY_KEY,
        (notifications) =>
          removeStudentNotificationFromCache(notifications, notificationId),
      );
      invalidateStudentNotificationCaches(queryClient);
    },
    onError: (error) => {
      toast.error(
        getNotificationErrorMessage(error, "Failed to delete notification"),
      );
    },
  });
}

export function useRealtimeStudentNotifications() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const handleNotification = useCallback(() => {
    invalidateStudentNotificationCaches(queryClient);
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
