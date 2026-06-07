import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  CreateWebhookPayload,
  UpdateWebhookPayload,
  Webhook,
  WebhookDeleteResponse,
  WebhookDeleteResult,
  WebhookDeliveriesApiResponse,
  WebhookDeliveriesResponse,
  WebhookListResponse,
  WebhookPingResult,
  WebhookPingResponse,
  WebhookResponse,
} from "../../../shared/webhooks";
import apiClient from "../../lib/api-client";

interface ApiMutationError {
  response?: {
    data?: {
      message?: string;
    };
  };
}

export type {
  CreateWebhookPayload,
  UpdateWebhookPayload,
  Webhook,
  WebhookDeleteResult,
  WebhookDeliveriesResponse,
  WebhookDelivery,
  WebhookEvent,
  WebhookPingResult,
  WebhookSubscriptionEvent,
} from "../../../shared/webhooks";

export const webhooksQueryKey = ["webhooks"] as const;
export const webhookDeliveriesQueryKey = ["webhook-deliveries"] as const;

function getErrorMessage(error: ApiMutationError, fallback: string): string {
  return error.response?.data?.message ?? fallback;
}

export function useWebhooks() {
  return useQuery<Webhook[]>({
    queryKey: webhooksQueryKey,
    queryFn: async () => {
      const { data } = await apiClient.get<WebhookListResponse>("/webhooks");
      return data.data;
    },
  });
}

export function useWebhookDeliveries(webhookId: string, page = 1) {
  return useQuery<WebhookDeliveriesResponse>({
    queryKey: [...webhookDeliveriesQueryKey, webhookId, page],
    queryFn: async () => {
      const { data } = await apiClient.get<WebhookDeliveriesApiResponse>(
        `/webhooks/${webhookId}/deliveries`,
        { params: { page } },
      );
      return { data: data.data, meta: data.meta };
    },
    enabled: webhookId.length > 0,
  });
}

export function useCreateWebhook() {
  const queryClient = useQueryClient();
  return useMutation<Webhook, ApiMutationError, CreateWebhookPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<WebhookResponse>(
        "/webhooks",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: webhooksQueryKey });
      toast.success("Webhook created");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to create webhook"));
    },
  });
}

export function useUpdateWebhook() {
  const queryClient = useQueryClient();
  return useMutation<
    Webhook,
    ApiMutationError,
    { id: string; payload: UpdateWebhookPayload }
  >({
    mutationFn: async ({ id, payload }) => {
      const { data } = await apiClient.put<WebhookResponse>(
        `/webhooks/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: webhooksQueryKey });
      toast.success("Webhook updated");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to update webhook"));
    },
  });
}

export function useDeleteWebhook() {
  const queryClient = useQueryClient();
  return useMutation<WebhookDeleteResult, ApiMutationError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<WebhookDeleteResponse>(
        `/webhooks/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: webhooksQueryKey });
      queryClient.invalidateQueries({ queryKey: webhookDeliveriesQueryKey });
      toast.success("Webhook deleted");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to delete webhook"));
    },
  });
}

export function usePingWebhook() {
  const queryClient = useQueryClient();
  return useMutation<WebhookPingResult, ApiMutationError, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.post<WebhookPingResponse>(`/webhooks/${id}/ping`);
      return data.data;
    },
    onSuccess: (result, id) => {
      queryClient.invalidateQueries({
        queryKey: [...webhookDeliveriesQueryKey, id],
      });
      if (result.status === "success") {
        toast.success(`Ping delivered as ${result.event}`);
      } else {
        toast.error(result.error_message ?? "Ping delivery failed");
      }
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Ping failed"));
    },
  });
}
