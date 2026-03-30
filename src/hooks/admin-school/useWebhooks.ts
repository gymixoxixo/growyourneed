import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";

// ── Types ─────────────────────────────────────────────────────────────────────

export type WebhookEvent =
  | "student.created"
  | "student.updated"
  | "student.deleted"
  | "invoice.created"
  | "invoice.paid"
  | "invoice.overdue"
  | "announcement.created"
  | "attendance.marked"
  | "grade.recorded"
  | "enrollment.created"
  | "leave.approved"
  | "leave.rejected"
  | "user.created"
  | "assignment.created"
  | "*";

export interface Webhook {
  id: string;
  name: string;
  url: string;
  secret: string;
  events: WebhookEvent[];
  is_active: boolean;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event: string;
  status: "success" | "failed" | "pending";
  response_status: number | null;
  error_message: string | null;
  attempt: number;
  delivered_at: string | null;
  created_at: string;
}

export interface WebhookDeliveriesResponse {
  data: WebhookDelivery[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface CreateWebhookPayload {
  name: string;
  url: string;
  events: WebhookEvent[];
  is_active?: boolean;
}

export interface UpdateWebhookPayload {
  name?: string;
  url?: string;
  events?: WebhookEvent[];
  is_active?: boolean;
}

// ── Hooks ─────────────────────────────────────────────────────────────────────

export function useWebhooks() {
  return useQuery<Webhook[]>({
    queryKey: ["webhooks"],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: Webhook[] }>(
        "/webhooks",
      );
      return data.data;
    },
  });
}

export function useWebhookDeliveries(webhookId: string, page = 1) {
  return useQuery<WebhookDeliveriesResponse>({
    queryKey: ["webhook-deliveries", webhookId, page],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: WebhookDelivery[];
        meta: WebhookDeliveriesResponse["meta"];
      }>(`/webhooks/${webhookId}/deliveries`, { params: { page } });
      return { data: data.data, meta: data.meta };
    },
    enabled: !!webhookId,
  });
}

export function useCreateWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateWebhookPayload) => {
      const { data } = await apiClient.post<{ status: string; data: Webhook }>(
        "/webhooks",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["webhooks"] });
      toast.success("Webhook created");
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      toast.error(err.response?.data?.message ?? "Failed to create webhook");
    },
  });
}

export function useUpdateWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateWebhookPayload;
    }) => {
      const { data } = await apiClient.put<{ status: string; data: Webhook }>(
        `/webhooks/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["webhooks"] });
      toast.success("Webhook updated");
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      toast.error(err.response?.data?.message ?? "Failed to update webhook");
    },
  });
}

export function useDeleteWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/webhooks/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["webhooks"] });
      toast.success("Webhook deleted");
    },
    onError: () => {
      toast.error("Failed to delete webhook");
    },
  });
}

export function usePingWebhook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { message: string };
      }>(`/webhooks/${id}/ping`);
      return data.data;
    },
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["webhook-deliveries", id] });
      toast.success("Test ping sent — check delivery log");
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      toast.error(err.response?.data?.message ?? "Ping failed");
    },
  });
}
