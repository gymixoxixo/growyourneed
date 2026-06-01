import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualNotification } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useIndividualNotifications() {
  return useQuery<IndividualNotification[]>({
    queryKey: individualQueryKeys.notifications(),
    queryFn: async () => {
      const { data } = await apiClient.get("/notifications");
      return data.data;
    },
  });
}

export function useMarkIndividualNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.notifications(),
      });
    },
  });
}

export function useMarkAllIndividualNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await apiClient.patch("/notifications/read-all");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.notifications(),
      });
    },
  });
}
