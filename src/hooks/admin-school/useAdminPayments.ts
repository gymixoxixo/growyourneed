import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface PaymentTransaction {
  id: string;
  school_id: string;
  invoice_id: string | null;
  student_id: string;
  amount: number;
  currency: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  status: "pending" | "completed" | "failed" | "refunded";
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  created_at: string;
  student_name?: string;
}

interface PaymentSummary {
  total_collected: number;
  total_pending: number;
  completed_count: number;
  failed_count: number;
  total_transactions: number;
}

interface RecordPaymentPayload {
  student_id: string;
  invoice_id?: string;
  amount: number;
  currency?: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  gateway_ref?: string;
  is_autopay?: boolean;
}

export function usePaymentTransactions(filters?: {
  student_id?: string;
  status?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.student_id) params.set("student_id", filters.student_id);
  if (filters?.status) params.set("status", filters.status);
  return useQuery({
    queryKey: ["payment-transactions", filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PaymentTransaction[];
      }>(`/admin/payments?${params.toString()}`);
      return data.data ?? [];
    },
  });
}

export function usePaymentSummary() {
  return useQuery({
    queryKey: ["payment-summary"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PaymentSummary;
      }>("/admin/payments/summary");
      return data.data;
    },
  });
}

export function useRecordPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RecordPaymentPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/payments", payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment-transactions"] });
      qc.invalidateQueries({ queryKey: ["payment-summary"] });
    },
  });
}

export function useRefundPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/admin/payments/${id}/refund`, {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment-transactions"] });
      qc.invalidateQueries({ queryKey: ["payment-summary"] });
    },
  });
}
