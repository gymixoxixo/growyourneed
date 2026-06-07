import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BulkNotification,
  BulkNotificationDeleteResponse,
  BulkNotificationFilters,
  BulkNotificationListResponse,
  BulkNotificationMutationResponse,
  BulkNotificationSendResult,
  BulkNotificationSendResponse,
  CreateBulkNotificationPayload,
  UpdateBulkNotificationPayload,
} from "../../../shared/bulk-notifications";
import apiClient from "../../lib/api-client";

export type {
  BulkNotification,
  BulkNotificationAudience,
  BulkNotificationChannel,
  BulkNotificationEditableStatus,
  BulkNotificationFilters,
  BulkNotificationSendResult,
  BulkNotificationStatus,
  CreateBulkNotificationPayload,
  UpdateBulkNotificationPayload,
} from "../../../shared/bulk-notifications";

export const bulkNotificationsQueryKey = ["bulk-notifications"] as const;

function bulkNotificationFiltersKey(filters?: BulkNotificationFilters) {
  return {
    status: filters?.status ?? null,
    channel: filters?.channel ?? null,
  };
}

export function useBulkNotifications(filters?: BulkNotificationFilters) {
  return useQuery<BulkNotification[]>({
    queryKey: [...bulkNotificationsQueryKey, bulkNotificationFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<BulkNotificationListResponse>(
        "/bulk-notifications",
        {
          params: {
            status: filters?.status,
            channel: filters?.channel,
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateBulkNotification() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, CreateBulkNotificationPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<BulkNotificationMutationResponse>(
        "/bulk-notifications",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: bulkNotificationsQueryKey }),
  });
}

export function useUpdateBulkNotification() {
  const queryClient = useQueryClient();
  return useMutation<
    { id: string },
    Error,
    { id: string } & UpdateBulkNotificationPayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<BulkNotificationMutationResponse>(
        `/bulk-notifications/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: bulkNotificationsQueryKey }),
  });
}

export function useDeleteBulkNotification() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<BulkNotificationDeleteResponse>(
        `/bulk-notifications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: bulkNotificationsQueryKey }),
  });
}

export function useSendBulkNotification() {
  const queryClient = useQueryClient();
  return useMutation<BulkNotificationSendResult, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.post<BulkNotificationSendResponse>(
        `/bulk-notifications/${id}/send`,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: bulkNotificationsQueryKey }),
  });
}
