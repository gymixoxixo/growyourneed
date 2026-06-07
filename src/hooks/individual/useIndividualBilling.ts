import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  BillingPortalSessionRequest,
  BillingPortalSessionResponse,
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  IndividualBillingData,
  IndividualBillingPlansResponse,
  IndividualSubscriptionSnapshot,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

const getApiErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

const invalidateIndividualBillingCaches = (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  queryClient.invalidateQueries({ queryKey: individualQueryKeys.billing() });
  queryClient.invalidateQueries({ queryKey: individualQueryKeys.subscription() });
  queryClient.invalidateQueries({ queryKey: individualQueryKeys.billingPlans() });
};

export function useIndividualBilling() {
  return useQuery<IndividualBillingData>({
    queryKey: individualQueryKeys.billing(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<IndividualApiResponse<IndividualBillingData>>(
          "/individual/billing",
        );
      return data.data;
    },
  });
}

export function useIndividualBillingPlans() {
  return useQuery<IndividualBillingPlansResponse>({
    queryKey: individualQueryKeys.billingPlans(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualBillingPlansResponse>
      >("/individual/billing/plans");
      return data.data;
    },
  });
}

export function useIndividualSubscription() {
  return useQuery<IndividualSubscriptionSnapshot>({
    queryKey: individualQueryKeys.subscription(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualSubscriptionSnapshot>
      >("/individual/billing/subscription");
      return data.data;
    },
  });
}

export function useCreateIndividualCheckoutSession() {
  const queryClient = useQueryClient();

  return useMutation<CheckoutSessionResponse, ApiError, CheckoutSessionRequest>({
    mutationFn: async (payload: CheckoutSessionRequest) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<CheckoutSessionResponse>
      >("/individual/billing/checkout-session", payload);
      return data.data;
    },
    onSuccess: (session) => {
      invalidateIndividualBillingCaches(queryClient);
      window.location.href = session.url;
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, "Unable to start checkout right now"),
      );
    },
  });
}

export function useCreateIndividualPortalSession() {
  const queryClient = useQueryClient();

  return useMutation<
    BillingPortalSessionResponse,
    ApiError,
    BillingPortalSessionRequest | undefined
  >({
    mutationFn: async (payload: BillingPortalSessionRequest = {}) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<BillingPortalSessionResponse>
      >("/individual/billing/portal-session", payload);
      return data.data;
    },
    onSuccess: (session) => {
      invalidateIndividualBillingCaches(queryClient);
      window.location.href = session.url;
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, "Billing portal is unavailable right now"),
      );
    },
  });
}
