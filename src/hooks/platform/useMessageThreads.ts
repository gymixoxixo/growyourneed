import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  MessageAttachment,
  MessageAttachmentsResponse,
  MessageCallSession,
  MessageCallResponse,
  MessageContact,
  MessageContactsResponse,
  MessageItem,
  MessageItemResponse,
  MessageSendRequest,
  MessageThreadMessagesResponse,
  MessageThreadResponse,
  MessageThreadSummary,
  MessageThreadsResponse,
  SocketThreadTypingEvent,
  StartCallRequest,
  MessageUploadAttachmentResponse,
  MessageUploadAttachmentResult,
} from "../../types/platform";
import type { ApiError } from "../../types";
import { useAuthSession } from "../../lib/auth-session";
import { useSocket } from "../admin-school/useNotifications";

export function useMessageContacts() {
  return useQuery<MessageContact[]>({
    queryKey: ["message-contacts"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<MessageContactsResponse>("/messages/contacts");
      return data.data;
    },
  });
}

export function useMessageThreads() {
  return useQuery<MessageThreadSummary[]>({
    queryKey: ["message-threads"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<MessageThreadsResponse>("/messages/threads");
      return data.data;
    },
  });
}

export function useMessageThread(threadId: string | null) {
  return useQuery<MessageThreadMessagesResponse>({
    queryKey: ["message-thread", threadId],
    queryFn: async () => {
      const { data } = await apiClient.get<MessageThreadResponse>(
        `/messages/threads/${threadId}`,
      );
      return data.data;
    },
    enabled: !!threadId,
  });
}

export function useCreateDirectThread() {
  const queryClient = useQueryClient();
  return useMutation<
    MessageThreadMessagesResponse,
    ApiError,
    { participantId: string; subject?: string; content: string; attachmentIds?: string[] }
  >({
    mutationFn: async ({ participantId, subject, content, attachmentIds }) => {
      const { data } = await apiClient.post<MessageThreadResponse>(
        "/messages/threads",
        {
          participant_ids: [participantId],
          subject,
          content,
          attachment_ids: attachmentIds,
        },
      );
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["message-threads"] });
      queryClient.invalidateQueries({ queryKey: ["message-contacts"] });
      queryClient.setQueryData(["message-thread", data.thread.id], data);
    },
  });
}

