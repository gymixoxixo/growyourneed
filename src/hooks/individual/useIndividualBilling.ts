import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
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

export function useIndividualBilling() {
  return useQuery<IndividualBillingData>({
    queryKey: individualQueryKeys.billing(),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/billing");
      return data.data;
    },
  });
}

export function useIndividualBillingPlans() {
  return useQuery<IndividualBillingPlansResponse>({
    queryKey: individualQueryKeys.billingPlans(),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/billing/plans");
      return data.data;
    },
  });
}

export function useIndividualSubscription() {
  return useQuery<IndividualSubscriptionSnapshot>({
    queryKey: individualQueryKeys.subscription(),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/billing/subscription");
      return data.data;
    },
  });
}

export function useCreateIndividualCheckoutSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CheckoutSessionRequest) => {
      const { data } = await apiClient.post("/individual/billing/checkout-session", payload);
      return data.data as CheckoutSessionResponse;
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: individualQueryKeys.subscription() });
      if (session.url) {
        window.location.href = session.url;
      }
    },
    onError: () => {
      toast.error("Unable to start checkout right now");
    },
  });
}

export function useCreateIndividualPortalSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: BillingPortalSessionRequest = {}) => {
      const { data } = await apiClient.post("/individual/billing/portal-session", payload);
      return data.data as BillingPortalSessionResponse;
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: individualQueryKeys.subscription() });
      if (session.url) {
        window.location.href = session.url;
      }
    },
    onError: () => {
      toast.error("Billing portal is unavailable right now");
    },
  });
}
