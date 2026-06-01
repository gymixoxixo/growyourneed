import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentMessage {
  id: string;
  sender_id: string;
  sender_name: string | null;
  sender_role: string | null;
  receiver_id: string;
  receiver_name: string | null;
  receiver_role: string | null;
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

const PARENT_MESSAGES_QUERY_KEY = ["parent-messages"] as const;
const PARENT_MESSAGE_LIVE_EVENTS = [
  "message.created",
  "message:new",
  "message.read",
] as const;
const PARENT_MESSAGE_LIVE_QUERY_KEYS = [PARENT_MESSAGES_QUERY_KEY] as const;

export function useParentMessages() {
  useSchoolLiveUpdates(PARENT_MESSAGE_LIVE_EVENTS, PARENT_MESSAGE_LIVE_QUERY_KEYS);

  return useQuery<ParentMessage[]>({
    queryKey: PARENT_MESSAGES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentMessage[];
      }>("/parent/messages");
      return data.data ?? [];
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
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
      queryClient.invalidateQueries({ queryKey: PARENT_MESSAGES_QUERY_KEY });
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
      queryClient.invalidateQueries({ queryKey: PARENT_MESSAGES_QUERY_KEY });
    },
  });
}
