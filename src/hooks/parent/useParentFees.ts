import { useQuery } from "@tanstack/react-query";
import {
  getParentFeeBalance,
  getParentPaymentRecordedAt,
  type ParentFee,
  type ParentFeePayment,
  type ParentFeePaymentsListResponse,
  type ParentFeePaymentStatus,
  type ParentFeesListResponse,
  type ParentFeeStatus,
  type ParentFeeType,
} from "../../../shared/parent-fees";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export {
  getParentFeeBalance,
  getParentPaymentRecordedAt,
};

export type {
  ParentFee,
  ParentFeePayment,
  ParentFeePaymentsListResponse,
  ParentFeePaymentStatus,
  ParentFeesListResponse,
  ParentFeeStatus,
  ParentFeeType,
};

export const PARENT_FEES_QUERY_KEY = ["parent-fees"] as const;
export const PARENT_FEE_PAYMENTS_QUERY_KEY = [
  "parent-fee-payments",
] as const;

const PARENT_FEE_LIVE_EVENTS = [
  "invoice:created",
  "invoice:updated",
  "invoice:deleted",
  "payment:created",
  "payment:refunded",
] as const;
const PARENT_FEE_LIVE_QUERY_KEYS = [
  PARENT_FEES_QUERY_KEY,
  PARENT_FEE_PAYMENTS_QUERY_KEY,
] as const;

export function useParentFees() {
  useSchoolLiveUpdates(PARENT_FEE_LIVE_EVENTS, PARENT_FEE_LIVE_QUERY_KEYS);

  return useQuery<ParentFee[]>({
    queryKey: PARENT_FEES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentFeesListResponse>("/parent/fees");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useParentFeePayments() {
  useSchoolLiveUpdates(PARENT_FEE_LIVE_EVENTS, PARENT_FEE_LIVE_QUERY_KEYS);

  return useQuery<ParentFeePayment[]>({
    queryKey: PARENT_FEE_PAYMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentFeePaymentsListResponse>(
          "/parent/fees/payments",
        );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
