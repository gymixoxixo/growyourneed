import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentFee {
  id: string;
  invoice_number: string;
  type: string;
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: string;
  due_date: string | null;
  description: string | null;
  paid_amount: number;
  balance_due: number;
  payment_count: number;
  last_payment_amount: number | null;
  last_payment_currency: string | null;
  last_payment_method: string | null;
  last_payment_status: string | null;
  last_payment_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentFeePayment {
  id: string;
  invoice_id: string | null;
  invoice_number: string | null;
  student_id: string;
  student_name: string | null;
  amount: number;
  currency: string;
  method: "card" | "ach" | "cash" | "check" | "other";
  status: "pending" | "completed" | "failed" | "refunded";
  gateway_ref: string | null;
  processed_at: string | null;
  is_autopay: number;
  school_id: string;
  created_at: string;
}

const PARENT_FEES_QUERY_KEY = ["parent-fees"] as const;
const PARENT_FEE_PAYMENTS_QUERY_KEY = ["parent-fee-payments"] as const;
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
      const { data } = await apiClient.get<{
        status: string;
        data: ParentFee[];
      }>("/parent/fees");
      return data.data ?? [];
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
      const { data } = await apiClient.get<{
        status: string;
        data: ParentFeePayment[];
      }>("/parent/fees/payments");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
