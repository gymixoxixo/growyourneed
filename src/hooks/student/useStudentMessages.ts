import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentMessage {
  id: string;
  sender_id: string;
  sender_name: string | null;
  receiver_id: string;
  receiver_name: string | null;
  subject: string | null;
  content: string;
  is_read: number;
  school_id: string;
  created_at: string;
}

export interface SendMessagePayload {
  receiver_id: string;
  subject?: string;
  content: string;
}

export function useStudentMessages() {
  return useQuery<StudentMessage[]>({
    queryKey: ["student-messages"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/messages");
      return (data.data ?? []) as StudentMessage[];
    },
    staleTime: 2 * 60 * 1000,
  });
}

export function useSendStudentMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SendMessagePayload) => {
      const { data } = await apiClient.post("/student/messages", payload);
      return data.data as StudentMessage;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-messages"] });
    },
  });
}

export function useMarkStudentMessageRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      const { data } = await apiClient.put(
        `/student/messages/${messageId}/read`,
        {},
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-messages"] });
    },
  });
}
