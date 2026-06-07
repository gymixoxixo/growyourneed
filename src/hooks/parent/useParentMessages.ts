import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentMessage,
  ParentMessageDeliveryStatus,
  ParentMessageListResponse,
  ParentMessageResponse,
  ParentMessageSendPayload,
} from "../../../shared/parent-messages";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentMessage,
  ParentMessageDeliveryStatus,
  ParentMessageListResponse,
  ParentMessageResponse,
  ParentMessageSendPayload,
};

export const PARENT_MESSAGES_QUERY_KEY = ["parent-messages"] as const;

const PARENT_MESSAGE_LIVE_EVENTS = [
  "message.created",
  "message:new",
  "message.read",
] as const;

const PARENT_MESSAGE_LIVE_QUERY_KEYS = [PARENT_MESSAGES_QUERY_KEY] as const;

export function useParentMessages() {
  useSchoolLiveUpdates(
    PARENT_MESSAGE_LIVE_EVENTS,
    PARENT_MESSAGE_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentMessage[]>({
    queryKey: PARENT_MESSAGES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentMessageListResponse>("/parent/messages");
      return data.data;
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useSendParentMessage() {
  const queryClient = useQueryClient();

  return useMutation<ParentMessage, Error, ParentMessageSendPayload>({
    mutationFn: async (payload: ParentMessageSendPayload) => {
      const { data } = await apiClient.post<ParentMessageResponse>(
        "/parent/messages",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PARENT_MESSAGES_QUERY_KEY });
    },
  });
}

export function useMarkParentMessageRead() {
  const queryClient = useQueryClient();

  return useMutation<ParentMessage, Error, string>({
    mutationFn: async (messageId: string) => {
      const { data } = await apiClient.put<ParentMessageResponse>(
        `/parent/messages/${messageId}/read`,
        {},
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PARENT_MESSAGES_QUERY_KEY });
    },
  });
}
