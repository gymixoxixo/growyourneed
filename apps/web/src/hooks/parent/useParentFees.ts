import {
  type UseMutationResult,
  type UseQueryResult,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getParentFeeBalance,
  getParentPaymentRecordedAt,
  type ParentFee,
  type ParentFeePayment,
  type ParentFeePaymentStatus,
  type ParentFeePaymentsListResponse,
  type ParentFeeStatus,
  type ParentFeesListResponse,
  type ParentFeeType,
} from "../../../shared/parent-fees";
import type {
  PaymentCheckoutRequest,
  PaymentCheckoutResponse,
  PaymentCheckoutSession,
  PaymentProviderDescriptor,
  PaymentProviderId,
  PaymentProvidersResponse,
  PaymentStatusResponse,
  PaymentStatusSnapshot,
} from "../../../shared/payments";
import apiClient from "../../lib/api-client";
import { SCHOOL_LIVE_REFETCH_INTERVAL_MS, useSchoolLiveUpdates } from "../school-live";

export type {
  ParentFee,
  ParentFeePayment,
  ParentFeePaymentStatus,
  ParentFeePaymentsListResponse,
  ParentFeeStatus,
  ParentFeesListResponse,
  ParentFeeType,
  PaymentCheckoutSession,
  PaymentProviderDescriptor,
  PaymentProviderId,
  PaymentStatusSnapshot,
};
export { getParentFeeBalance, getParentPaymentRecordedAt };

export const PARENT_FEES_QUERY_KEY = ["parent-fees"] as const;
export const PARENT_FEE_PAYMENTS_QUERY_KEY = ["parent-fee-payments"] as const;
export const PAYMENT_PROVIDERS_QUERY_KEY = ["payments", "providers"] as const;

export const parentPaymentStatusQueryKey = (paymentId: string | null) =>
  ["parent-fee-payment-status", paymentId] as const;

export interface ParentFeeCheckoutPayload extends PaymentCheckoutRequest {
  invoiceId: string;
}

const PARENT_FEE_LIVE_EVENTS = [
  "invoice:created",
  "invoice:updated",
  "invoice:deleted",
  "payment:created",
  "payment:refunded",
] as const;
const PARENT_FEE_LIVE_QUERY_KEYS = [PARENT_FEES_QUERY_KEY, PARENT_FEE_PAYMENTS_QUERY_KEY] as const;

export function useParentFees(): UseQueryResult<ParentFee[], Error> {
  useSchoolLiveUpdates(PARENT_FEE_LIVE_EVENTS, PARENT_FEE_LIVE_QUERY_KEYS);

  return useQuery<ParentFee[]>({
    queryKey: PARENT_FEES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ParentFeesListResponse>("/parent/fees");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useParentFeePayments(): UseQueryResult<ParentFeePayment[], Error> {
  useSchoolLiveUpdates(PARENT_FEE_LIVE_EVENTS, PARENT_FEE_LIVE_QUERY_KEYS);

  return useQuery<ParentFeePayment[]>({
    queryKey: PARENT_FEE_PAYMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ParentFeePaymentsListResponse>("/parent/fees/payments");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function usePaymentProviders(): UseQueryResult<PaymentProviderDescriptor[], Error> {
  return useQuery<PaymentProviderDescriptor[], Error>({
    queryKey: PAYMENT_PROVIDERS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<PaymentProvidersResponse>("/payments/providers");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useParentFeeCheckout(): UseMutationResult<
  PaymentCheckoutSession,
  Error,
  ParentFeeCheckoutPayload
> {
  const queryClient = useQueryClient();

  return useMutation<PaymentCheckoutSession, Error, ParentFeeCheckoutPayload>({
    mutationFn: async ({ invoiceId, provider, success_path, cancel_path }) => {
      const body: PaymentCheckoutRequest = {
        provider,
      };

      if (success_path) {
        body.success_path = success_path;
      }
      if (cancel_path) {
        body.cancel_path = cancel_path;
      }

      const { data } = await apiClient.post<PaymentCheckoutResponse>(
        `/parent/fees/${invoiceId}/checkout`,
        body,
      );
      return data.data;
    },
    onSuccess: async (session) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PARENT_FEES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: PARENT_FEE_PAYMENTS_QUERY_KEY }),
        queryClient.invalidateQueries({
          queryKey: parentPaymentStatusQueryKey(session.payment_id),
        }),
      ]);
    },
  });
}

export function useParentPaymentStatus(
  paymentId: string | null,
): UseQueryResult<PaymentStatusSnapshot, Error> {
  return useQuery<PaymentStatusSnapshot, Error>({
    queryKey: parentPaymentStatusQueryKey(paymentId),
    queryFn: async () => {
      if (!paymentId) {
        throw new Error("Payment ID is required to read payment status.");
      }

      const { data } = await apiClient.get<PaymentStatusResponse>(
        `/parent/fees/payments/${paymentId}/status`,
      );
      return data.data;
    },
    enabled: Boolean(paymentId),
    staleTime: 15 * 1000,
    refetchInterval: (query) => (query.state.data?.status === "pending" ? 5_000 : false),
  });
}
