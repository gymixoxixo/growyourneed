import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError, CreateMessagePayload, Message } from "../../types";
import { getSocket } from "./useNotifications";

export function useMessages() {
  return useQuery<Message[]>({
    queryKey: ["messages"],
    queryFn: async () => {
      const { data } = await apiClient.get("/messages");
      return data.data;
    },
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation<Message, ApiError, CreateMessagePayload>({
    mutationFn: async (message) => {
      const { data } = await apiClient.post("/messages", message);
      return data.data as Message;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      toast.success("Message sent successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to send message");
    },
  });
}

export function useUpdateMessage() {
  const queryClient = useQueryClient();
  return useMutation<
    Message,
    ApiError,
    { id: string; subject?: string; content?: string }
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put(`/messages/${id}`, payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      toast.success("Message updated successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update message");
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/messages/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      toast.success("Message deleted successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to delete message");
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
