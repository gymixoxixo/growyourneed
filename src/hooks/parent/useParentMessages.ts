import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentMessage {
  id: string;
  sender_id: string;
  sender_name: string | null;
  receiver_id: string;
  receiver_name: string | null;
  subject: string | null;
  content: string;
  read: number;
  school_id: string;
  created_at: string;
}

export interface SendParentMessagePayload {
  receiver_id: string;
  subject?: string;
  content: string;
}

export function useParentMessages() {
  return useQuery<ParentMessage[]>({
    queryKey: ["parent-messages"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentMessage[];
      }>("/parent/messages");
      return data.data ?? [];
    },
    staleTime: 2 * 60 * 1000,
  });
}

export function useSendParentMessage() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, SendParentMessagePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/parent/messages", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-messages"] });
    },
  });
}

export function useMarkParentMessageRead() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (msgId) => {
      await apiClient.put(`/parent/messages/${msgId}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-messages"] });
    },
  });
}
