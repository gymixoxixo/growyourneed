import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentMessage,
  StudentMessageDeliveryStatus,
  StudentMessageListResponse,
  StudentMessageResponse,
  StudentMessageSendPayload,
} from "../../../shared/student-messages";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentMessage,
  StudentMessageDeliveryStatus,
  StudentMessageListResponse,
  StudentMessageResponse,
  StudentMessageSendPayload,
};

export const STUDENT_MESSAGES_QUERY_KEY = ["student-messages"] as const;

const STUDENT_MESSAGE_LIVE_EVENTS = [
  "message.created",
  "message:new",
  "message.read",
] as const;

const STUDENT_MESSAGE_LIVE_QUERY_KEYS = [STUDENT_MESSAGES_QUERY_KEY] as const;

function compareStudentMessages(left: StudentMessage, right: StudentMessage) {
  const createdAtComparison = right.created_at.localeCompare(left.created_at);
  return createdAtComparison === 0
    ? right.id.localeCompare(left.id)
    : createdAtComparison;
}

function upsertStudentMessage(
  currentMessages: StudentMessage[] = [],
  message: StudentMessage,
) {
  return [
    message,
    ...currentMessages.filter((currentMessage) => currentMessage.id !== message.id),
  ].sort(compareStudentMessages);
}

export function useStudentMessages() {
  useSchoolLiveUpdates(
    STUDENT_MESSAGE_LIVE_EVENTS,
    STUDENT_MESSAGE_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentMessage[]>({
    queryKey: STUDENT_MESSAGES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentMessageListResponse>("/student/messages");
      return data.data;
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useSendStudentMessage() {
  const queryClient = useQueryClient();
  return useMutation<StudentMessage, Error, StudentMessageSendPayload>({
    mutationFn: async (payload: StudentMessageSendPayload) => {
      const { data } = await apiClient.post<StudentMessageResponse>(
        "/student/messages",
        payload,
      );
      return data.data;
    },
    onSuccess: (sentMessage) => {
      queryClient.setQueryData<StudentMessage[]>(
        STUDENT_MESSAGES_QUERY_KEY,
        (currentMessages) => upsertStudentMessage(currentMessages, sentMessage),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_MESSAGES_QUERY_KEY });
    },
  });
}

export function useMarkStudentMessageRead() {
  const queryClient = useQueryClient();
  return useMutation<StudentMessage, Error, string>({
    mutationFn: async (messageId: string) => {
      const { data } = await apiClient.put<StudentMessageResponse>(
        `/student/messages/${messageId}/read`,
        {},
      );
      return data.data;
    },
    onSuccess: (readMessage) => {
      queryClient.setQueryData<StudentMessage[]>(
        STUDENT_MESSAGES_QUERY_KEY,
        (currentMessages) => upsertStudentMessage(currentMessages, readMessage),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_MESSAGES_QUERY_KEY });
    },
  });
}
