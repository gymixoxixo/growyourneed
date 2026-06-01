import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import apiClient from "../../lib/api-client";

let socket: Socket | null = null;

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

export function useSocket() {
  const [connected, setConnected] = useState(Boolean(socket?.connected));

  useEffect(() => {
    const token = localStorage.getItem("auth_token");
    if (!token) {
      if (socket) {
        socket.disconnect();
        socket = null;
      }
      setConnected(false);
      return;
    }

    const s = ensureSocket(token);
    setConnected(s.connected);

    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));

    return () => {
      s.off("connect");
      s.off("disconnect");
    };
  }, []);

  return { socket, connected };
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "warning" | "success" | "error";
  read: boolean;
  created_at: string;
}

export function useNotifications() {
  return useQuery<Notification[]>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data } = await apiClient.get("/notifications");
      return data.data;
    },
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/notifications/${id}/read`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.patch("/notifications/read-all");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export interface CreateNotificationPayload {
  title: string;
  message: string;
  type?: "info" | "warning" | "success" | "error";
  user_id?: string;
  link?: string;
}

export function useCreateNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateNotificationPayload) => {
      const { data } = await apiClient.post("/notifications", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/notifications/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

/** Listen for real-time notification events and auto-refresh the query cache */
export function useRealtimeNotifications() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const handler = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }, [queryClient]);

  useEffect(() => {
    if (!socket) return;

    socket.on("notification", handler);
    return () => {
      socket.off("notification", handler);
    };
  }, [socket, handler]);
}