export function useSendThreadMessage(threadId: string | null) {
  const queryClient = useQueryClient();
  return useMutation<MessageItem, ApiError, MessageSendRequest>({
    mutationFn: async (payload) => {
      if (!threadId) {
        throw new Error("A thread must be selected before sending a message.");
      }
      const { data } = await apiClient.post<MessageItemResponse>(
        `/messages/threads/${threadId}/messages`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_, __, ___) => {
      if (threadId) {
        queryClient.invalidateQueries({ queryKey: ["message-thread", threadId] });
      }
      queryClient.invalidateQueries({ queryKey: ["message-threads"] });
      queryClient.invalidateQueries({ queryKey: ["message-contacts"] });
    },
  });
}

export function useUploadMessageAttachment() {
  return useMutation<
    MessageUploadAttachmentResult,
    ApiError,
    { file: File; threadId?: string | null }
  >({
    mutationFn: async ({ file, threadId }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "message-attachment");
      if (threadId) {
        formData.append("thread_id", threadId);
      }
      const { data } = await apiClient.post<MessageUploadAttachmentResponse>(
        "/uploads/general",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data.data;
    },
  });
}

export function useThreadAttachments(threadId: string | null) {
  return useQuery<MessageAttachment[]>({
    queryKey: ["message-thread-attachments", threadId],
    queryFn: async () => {
      const { data } = await apiClient.get<MessageAttachmentsResponse>(
        `/messages/threads/${threadId}/attachments`,
      );
      return data.data;
    },
    enabled: !!threadId,
  });
}

export function useStartThreadCall(threadId: string | null) {
  const queryClient = useQueryClient();
  return useMutation<MessageCallSession, ApiError, StartCallRequest>({
    mutationFn: async (payload) => {
      if (!threadId) {
        throw new Error("A thread must be selected before starting a call.");
      }
      const { data } = await apiClient.post<MessageCallResponse>(
        `/messages/threads/${threadId}/calls`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      if (threadId) {
        queryClient.invalidateQueries({ queryKey: ["message-thread", threadId] });
      }
      queryClient.invalidateQueries({ queryKey: ["message-threads"] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Unable to start the call.");
    },
  });
}

export function useJoinThreadCall() {
  return useMutation<MessageCallSession, ApiError, string>({
    mutationFn: async (callId) => {
      const { data } = await apiClient.post<MessageCallResponse>(
        `/messages/calls/${callId}/join`,
      );
      return data.data;
    },
  });
}

export function useEndThreadCall(threadId: string | null) {
  const queryClient = useQueryClient();
  return useMutation<MessageCallSession, ApiError, string>({
    mutationFn: async (callId) => {
      const { data } = await apiClient.post<MessageCallResponse>(
        `/messages/calls/${callId}/end`,
      );
      return data.data;
    },
    onSuccess: () => {
      if (threadId) {
        queryClient.invalidateQueries({ queryKey: ["message-thread", threadId] });
      }
      queryClient.invalidateQueries({ queryKey: ["message-threads"] });
    },
  });
}

export function useRealtimeMessageThreads(activeThreadId?: string | null) {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const invalidateThreads = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["message-threads"] });
    queryClient.invalidateQueries({ queryKey: ["message-contacts"] });
    if (activeThreadId) {
      queryClient.invalidateQueries({ queryKey: ["message-thread", activeThreadId] });
    }
  }, [activeThreadId, queryClient]);

  useEffect(() => {
    if (!socket) {
      return;
    }

    if (activeThreadId) {
      socket.emit("thread:subscribe", { threadId: activeThreadId });
    }

    socket.on("message.created", invalidateThreads);
    socket.on("message.read", invalidateThreads);
    socket.on("call.invited", invalidateThreads);
    socket.on("call.ended", invalidateThreads);

    return () => {
      if (activeThreadId) {
        socket.emit("thread:unsubscribe", { threadId: activeThreadId });
      }
      socket.off("message.created", invalidateThreads);
      socket.off("message.read", invalidateThreads);
      socket.off("call.invited", invalidateThreads);
      socket.off("call.ended", invalidateThreads);
    };
  }, [invalidateThreads, socket]);
}

export function useThreadTyping(threadId: string | null) {
  const { socket } = useSocket();
  const { user } = useAuthSession();
  const [typingUsers, setTypingUsers] = useState<SocketThreadTypingEvent[]>([]);
  const clearTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(clearTimersRef.current).forEach((timer) => clearTimeout(timer));
      clearTimersRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (!socket || !threadId) {
      setTypingUsers([]);
      return;
    }

    const handleTyping = (event: SocketThreadTypingEvent) => {
      if (event.thread_id !== threadId || event.user_id === user.id) {
        return;
      }

      if (clearTimersRef.current[event.user_id]) {
        clearTimeout(clearTimersRef.current[event.user_id]);
        delete clearTimersRef.current[event.user_id];
      }

      if (!event.is_typing) {
        setTypingUsers((current) =>
          current.filter((item) => item.user_id !== event.user_id),
        );
        return;
      }

      setTypingUsers((current) => {
        const others = current.filter((item) => item.user_id !== event.user_id);
        return [...others, event];
      });

      clearTimersRef.current[event.user_id] = setTimeout(() => {
        setTypingUsers((current) =>
          current.filter((item) => item.user_id !== event.user_id),
        );
        delete clearTimersRef.current[event.user_id];
      }, 2200);
    };

    socket.on("thread.typing", handleTyping);
    return () => {
      socket.off("thread.typing", handleTyping);
      setTypingUsers([]);
    };
  }, [socket, threadId, user.id]);

  const sendTypingState = (isTyping: boolean) => {
    if (!socket || !threadId) {
      return;
    }
    socket.emit("thread:typing", { threadId, isTyping });
  };

  return {
    typingUsers,
    sendTypingState,
  };
}
