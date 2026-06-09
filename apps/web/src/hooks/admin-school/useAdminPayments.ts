import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminPaymentFilters,
  AdminPaymentListResponse,
  AdminPaymentRecordPayload,
  AdminPaymentSummaryResponse,
  AdminPaymentTransaction,
  AdminPaymentTransactionResponse,
} from "../../../shared/admin-payments";
import type {
  PaymentReconciliationResponse,
  PaymentReconciliationRow,
  PaymentRefundRequest,
} from "../../../shared/payments";
import apiClient from "../../lib/api-client";

export type PaymentTransaction = AdminPaymentTransaction;
export type PaymentFilters = AdminPaymentFilters;
export type RecordPaymentPayload = AdminPaymentRecordPayload;
export type ReconciliationPayment = PaymentReconciliationRow;
export type RefundPaymentPayload = Pick<PaymentRefundRequest, "amount" | "reason"> & {
  id: string;
};

export const adminPaymentQueryKeys = {
  root: ["admin-payments"] as const,
  list: (filters?: AdminPaymentFilters) =>
    [
      "admin-payments",
      "list",
      {
        status: filters?.status ?? "",
        method: filters?.method ?? "",
        student_id: filters?.student_id ?? "",
      },
    ] as const,
  summary: ["admin-payments", "summary"] as const,
  reconciliation: ["admin-payments", "reconciliation"] as const,
};

function paymentRequestParams(filters?: AdminPaymentFilters) {
  return {
    status: filters?.status || undefined,
    method: filters?.method || undefined,
    student_id: filters?.student_id || undefined,
  };
}

export function usePaymentTransactions(filters?: AdminPaymentFilters) {
  return useQuery<AdminPaymentTransaction[]>({
    queryKey: adminPaymentQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminPaymentListResponse>("/admin/payments", {
        params: paymentRequestParams(filters),
      });
      return data.data;
    },
  });
}

export function usePaymentSummary() {
  return useQuery({
    queryKey: adminPaymentQueryKeys.summary,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminPaymentSummaryResponse>("/admin/payments/summary");
      return data.data;
    },
  });
}

export function usePaymentReconciliation() {
  return useQuery<PaymentReconciliationRow[]>({
    queryKey: adminPaymentQueryKeys.reconciliation,
    queryFn: async () => {
      const { data } = await apiClient.get<PaymentReconciliationResponse>(
        "/admin/payments/reconciliation",
      );
      return data.data;
    },
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();
  return useMutation<AdminPaymentTransaction, Error, AdminPaymentRecordPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminPaymentTransactionResponse>(
        "/admin/payments",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminPaymentQueryKeys.root });
    },
  });
}

export function useRefundPayment() {
  const queryClient = useQueryClient();
  return useMutation<AdminPaymentTransaction, Error, RefundPaymentPayload>({
    mutationFn: async ({ id, amount, reason }) => {
      const { data } = await apiClient.patch<AdminPaymentTransactionResponse>(
        `/admin/payments/${id}/refund`,
        {
          ...(typeof amount === "number" ? { amount } : {}),
          ...(reason?.trim() ? { reason: reason.trim() } : {}),
        },
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminPaymentQueryKeys.root });
    },
  });
}
