import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { CreateMessagePayload, Message } from "../../types";

export interface MessageFilters {
  read?: boolean;
  search?: string;
}

export function useTeacherMessages(filters?: MessageFilters) {
  return useQuery<Message[]>({
    queryKey: ["teacher-messages", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.read !== undefined)
        params.set("read", filters.read ? "1" : "0");
      if (filters?.search) params.set("search", filters.search);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/messages${q ? `?${q}` : ""}`,
      );
      return data.data as Message[];
    },
  });
}

export function useTeacherInbox() {
  return useTeacherMessages();
}

export function useTeacherUnreadCount() {
  const query = useTeacherMessages();
  const count = (query.data ?? []).filter((m) => !m.read).length;
  return { ...query, count };
}

export function useSendTeacherMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateMessagePayload) => {
      const { data } = await apiClient.post("/teacher/messages", payload);
      return data.data as Message;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-messages"] }),
  });
}

export function useMarkMessageRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(`/teacher/messages/${id}/read`);
      return data.data as Message;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-messages"] }),
  });
}

export function useDeleteTeacherMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/messages/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-messages"] }),
  });
}
