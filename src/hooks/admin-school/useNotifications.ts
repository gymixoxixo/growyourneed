import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  NotificationActionResponse,
  NotificationCreatePayload,
  NotificationItem,
  NotificationItemResponse,
  NotificationListResponse,
  NotificationReadAllResponse,
} from "../../../shared/notifications";
import apiClient from "../../lib/api-client";
import { AUTH_SESSION_EVENT, readAuthToken } from "../../lib/auth-session";

let socket: Socket | null = null;
const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

function readSocketToken(instance: Socket | null): string | null {
  if (!instance) return null;
  const auth = instance.auth;
  if (!auth || typeof auth !== "object" || Array.isArray(auth)) {
    return null;
  }
  const token = Reflect.get(auth, "token");
  return typeof token === "string" ? token : null;
}

function ensureSocket(token: string): Socket {
  const currentToken = readSocketToken(socket);
  if (socket && currentToken === token) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
  }

  socket = io(window.location.origin, {
    auth: { token },
    path: "/socket.io",
    transports: ["websocket", "polling"],
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function useSocket(enabled = true) {
  const [connected, setConnected] = useState(Boolean(socket?.connected));

  useEffect(() => {
    let activeSocket: Socket | null = null;

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);

    const detachSocket = () => {
      if (!activeSocket) return;
      activeSocket.off("connect", handleConnect);
      activeSocket.off("disconnect", handleDisconnect);
      activeSocket = null;
    };

    const syncSocket = () => {
      if (!enabled) {
        detachSocket();
        setConnected(false);
        return;
      }

      const token = readAuthToken();
      if (!token) {
        detachSocket();
        if (socket) {
          socket.disconnect();
          socket = null;
        }
        setConnected(false);
        return;
      }

      const nextSocket = ensureSocket(token);
      if (activeSocket !== nextSocket) {
        detachSocket();
        activeSocket = nextSocket;
        activeSocket.on("connect", handleConnect);
        activeSocket.on("disconnect", handleDisconnect);
      }
      setConnected(nextSocket.connected);
    };

    syncSocket();
    window.addEventListener(AUTH_SESSION_EVENT, syncSocket as EventListener);
    window.addEventListener("storage", syncSocket);

    return () => {
      window.removeEventListener(
        AUTH_SESSION_EVENT,
        syncSocket as EventListener,
      );
      window.removeEventListener("storage", syncSocket);
      detachSocket();
    };
  }, [enabled]);

  return { socket: enabled ? socket : null, connected: enabled ? connected : false };
}

export type Notification = NotificationItem;
export type CreateNotificationPayload = NotificationCreatePayload;

export function useNotifications(enabled = true) {
  return useQuery<Notification[]>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    enabled,
    queryFn: async () => {
      const { data } =
        await apiClient.get<NotificationListResponse>("/notifications");
      return data.data;
    },
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<NotificationActionResponse>(
        `/notifications/${id}/read`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<true, Error>({
    mutationFn: async () => {
      const { data } = await apiClient.patch<NotificationReadAllResponse>(
        "/notifications/read-all",
      );
      return data.data.updated;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });
}

export function useCreateNotification() {
  const queryClient = useQueryClient();
  return useMutation<Notification, Error, NotificationCreatePayload>({
    mutationFn: async (payload: CreateNotificationPayload) => {
      const { data } = await apiClient.post<NotificationItemResponse>(
        "/notifications",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<NotificationActionResponse>(
        `/notifications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });
}

/** Listen for real-time notification events and auto-refresh the query cache */
export function useRealtimeNotifications(enabled = true) {
  const queryClient = useQueryClient();
  const { socket } = useSocket(enabled);

  const handler = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
  }, [queryClient]);

  useEffect(() => {
    if (!enabled || !socket) return;

    socket.on("notification", handler);
    return () => {
      socket.off("notification", handler);
    };
  }, [enabled, socket, handler]);
}
